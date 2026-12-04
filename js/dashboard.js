/* ==========================================================================
   PRISM — Role-Based Dynamic Dashboard Controller
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});
  const adminChartInstances = {};

  function renderAdminChart(canvasId, config) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    if (typeof global.Chart !== 'function') {
      const parent = canvas.parentElement;
      if (parent) {
        const labels = (config.data && config.data.labels) || [];
        const data = (config.data && config.data.datasets && config.data.datasets[0] && config.data.datasets[0].data) || [];
        parent.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody>` +
          labels.map((l, idx) => `<tr><td>${PRISM.Utils.escapeHtml(l)}</td><td><strong>${PRISM.Utils.escapeHtml(String(data[idx] ?? 0))}</strong></td></tr>`).join('') +
          `</tbody></table></div>`;
      }
      return;
    }
    if (adminChartInstances[canvasId]) {
      adminChartInstances[canvasId].destroy();
    }
    adminChartInstances[canvasId] = new global.Chart(canvas.getContext('2d'), config);
  }

  function computeAdminStats(state, summary) {
    const orgs = state.organizations || [];
    const users = state.users || [];
    const inv = state.inventory || [];
    const returns = state.returnRequests || [];
    const listings = state.marketplaceListings || [];
    const mktTxs = state.marketplaceTransactions || [];
    const damages = state.damageReports || [];
    const disposals = state.disposalRequests || [];
    const certs = state.disposalCertificates || [];

    const hospitals = orgs.filter((o) => o.type === 'Hospital').length;
    const manufacturers = orgs.filter((o) => o.type === 'Manufacturer').length;
    const disposalAgencies = orgs.filter((o) => o.type === 'Disposal Agency').length;
    const pendingOrgs = orgs.filter((o) => o.status === 'Pending').length;

    const activeUsers = users.filter((u) => u.status === 'Active').length;
    const inactiveUsers = users.length - activeUsers;

    const totalBatches = inv.length;
    const totalUnits = inv
      .filter((i) => !['Consumed', 'Disposed', 'Returned & Redistributed'].includes(i.status))
      .reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    const safeBatches = inv.filter((i) =>
      i.expiryBand === 'Safe (>180d)' &&
      Number(i.quantity) > 0 &&
      !['Consumed', 'Disposed', 'Returned & Redistributed'].includes(i.status)
    ).length;

    const damagedBatches = inv.filter((i) => i.status === 'Damaged').length;
    const openDamageReports = damages.filter((d) => ['Submitted', 'Under Review'].includes(d.status)).length;

    const pendingReturns = returns.filter((r) => !['Redistributed', 'Rejected', 'Sent for Disposal'].includes(r.status)).length;
    const completedReturns = returns.filter((r) => ['Redistributed', 'Sent for Disposal', 'Rejected'].includes(r.status)).length;

    const activeListings = listings.filter((l) => l.status === 'Active').length;
    const pendingDisposals = disposals.filter((d) => !['Closed', 'Rejected'].includes(d.status)).length;
    const completedDisposals = disposals.filter((d) => ['Completed', 'Closed'].includes(d.status)).length;

    const financial = PRISM.AnalyticsPage && typeof PRISM.AnalyticsPage.computeFinancialMetrics === 'function'
      ? PRISM.AnalyticsPage.computeFinancialMetrics(state, null)
      : { totalInventoryValue: 0, netLossPrevented: 0, projectedExpiryLoss: 0, actualExpiredLoss: 0, recoveredReturns: 0, recoveredMarketplace: 0 };

    return {
      orgsCount: orgs.length,
      hospitals,
      manufacturers,
      disposalAgencies,
      pendingOrgs,
      totalUsers: users.length,
      activeUsers,
      inactiveUsers,
      totalBatches,
      totalUnits,
      safeBatches,
      activeBatches: summary.totalActive,
      approachingExpiry: summary.approachingExpiry,
      band180: summary.band180,
      band90: summary.band90,
      band30: summary.band30,
      expiredBatches: summary.expired,
      damagedBatches,
      totalDamageReports: damages.length,
      openDamageReports,
      pendingReturns,
      completedReturns,
      totalReturns: returns.length,
      totalListings: listings.length,
      activeListings,
      marketplaceTransfers: mktTxs.length,
      pendingDisposals,
      completedDisposals,
      totalDisposals: disposals.length,
      certificatesCount: certs.length,
      totalInventoryValue: financial.totalInventoryValue,
      netLossPrevented: financial.netLossPrevented,
      projectedExpiryLoss: financial.projectedExpiryLoss,
      actualExpiredLoss: financial.actualExpiredLoss
    };
  }

  function renderQuickActions(actions, user) {
    const U = PRISM.Utils;
    return actions
      .filter((a) => !a.module || PRISM.Auth.canAccessModule(a.module, user))
      .map((a) => `<a href="${U.escapeHtml(a.href)}" class="btn ${U.escapeHtml(a.className || 'btn-outline')}">${U.escapeHtml(a.label)}</a>`)
      .join('');
  }

  function renderExpiryWatchlistCard(hospInv, user) {
    const U = PRISM.Utils;
    const urgentBatches = hospInv
      .filter((i) => Number(i.quantity) > 0 && i.daysRemaining !== null && i.daysRemaining <= 90 && !['Consumed', 'Disposed', 'Returned & Redistributed'].includes(i.status))
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
      .slice(0, 6);

    const viewAllBtn = PRISM.Auth.canAccessModule('expiry', user)
      ? '<a href="expiry-monitoring.html" class="btn btn-sm btn-outline">View All</a>'
      : '';

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Priority Expiry &amp; Risk Watchlist</h3>
            <p class="card-subtitle">Batches expired or within 90 days of expiry</p>
          </div>
          ${viewAllBtn}
        </div>
        <div class="table-wrap" style="border:none;border-radius:0;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Product / Batch</th>
                <th>Qty</th>
                <th>Days Left</th>
                <th>Band / Status</th>
              </tr>
            </thead>
            <tbody>
              ${urgentBatches.length === 0
                ? '<tr><td colspan="4" class="empty-state">No batches within 90-day risk window.</td></tr>'
                : urgentBatches.map((b) => `
                  <tr>
                    <td><strong>${U.escapeHtml(b.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(b.batchNumber)}</span></td>
                    <td>${U.escapeHtml(b.quantity)}</td>
                    <td>${b.daysRemaining < 0 ? `<span class="text-danger" style="font-weight:700;">${b.daysRemaining}d</span>` : `${b.daysRemaining}d`}</td>
                    <td>${U.statusBadge(b.expiryBand)}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderAuditCard(auditLogs, user, title, subtitle) {
    const U = PRISM.Utils;
    const recent = auditLogs.slice(0, 6);
    const viewBtn = PRISM.Auth.canAccessModule('compliance', user)
      ? '<a href="compliance.html" class="btn btn-sm btn-outline">Full Audit Trail</a>'
      : '';

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">${U.escapeHtml(title || 'Recent Audit Activity')}</h3>
            <p class="card-subtitle">${U.escapeHtml(subtitle || 'Live append-only events from browser storage')}</p>
          </div>
          ${viewBtn}
        </div>
        <div class="table-wrap" style="border:none;border-radius:0;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Module</th>
                <th>Action</th>
                <th>Actor</th>
              </tr>
            </thead>
            <tbody>
              ${recent.length === 0
                ? '<tr><td colspan="4" class="empty-state">No audit events recorded yet.</td></tr>'
                : recent.map((a) => `
                  <tr>
                    <td style="font-size:11.5px;white-space:nowrap;">${U.formatDateTime(a.timestamp)}</td>
                    <td><span class="badge badge-neutral">${U.escapeHtml(a.module)}</span></td>
                    <td><strong>${U.escapeHtml(a.action)}</strong><br><span class="text-muted" style="font-size:11.5px;">${U.escapeHtml(a.newValue)}</span></td>
                    <td>${U.escapeHtml(a.user)}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderDashboard() {
    const auth = PRISM.App.initShell({ moduleKey: 'dashboard', pageTitle: 'Role Dashboard' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const state = PRISM.Storage.getState();
    const root = document.getElementById('dashboardRoot');
    if (!root) return;

    const isHospital = user.orgType === 'Hospital';
    const hospInv = isHospital ? state.inventory.filter((i) => i.orgId === user.orgId) : state.inventory;
    const summary = PRISM.ExpiryEngine.getSummaryCounts(isHospital ? user.orgId : null);
    const activeVal = hospInv
      .filter((i) => !['Expired', 'Consumed', 'Disposed', 'Returned & Redistributed'].includes(i.status) && Number(i.quantity) > 0)
      .reduce((s, i) => s + Number(i.quantity) * Number(i.unitPrice), 0);

    const hospReturns = state.returnRequests.filter((r) => (isHospital ? r.hospitalOrgId === user.orgId : true));
    const pendingReturns = hospReturns.filter((r) => !['Redistributed', 'Rejected', 'Sent for Disposal'].includes(r.status));
    const hospDamage = state.damageReports.filter((d) => (isHospital ? d.orgId === user.orgId : true));
    const pendingDamage = hospDamage.filter((d) => d.status === 'Submitted' || d.status === 'Under Review');
    const hospQuarantine = state.quarantineRecords.filter((q) => (isHospital ? q.orgId === user.orgId : true));
    const activeQuarantine = hospQuarantine.filter((q) => q.status === 'Active' || q.status === 'Overdue');
    const overdueQuarantine = hospQuarantine.filter((q) => q.status === 'Overdue');
    const hospDisposals = state.disposalRequests.filter((d) => (isHospital ? d.hospitalOrgId === user.orgId : true));
    const openDisposal = hospDisposals.filter((d) => d.status !== 'Closed' && d.status !== 'Rejected');

    let kpiCardsHtml = '';
    let quickActionsHtml = '';
    let chartsSectionHtml = '';
    let panelsHtml = '';
    let extraSectionHtml = '';
    let adminStats = null;

    if (user.role === 'Store Staff') {
      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Active Store Batches</div>
          <div class="kpi-value">${summary.totalActive}</div>
          <div class="kpi-sub">${U.escapeHtml(user.orgName)}</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Urgent Expiry (&le;30d / Expired)</div>
          <div class="kpi-value">${summary.band30} / ${summary.expired}</div>
          <div class="kpi-sub">${summary.approachingExpiry} total within 180 days</div>
        </div>
        <div class="kpi-card kpi-danger">
          <div class="kpi-label">Pending Damage Reports</div>
          <div class="kpi-value">${pendingDamage.length}</div>
          <div class="kpi-sub">${hospDamage.length} total report(s)</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Active 48h Quarantines</div>
          <div class="kpi-value">${activeQuarantine.length}</div>
          <div class="kpi-sub">${overdueQuarantine.length} overdue SLA</div>
        </div>
      `;
      quickActionsHtml = renderQuickActions([
        { module: 'inventory', href: 'inventory.html', label: 'View Inventory', className: 'btn-primary' },
        { module: 'damage', href: 'damage-management.html', label: 'Report Damage', className: 'btn-outline' },
        { module: 'quarantine', href: 'quarantine.html', label: '48h Quarantine', className: 'btn-outline' },
        { module: 'expiry', href: 'expiry-monitoring.html', label: 'Expiry Bands', className: 'btn-outline' }
      ], user);

      const recentDmg = hospDamage.slice(0, 6);
      const dmgPanel = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Recent Damage Reports</h3>
              <p class="card-subtitle">Store incident submissions &amp; compliance review status</p>
            </div>
            <a href="damage-management.html" class="btn btn-sm btn-outline">Open Damage Log</a>
          </div>
          <div class="table-wrap" style="border:none;border-radius:0;">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Product / Batch</th><th>Type</th><th>Status</th></tr></thead>
              <tbody>
                ${recentDmg.length === 0
                  ? '<tr><td colspan="4" class="empty-state">No damage reports recorded.</td></tr>'
                  : recentDmg.map((d) => `
                    <tr>
                      <td class="mono">${U.escapeHtml(d.id)}</td>
                      <td><strong>${U.escapeHtml(d.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(d.batchNumber)} (${d.quantity} units)</span></td>
                      <td>${U.escapeHtml(d.damageType)}</td>
                      <td>${U.statusBadge(d.status)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      panelsHtml = renderExpiryWatchlistCard(hospInv, user) + dmgPanel;

    } else if (user.role === 'Pharmacist') {
      const mktActive = state.marketplaceListings.filter((l) => l.status === 'Active').length;
      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Active Inventory Value</div>
          <div class="kpi-value">${U.formatCurrency(activeVal)}</div>
          <div class="kpi-sub">${summary.totalActive} active batch(es)</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Near Expiry (&le;180d)</div>
          <div class="kpi-value">${summary.approachingExpiry}</div>
          <div class="kpi-sub">30d: ${summary.band30} &middot; 90d: ${summary.band90} &middot; 180d: ${summary.band180}</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Returnable / Active Returns</div>
          <div class="kpi-value">${summary.returnableQueue} / ${pendingReturns.length}</div>
          <div class="kpi-sub">Manufacturer return workflow</div>
        </div>
        <div class="kpi-card kpi-info">
          <div class="kpi-label">Marketplace Queue / Active</div>
          <div class="kpi-value">${summary.marketplaceQueue} / ${mktActive}</div>
          <div class="kpi-sub">Peer-hospital redistribution</div>
        </div>
      `;
      quickActionsHtml = renderQuickActions([
        { module: 'returns', href: 'returns.html', label: 'Manufacturer Returns', className: 'btn-primary' },
        { module: 'marketplace', href: 'marketplace.html', label: 'Marketplace', className: 'btn-secondary' },
        { module: 'inventory', href: 'inventory.html', label: 'Inventory', className: 'btn-outline' },
        { module: 'expiry', href: 'expiry-monitoring.html', label: 'Expiry Bands', className: 'btn-outline' },
        { module: 'quarantine', href: 'quarantine.html', label: '48h Quarantine', className: 'btn-outline' },
        { module: 'analytics', href: 'analytics.html', label: 'Financial Analytics', className: 'btn-outline' }
      ], user);

      const recentReturns = hospReturns.slice(0, 6);
      const retPanel = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Recent Manufacturer Return Requests</h3>
              <p class="card-subtitle">Status of submitted hospital returnable batches</p>
            </div>
            <a href="returns.html" class="btn btn-sm btn-outline">Manage Returns</a>
          </div>
          <div class="table-wrap" style="border:none;border-radius:0;">
            <table class="data-table">
              <thead><tr><th>Request ID</th><th>Product / Batch</th><th>Qty</th><th>Status</th></tr></thead>
              <tbody>
                ${recentReturns.length === 0
                  ? '<tr><td colspan="4" class="empty-state">No return requests submitted yet.</td></tr>'
                  : recentReturns.map((r) => `
                    <tr>
                      <td class="mono">${U.escapeHtml(r.id)}</td>
                      <td><strong>${U.escapeHtml(r.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(r.batchNumber)}</span></td>
                      <td>${r.quantity}</td>
                      <td>${U.statusBadge(r.status)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      panelsHtml = renderExpiryWatchlistCard(hospInv, user) + retPanel;

    } else if (user.role === 'Compliance Officer') {
      const pendingDispApprove = hospDisposals.filter((d) => d.status === 'Disposal Pending').length;
      kpiCardsHtml = `
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Pending Damage Reviews</div>
          <div class="kpi-value">${pendingDamage.length}</div>
          <div class="kpi-sub">${hospDamage.length} total damage reports</div>
        </div>
        <div class="kpi-card kpi-danger">
          <div class="kpi-label">Quarantine Active / Overdue</div>
          <div class="kpi-value">${activeQuarantine.length} / ${overdueQuarantine.length}</div>
          <div class="kpi-sub">48-hour compliance timer</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Disposal Awaiting Approval</div>
          <div class="kpi-value">${pendingDispApprove}</div>
          <div class="kpi-sub">${openDisposal.length} total open disposal tickets</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Audit Events Logged</div>
          <div class="kpi-value">${state.auditLogs.length}</div>
          <div class="kpi-sub">${state.disposalCertificates.length} certificate(s) issued</div>
        </div>
      `;
      quickActionsHtml = renderQuickActions([
        { module: 'quarantine', href: 'quarantine.html', label: '48h Quarantine', className: 'btn-primary' },
        { module: 'damage', href: 'damage-management.html', label: 'Review Damage', className: 'btn-outline' },
        { module: 'disposal', href: 'disposal.html', label: 'Disposal & Certs', className: 'btn-outline' },
        { module: 'compliance', href: 'compliance.html', label: 'Audit Trail', className: 'btn-outline' },
        { module: 'analytics', href: 'analytics.html', label: 'Financial Analytics', className: 'btn-secondary' }
      ], user);

      const activeQList = hospQuarantine.slice(0, 6);
      const qPanel = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Quarantine Compliance Queue</h3>
              <p class="card-subtitle">Active, overdue, and recently resolved 48h cases</p>
            </div>
            <a href="quarantine.html" class="btn btn-sm btn-outline">Open Quarantine</a>
          </div>
          <div class="table-wrap" style="border:none;border-radius:0;">
            <table class="data-table">
              <thead><tr><th>Case ID</th><th>Product / Batch</th><th>Officer</th><th>Status</th></tr></thead>
              <tbody>
                ${activeQList.length === 0
                  ? '<tr><td colspan="4" class="empty-state">No quarantine records found.</td></tr>'
                  : activeQList.map((q) => `
                    <tr>
                      <td class="mono">${U.escapeHtml(q.id)}</td>
                      <td><strong>${U.escapeHtml(q.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(q.batchNumber)}</span></td>
                      <td>${U.escapeHtml(q.assignedOfficer)}</td>
                      <td>${U.statusBadge(q.status)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      panelsHtml = qPanel + renderAuditCard(state.auditLogs, user);

    } else if (user.orgType === 'Hospital') {
      // Inventory Manager
      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Active Inventory Value</div>
          <div class="kpi-value">${U.formatCurrency(activeVal)}</div>
          <div class="kpi-sub">${summary.totalActive} active batch(es)</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Approaching Expiry (&le;180d)</div>
          <div class="kpi-value">${summary.approachingExpiry}</div>
          <div class="kpi-sub">30d: ${summary.band30} &middot; 90d: ${summary.band90} &middot; 180d: ${summary.band180}</div>
        </div>
        <div class="kpi-card kpi-danger">
          <div class="kpi-label">Expired / Quarantine</div>
          <div class="kpi-value">${summary.expired} / ${activeQuarantine.length}</div>
          <div class="kpi-sub">${pendingDamage.length} damage report(s) pending</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Active Returns &amp; Disposal</div>
          <div class="kpi-value">${pendingReturns.length} / ${openDisposal.length}</div>
          <div class="kpi-sub">Returnable Queue: ${summary.returnableQueue} &middot; Mkt: ${summary.marketplaceQueue}</div>
        </div>
      `;
      quickActionsHtml = renderQuickActions([
        { module: 'inventory', href: 'inventory.html', label: 'Manage Inventory', className: 'btn-primary' },
        { module: 'expiry', href: 'expiry-monitoring.html', label: 'Expiry Bands', className: 'btn-outline' },
        { module: 'returns', href: 'returns.html', label: 'Manufacturer Returns', className: 'btn-outline' },
        { module: 'marketplace', href: 'marketplace.html', label: 'Marketplace', className: 'btn-outline' },
        { module: 'quarantine', href: 'quarantine.html', label: '48h Quarantine', className: 'btn-outline' },
        { module: 'disposal', href: 'disposal.html', label: 'Disposal & Certs', className: 'btn-outline' },
        { module: 'analytics', href: 'analytics.html', label: 'Financial Analytics', className: 'btn-secondary' }
      ], user);
      panelsHtml = renderExpiryWatchlistCard(hospInv, user) + renderAuditCard(state.auditLogs, user);

    } else if (user.orgType === 'Manufacturer') {
      const mfgReturns = state.returnRequests.filter((r) => r.manufacturerOrgId === user.orgId);
      const awaitingReview = mfgReturns.filter((r) => r.status === 'Submitted' || r.status === 'Under Review').length;
      const inLogistics = mfgReturns.filter((r) => ['Approved', 'Pickup Scheduled', 'In Transit'].includes(r.status)).length;
      const awaitingInspect = mfgReturns.filter((r) => r.status === 'Received' || r.status === 'Inspection Pending').length;
      const redistributedVal = mfgReturns
        .filter((r) => r.status === 'Redistributed')
        .reduce((s, r) => s + (Number(r.recoveredValue) || 0), 0);

      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Total Return Requests</div>
          <div class="kpi-value">${mfgReturns.length}</div>
          <div class="kpi-sub">${U.escapeHtml(user.orgName)}</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Awaiting Review / Transit</div>
          <div class="kpi-value">${awaitingReview} / ${inLogistics}</div>
          <div class="kpi-sub">Return Manager queue</div>
        </div>
        <div class="kpi-card kpi-info">
          <div class="kpi-label">Inspection Pending</div>
          <div class="kpi-value">${awaitingInspect}</div>
          <div class="kpi-sub">Quality Inspector queue</div>
        </div>
        <div class="kpi-card kpi-success">
          <div class="kpi-label">Redistributed Value</div>
          <div class="kpi-value">${U.formatCurrency(redistributedVal)}</div>
          <div class="kpi-sub">Recovered through returns</div>
        </div>
      `;
      quickActionsHtml = renderQuickActions([
        { module: 'manufacturer', href: 'manufacturer.html', label: 'Open Manufacturer Portal', className: 'btn-primary' },
        { module: 'returns', href: 'returns.html', label: 'View Return Requests', className: 'btn-outline' },
        { module: 'compliance', href: 'compliance.html', label: 'Audit Logs', className: 'btn-outline' }
      ], user);

      const queueRows = mfgReturns
        .filter((r) => user.role === 'Quality Inspector'
          ? ['Received', 'Inspection Pending', 'Inspection Passed', 'Inspection Failed'].includes(r.status)
          : ['Submitted', 'Under Review', 'Approved', 'Pickup Scheduled', 'In Transit'].includes(r.status))
        .slice(0, 6);

      const mfgPanel = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">${user.role === 'Quality Inspector' ? 'QA Inspection Queue' : 'Return Review & Logistics Queue'}</h3>
              <p class="card-subtitle">Active return requests assigned to ${U.escapeHtml(user.orgName)}</p>
            </div>
            <a href="manufacturer.html" class="btn btn-sm btn-outline">Open Portal</a>
          </div>
          <div class="table-wrap" style="border:none;border-radius:0;">
            <table class="data-table">
              <thead><tr><th>Return ID</th><th>Product / Batch</th><th>Qty</th><th>Status</th></tr></thead>
              <tbody>
                ${queueRows.length === 0
                  ? '<tr><td colspan="4" class="empty-state">No pending items in your queue.</td></tr>'
                  : queueRows.map((r) => `
                    <tr>
                      <td class="mono">${U.escapeHtml(r.id)}</td>
                      <td><strong>${U.escapeHtml(r.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(r.batchNumber)}</span></td>
                      <td>${r.quantity}</td>
                      <td>${U.statusBadge(r.status)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      const mfgAudit = state.auditLogs.filter((a) => ['Manufacturer Returns', 'Quality Inspection', 'Logistics'].includes(a.module));
      panelsHtml = mfgPanel + renderAuditCard(mfgAudit.length ? mfgAudit : state.auditLogs, user, 'Manufacturer Activity Log', 'Recent return review, transit, and QA events');

    } else if (user.orgType === 'Disposal Agency') {
      const myDisposals = state.disposalRequests.filter((d) => d.agencyOrgId === user.orgId || !d.agencyOrgId);
      const pendingPickups = myDisposals.filter((d) => ['Disposal Pending', 'Approved', 'Pickup Scheduled'].includes(d.status)).length;
      const inTransit = myDisposals.filter((d) => ['Collected', 'In Transit'].includes(d.status)).length;
      const inFacility = myDisposals.filter((d) => ['Verified at Facility', 'Processing'].includes(d.status)).length;
      const certs = state.disposalCertificates.length;

      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Assigned Requests</div>
          <div class="kpi-value">${myDisposals.length}</div>
          <div class="kpi-sub">${U.escapeHtml(user.orgName)}</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Pending Collection / Transit</div>
          <div class="kpi-value">${pendingPickups} / ${inTransit}</div>
          <div class="kpi-sub">Collection Operator queue</div>
        </div>
        <div class="kpi-card kpi-info">
          <div class="kpi-label">In Facility Processing</div>
          <div class="kpi-value">${inFacility}</div>
          <div class="kpi-sub">Facility Operator queue</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Certificates Issued</div>
          <div class="kpi-value">${certs}</div>
          <div class="kpi-sub">Simulated disposal records</div>
        </div>
      `;
      quickActionsHtml = renderQuickActions([
        { module: 'disposal-agency', href: 'disposal-agency.html', label: 'Open Disposal Agency Portal', className: 'btn-primary' },
        { module: 'disposal', href: 'disposal.html', label: 'View Certificates', className: 'btn-outline' },
        { module: 'compliance', href: 'compliance.html', label: 'Audit Logs', className: 'btn-outline' }
      ], user);

      const agencyQueue = myDisposals
        .filter((d) => user.role === 'Disposal Facility Operator'
          ? ['In Transit', 'Collected', 'Verified at Facility', 'Processing'].includes(d.status)
          : ['Disposal Pending', 'Approved', 'Pickup Scheduled', 'Collected'].includes(d.status))
        .slice(0, 6);

      const agencyPanel = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">${user.role === 'Disposal Facility Operator' ? 'Facility Processing Queue' : 'Pickup & Collection Queue'}</h3>
              <p class="card-subtitle">Active disposal requests for ${U.escapeHtml(user.orgName)}</p>
            </div>
            <a href="disposal-agency.html" class="btn btn-sm btn-outline">Open Portal</a>
          </div>
          <div class="table-wrap" style="border:none;border-radius:0;">
            <table class="data-table">
              <thead><tr><th>Disposal ID</th><th>Hospital &amp; Item</th><th>Qty</th><th>Status</th></tr></thead>
              <tbody>
                ${agencyQueue.length === 0
                  ? '<tr><td colspan="4" class="empty-state">No active requests in your queue.</td></tr>'
                  : agencyQueue.map((d) => `
                    <tr>
                      <td class="mono">${U.escapeHtml(d.id)}</td>
                      <td><strong>${U.escapeHtml(d.productName)}</strong><br><span class="text-muted" style="font-size:11.5px;">${U.escapeHtml(d.hospitalName)}</span></td>
                      <td>${d.quantity}</td>
                      <td>${U.statusBadge(d.status)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      const dispAudit = state.auditLogs.filter((a) => ['Disposal', 'Disposal Agency'].includes(a.module));
      panelsHtml = agencyPanel + renderAuditCard(dispAudit.length ? dispAudit : state.auditLogs, user, 'Disposal Activity Log', 'Recent pickup, facility verification, and certificate events');

    } else {
      // System Administrator — Platform-Wide Overview
      adminStats = computeAdminStats(state, summary);

      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Stakeholder Organizations</div>
          <div class="kpi-value">${adminStats.hospitals + adminStats.manufacturers + adminStats.disposalAgencies}</div>
          <div class="kpi-sub">Hospitals: ${adminStats.hospitals} &middot; Mfrs: ${adminStats.manufacturers} &middot; Disposal: ${adminStats.disposalAgencies}</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Registered Users</div>
          <div class="kpi-value">${adminStats.totalUsers}</div>
          <div class="kpi-sub">Active: ${adminStats.activeUsers} &middot; Inactive: ${adminStats.inactiveUsers}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Medicine Inventory</div>
          <div class="kpi-value">${adminStats.totalBatches} Batches</div>
          <div class="kpi-sub">${adminStats.activeBatches} active &middot; ${adminStats.totalUnits.toLocaleString('en-IN')} units</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Near-Expiry Alerts (&le;180d)</div>
          <div class="kpi-value">${adminStats.approachingExpiry}</div>
          <div class="kpi-sub">180d: ${adminStats.band180} &middot; 90d: ${adminStats.band90} &middot; 30d: ${adminStats.band30}</div>
        </div>
        <div class="kpi-card kpi-danger">
          <div class="kpi-label">Expired &amp; Damaged Stock</div>
          <div class="kpi-value">${adminStats.expiredBatches} / ${adminStats.damagedBatches}</div>
          <div class="kpi-sub">Expired: ${adminStats.expiredBatches} &middot; Damaged: ${adminStats.damagedBatches} (${adminStats.openDamageReports} open)</div>
        </div>
        <div class="kpi-card kpi-info">
          <div class="kpi-label">Return Requests</div>
          <div class="kpi-value">${adminStats.pendingReturns} / ${adminStats.completedReturns}</div>
          <div class="kpi-sub">Pending: ${adminStats.pendingReturns} &middot; Completed: ${adminStats.completedReturns}</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Marketplace Listings</div>
          <div class="kpi-value">${adminStats.activeListings} / ${adminStats.totalListings}</div>
          <div class="kpi-sub">Active / Total &middot; ${adminStats.marketplaceTransfers} transfer(s)</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Disposal Requests &amp; Certs</div>
          <div class="kpi-value">${adminStats.pendingDisposals} / ${adminStats.completedDisposals}</div>
          <div class="kpi-sub">Pending / Completed &middot; ${adminStats.certificatesCount} certificate(s)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Inventory Value</div>
          <div class="kpi-value">${U.formatCurrency(adminStats.totalInventoryValue)}</div>
          <div class="kpi-sub">Active non-expired stock value</div>
        </div>
        <div class="kpi-card kpi-success">
          <div class="kpi-label">Financial Loss Prevented</div>
          <div class="kpi-value">${U.formatCurrency(adminStats.netLossPrevented)}</div>
          <div class="kpi-sub">Returns + Marketplace recovery</div>
        </div>
      `;

      quickActionsHtml = renderQuickActions([
        { module: 'admin', href: 'admin.html', label: 'Admin Governance Console', className: 'btn-primary' },
        { module: 'analytics', href: 'analytics.html', label: 'Financial Analytics', className: 'btn-secondary' },
        { module: 'compliance', href: 'compliance.html', label: 'Audit Trail', className: 'btn-outline' }
      ], user);

      chartsSectionHtml = `
        <div class="grid-2 mb-3">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Inventory Health &amp; Expiry Alerts</h3>
                <p class="card-subtitle">Safe, 180/90/30-day near-expiry, expired, and damaged batches</p>
              </div>
            </div>
            <div class="card-body"><div class="chart-box"><canvas id="adminChartExpiry"></canvas></div></div>
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Platform Workflow Activity</h3>
                <p class="card-subtitle">Returns, marketplace listings, disposals, and certificates</p>
              </div>
            </div>
            <div class="card-body"><div class="chart-box"><canvas id="adminChartWorkflows"></canvas></div></div>
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Stakeholders &amp; User Accounts</h3>
                <p class="card-subtitle">Organizations by type and active/inactive user distribution</p>
              </div>
            </div>
            <div class="card-body"><div class="chart-box"><canvas id="adminChartStakeholders"></canvas></div></div>
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Platform Financial Summary (&#8377;)</h3>
                <p class="card-subtitle">Total inventory value, loss prevented, and expiry exposure</p>
              </div>
            </div>
            <div class="card-body"><div class="chart-box"><canvas id="adminChartFinancial"></canvas></div></div>
          </div>
        </div>
      `;

      const orgSummaryRows = [
        { label: 'Hospitals', count: adminStats.hospitals, detail: `${state.organizations.filter((o) => o.type === 'Hospital' && o.status === 'Approved').length} approved` },
        { label: 'Manufacturers', count: adminStats.manufacturers, detail: `${state.organizations.filter((o) => o.type === 'Manufacturer' && o.status === 'Approved').length} approved` },
        { label: 'Disposal Agencies', count: adminStats.disposalAgencies, detail: `${state.organizations.filter((o) => o.type === 'Disposal Agency' && o.status === 'Pending').length} pending approval` },
        { label: 'Registered Users', count: adminStats.totalUsers, detail: `${adminStats.activeUsers} active / ${adminStats.inactiveUsers} inactive` },
        { label: 'Return Requests', count: adminStats.totalReturns, detail: `${adminStats.pendingReturns} pending / ${adminStats.completedReturns} completed` },
        { label: 'Disposal &amp; Certificates', count: adminStats.totalDisposals, detail: `${adminStats.pendingDisposals} pending / ${adminStats.completedDisposals} completed / ${adminStats.certificatesCount} certs` }
      ];

      const platformSummaryCard = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Platform Operations Summary</h3>
              <p class="card-subtitle">Cross-stakeholder counts across organizations, users, and workflows</p>
            </div>
            <a href="admin.html" class="btn btn-sm btn-outline">Manage in Admin</a>
          </div>
          <div class="table-wrap" style="border:none;border-radius:0;">
            <table class="data-table">
              <thead><tr><th>Category</th><th>Total</th><th>Breakdown</th></tr></thead>
              <tbody>
                ${orgSummaryRows.map((row) => `
                  <tr>
                    <td><strong>${row.label}</strong></td>
                    <td><span class="badge badge-info">${row.count}</span></td>
                    <td class="text-muted">${U.escapeHtml(row.detail)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      panelsHtml = platformSummaryCard + renderAuditCard(state.auditLogs, user, 'Recent Platform Audit Activity', 'Latest cross-module operational events');
      extraSectionHtml = `<div class="mt-3">${renderExpiryWatchlistCard(hospInv, user)}</div>`;
    }

    root.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Welcome, ${U.escapeHtml(user.fullName)}</h1>
          <p class="page-desc">${U.escapeHtml(user.role)} &middot; ${U.escapeHtml(user.orgName)} (${U.escapeHtml(user.orgType)})</p>
        </div>
        <div class="flex-gap">${quickActionsHtml}</div>
      </div>

      <div class="kpi-grid">${kpiCardsHtml}</div>

      ${chartsSectionHtml}

      <div class="grid-2">
        ${panelsHtml}
      </div>
      ${extraSectionHtml}
    `;

    if (adminStats) {
      renderAdminChart('adminChartExpiry', {
        type: 'doughnut',
        data: {
          labels: ['Safe (>180d)', '180-Day Band', '90-Day Band', '30-Day Band', 'Expired', 'Damaged'],
          datasets: [{
            data: [
              adminStats.safeBatches,
              adminStats.band180,
              adminStats.band90,
              adminStats.band30,
              adminStats.expiredBatches,
              adminStats.damagedBatches
            ],
            backgroundColor: ['#8BAE98', '#7895B8', '#B6915E', '#C47D64', '#9B4343', '#64748B']
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      });

      renderAdminChart('adminChartWorkflows', {
        type: 'bar',
        data: {
          labels: ['Pending Returns', 'Completed Returns', 'Active Listings', 'Pending Disposals', 'Completed Disposals', 'Certificates'],
          datasets: [{
            label: 'Records',
            data: [
              adminStats.pendingReturns,
              adminStats.completedReturns,
              adminStats.activeListings,
              adminStats.pendingDisposals,
              adminStats.completedDisposals,
              adminStats.certificatesCount
            ],
            backgroundColor: ['#7895B8', '#8BAE98', '#7895B8', '#B6915E', '#8BAE98', '#5B789B']
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
        }
      });

      renderAdminChart('adminChartStakeholders', {
        type: 'bar',
        data: {
          labels: ['Hospitals', 'Manufacturers', 'Disposal Agencies', 'Active Users', 'Inactive Users'],
          datasets: [{
            label: 'Count',
            data: [
              adminStats.hospitals,
              adminStats.manufacturers,
              adminStats.disposalAgencies,
              adminStats.activeUsers,
              adminStats.inactiveUsers
            ],
            backgroundColor: ['#7895B8', '#8BAE98', '#64748B', '#8BAE98', '#9B4343']
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
        }
      });

      renderAdminChart('adminChartFinancial', {
        type: 'bar',
        data: {
          labels: ['Total Inventory Value', 'Financial Loss Prevented', 'Projected Expiry Loss', 'Actual Expired Loss'],
          datasets: [{
            label: 'Amount (INR)',
            data: [
              adminStats.totalInventoryValue,
              adminStats.netLossPrevented,
              adminStats.projectedExpiryLoss,
              adminStats.actualExpiredLoss
            ],
            backgroundColor: ['#7895B8', '#8BAE98', '#B6915E', '#9B4343']
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true } }
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', renderDashboard);
})(window);
