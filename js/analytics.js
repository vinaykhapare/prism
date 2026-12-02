/* ==========================================================================
   PRISM — Interactive Financial Analytics & Loss Forecasting Dashboard
   Strict non-double-counting valuation rules + Chart.js visualizations
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});
  const chartInstances = {};

  function computeFinancialMetrics(state, orgIdFilter) {
    const inv = orgIdFilter
      ? state.inventory.filter((i) => i.orgId === orgIdFilter)
      : state.inventory;

    const returns = orgIdFilter
      ? state.returnRequests.filter((r) => r.hospitalOrgId === orgIdFilter)
      : state.returnRequests;

    const mktTxs = orgIdFilter
      ? (state.marketplaceTransactions || []).filter((t) => t.fromOrgId === orgIdFilter)
      : (state.marketplaceTransactions || []);

    const disposals = orgIdFilter
      ? state.disposalRequests.filter((d) => d.hospitalOrgId === orgIdFilter)
      : state.disposalRequests;

    const terminalExclude = ['Expired', 'Consumed', 'Disposed', 'Returned & Redistributed'];
    let totalInventoryValue = 0;
    let risk180Value = 0;
    let risk90Value = 0;
    let risk30Value = 0;
    let actualExpiredLoss = 0;

    const byManufacturer = {};
    const statusCounts = {};

    inv.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unitPrice) || 0;
      const val = qty * price;
      statusCounts[item.status] = (statusCounts[item.status] || 0) + 1;

      if (item.status === 'Expired' || item.expiryBand === 'Expired') {
        actualExpiredLoss += val;
        return;
      }
      if (terminalExclude.includes(item.status) || qty <= 0) {
        return;
      }

      // Active inventory (counted once)
      totalInventoryValue += val;
      byManufacturer[item.manufacturer] = (byManufacturer[item.manufacturer] || 0) + val;

      if (item.expiryBand === '180-Day Band') risk180Value += val;
      else if (item.expiryBand === '90-Day Band') risk90Value += val;
      else if (item.expiryBand === '30-Day Band') risk30Value += val;
    });

    // Include already-disposed expired requests whose inventory quantity was reduced to 0 (no double counting)
    const invById = {};
    inv.forEach((i) => { invById[i.id] = i; });
    disposals.forEach((d) => {
      if (d.sourceType === 'Expired') {
        const linked = d.inventoryId ? invById[d.inventoryId] : null;
        if (!linked || Number(linked.quantity) === 0) {
          actualExpiredLoss += (Number(d.quantity) || 0) * (Number(d.unitPrice) || 0);
        }
      }
    });

    const assumptions = (state.settings && state.settings.riskAssumptions) || { band180: 0.15, band90: 0.40, band30: 0.80 };
    const projectedExpiryLoss =
      (risk180Value * Number(assumptions.band180)) +
      (risk90Value * Number(assumptions.band90)) +
      (risk30Value * Number(assumptions.band30));

    const recoveredReturns = returns
      .filter((r) => r.status === 'Redistributed')
      .reduce((sum, r) => sum + (Number(r.recoveredValue) || 0), 0);

    const recoveredMarketplace = mktTxs
      .reduce((sum, t) => sum + (Number(t.recoveredValue) || 0), 0);

    const netLossPrevented = recoveredReturns + recoveredMarketplace;

    return {
      totalInventoryValue,
      risk180Value,
      risk90Value,
      risk30Value,
      projectedExpiryLoss,
      recoveredReturns,
      recoveredMarketplace,
      actualExpiredLoss,
      netLossPrevented,
      byManufacturer,
      statusCounts,
      returns,
      disposals,
      assumptions
    };
  }

  function groupMonthlyValues(records, dateField, valueFn) {
    const map = {};
    records.forEach((rec) => {
      const raw = rec[dateField];
      if (!raw) return;
      const monthKey = String(raw).slice(0, 7); // YYYY-MM
      map[monthKey] = (map[monthKey] || 0) + valueFn(rec);
    });
    const labels = Object.keys(map).sort();
    return { labels, values: labels.map((k) => map[k]) };
  }

  function renderChartOrFallback(canvasId, config) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    if (typeof global.Chart !== 'function') {
      const parent = canvas.parentElement;
      if (parent) {
        const labels = config.data.labels || [];
        const data = (config.data.datasets && config.data.datasets[0] && config.data.datasets[0].data) || [];
        parent.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Category</th><th>Value</th></tr></thead><tbody>` +
          labels.map((l, idx) => `<tr><td>${PRISM.Utils.escapeHtml(l)}</td><td><strong>${PRISM.Utils.escapeHtml(String(data[idx] ?? 0))}</strong></td></tr>`).join('') +
          `</tbody></table></div>`;
      }
      return;
    }
    if (chartInstances[canvasId]) {
      chartInstances[canvasId].destroy();
    }
    chartInstances[canvasId] = new global.Chart(canvas.getContext('2d'), config);
  }

  function initAnalyticsPage() {
    const auth = PRISM.App.initShell({ moduleKey: 'analytics', pageTitle: 'Financial Analytics' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const orgFilter = user.orgType === 'Hospital' ? user.orgId : null;

    function render() {
      const state = PRISM.Storage.getState();
      const m = computeFinancialMetrics(state, orgFilter);

      document.getElementById('w180').value = Math.round(m.assumptions.band180 * 100);
      document.getElementById('w90').value = Math.round(m.assumptions.band90 * 100);
      document.getElementById('w30').value = Math.round(m.assumptions.band30 * 100);

      document.getElementById('analyticsKpiGrid').innerHTML = `
        <div class="kpi-card"><div class="kpi-label">Total Active Inventory Value</div><div class="kpi-value">${U.formatCurrency(m.totalInventoryValue)}</div><div class="kpi-sub">Active non-expired stock</div></div>
        <div class="kpi-card kpi-info"><div class="kpi-label">180-Day Risk Value</div><div class="kpi-value">${U.formatCurrency(m.risk180Value)}</div><div class="kpi-sub">91–180 days remaining</div></div>
        <div class="kpi-card kpi-warning"><div class="kpi-label">90-Day Risk Value</div><div class="kpi-value">${U.formatCurrency(m.risk90Value)}</div><div class="kpi-sub">31–90 days remaining</div></div>
        <div class="kpi-card kpi-danger"><div class="kpi-label">30-Day Risk Value</div><div class="kpi-value">${U.formatCurrency(m.risk30Value)}</div><div class="kpi-sub">0–30 days (excl. expired)</div></div>
        <div class="kpi-card kpi-warning"><div class="kpi-label">Projected Expiry Loss (Est.)</div><div class="kpi-value">${U.formatCurrency(m.projectedExpiryLoss)}</div><div class="kpi-sub">Weighted risk assumption</div></div>
        <div class="kpi-card kpi-teal"><div class="kpi-label">Recovered via Returns</div><div class="kpi-value">${U.formatCurrency(m.recoveredReturns)}</div><div class="kpi-sub">Redistributed manufacturer returns</div></div>
        <div class="kpi-card kpi-teal"><div class="kpi-label">Recovered via Marketplace</div><div class="kpi-value">${U.formatCurrency(m.recoveredMarketplace)}</div><div class="kpi-sub">Transferred peer-hospital stock</div></div>
        <div class="kpi-card kpi-danger"><div class="kpi-label">Actual Expired Loss</div><div class="kpi-value">${U.formatCurrency(m.actualExpiredLoss)}</div><div class="kpi-sub">Realized expired stock value</div></div>
        <div class="kpi-card kpi-success"><div class="kpi-label">Net Loss Prevented</div><div class="kpi-value">${U.formatCurrency(m.netLossPrevented)}</div><div class="kpi-sub">Returns + Marketplace recovery</div></div>
      `;

      // 1. Expiry risk distribution
      renderChartOrFallback('chartRiskDist', {
        type: 'doughnut',
        data: {
          labels: ['180-Day Risk', '90-Day Risk', '30-Day Risk', 'Actual Expired Loss'],
          datasets: [{
            data: [m.risk180Value, m.risk90Value, m.risk30Value, m.actualExpiredLoss],
            backgroundColor: ['#0369A1', '#F59E0B', '#EF4444', '#7F1D1D']
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });

      // 2. Inventory value by manufacturer
      const mfgLabels = Object.keys(m.byManufacturer);
      renderChartOrFallback('chartByMfg', {
        type: 'bar',
        data: {
          labels: mfgLabels,
          datasets: [{
            label: 'Active Value (₹)',
            data: mfgLabels.map((k) => m.byManufacturer[k]),
            backgroundColor: '#163A5F'
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });

      // 3. Monthly returns
      const monthlyRet = groupMonthlyValues(m.returns, 'requestedAt', (r) => (Number(r.quantity) || 0) * (Number(r.unitPrice) || 0));
      renderChartOrFallback('chartMonthlyReturns', {
        type: 'bar',
        data: {
          labels: monthlyRet.labels.length ? monthlyRet.labels : ['Current'],
          datasets: [{
            label: 'Return Request Value (₹)',
            data: monthlyRet.values.length ? monthlyRet.values : [0],
            backgroundColor: '#16A6A1'
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });

      // 4. Monthly disposal
      const monthlyDisp = groupMonthlyValues(m.disposals, 'requestDate', (d) => (Number(d.quantity) || 0) * (Number(d.unitPrice) || 0));
      renderChartOrFallback('chartMonthlyDisposal', {
        type: 'bar',
        data: {
          labels: monthlyDisp.labels.length ? monthlyDisp.labels : ['Current'],
          datasets: [{
            label: 'Disposal Value (₹)',
            data: monthlyDisp.values.length ? monthlyDisp.values : [0],
            backgroundColor: '#B91C1C'
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });

      // 5. Financial recovery comparison
      renderChartOrFallback('chartRecovery', {
        type: 'bar',
        data: {
          labels: ['Recovered via Returns', 'Recovered via Marketplace', 'Net Loss Prevented', 'Projected Loss', 'Actual Expired Loss'],
          datasets: [{
            label: 'Amount (₹)',
            data: [m.recoveredReturns, m.recoveredMarketplace, m.netLossPrevented, m.projectedExpiryLoss, m.actualExpiredLoss],
            backgroundColor: ['#16A6A1', '#0EA5E9', '#15803D', '#F59E0B', '#B91C1C']
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });

      // 6. Inventory status distribution
      const stLabels = Object.keys(m.statusCounts);
      renderChartOrFallback('chartStatusDist', {
        type: 'pie',
        data: {
          labels: stLabels,
          datasets: [{
            data: stLabels.map((k) => m.statusCounts[k]),
            backgroundColor: ['#15803D', '#0369A1', '#6D28D9', '#D97706', '#B91C1C', '#16A6A1', '#64748B', '#0F172A']
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });
    }

    document.getElementById('applyAssumptionsBtn')?.addEventListener('click', () => {
      const w180 = Math.min(100, Math.max(0, Number(document.getElementById('w180').value) || 0)) / 100;
      const w90 = Math.min(100, Math.max(0, Number(document.getElementById('w90').value) || 0)) / 100;
      const w30 = Math.min(100, Math.max(0, Number(document.getElementById('w30').value) || 0)) / 100;

      const state = PRISM.Storage.getState();
      state.settings.riskAssumptions = { band180: w180, band90: w90, band30: w30 };
      PRISM.Storage.saveState(state);
      U.showToast('Projected loss risk assumptions updated.', 'success');
      render();
    });

    document.getElementById('printAnalyticsBtn')?.addEventListener('click', () => global.print());

    render();
  }

  PRISM.AnalyticsPage = { initAnalyticsPage, computeFinancialMetrics };
})(window);
