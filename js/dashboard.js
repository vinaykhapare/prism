/* ==========================================================================
   PRISM — Role-Based Dynamic Dashboard Controller
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function renderDashboard() {
    const auth = PRISM.App.initShell({ moduleKey: 'dashboard', pageTitle: 'Role Dashboard' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const state = PRISM.Storage.getState();
    const root = document.getElementById('dashboardRoot');
    if (!root) return;

    const isHospital = user.orgType === 'Hospital';
    const hospInv = isHospital
      ? state.inventory.filter((i) => i.orgId === user.orgId)
      : state.inventory;

    const summary = PRISM.ExpiryEngine.getSummaryCounts(isHospital ? user.orgId : null);
    const activeVal = hospInv
      .filter((i) => !['Expired', 'Consumed', 'Disposed', 'Returned & Redistributed'].includes(i.status) && Number(i.quantity) > 0)
      .reduce((s, i) => s + Number(i.quantity) * Number(i.unitPrice), 0);

    const pendingReturns = state.returnRequests.filter((r) =>
      (user.orgType === 'Hospital' ? r.hospitalOrgId === user.orgId : user.orgType === 'Manufacturer' ? r.manufacturerOrgId === user.orgId : true) &&
      !['Redistributed', 'Rejected', 'Sent for Disposal'].includes(r.status)
    );
    const pendingDamage = state.damageReports.filter((d) => d.status === 'Submitted' || d.status === 'Under Review');
    const activeQuarantine = state.quarantineRecords.filter((q) => q.status === 'Active' || q.status === 'Overdue');
    const openDisposal = state.disposalRequests.filter((d) => d.status !== 'Closed' && d.status !== 'Rejected');

    let kpiCardsHtml = '';
    let quickActionsHtml = '';

    if (user.orgType === 'Hospital') {
      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Active Inventory Value</div>
          <div class="kpi-value">${U.formatCurrency(activeVal)}</div>
          <div class="kpi-sub">${summary.totalActive} active batch(es)</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Approaching Expiry (≤180d)</div>
          <div class="kpi-value">${summary.approachingExpiry}</div>
          <div class="kpi-sub">30d: ${summary.band30} · 90d: ${summary.band90} · 180d: ${summary.band180}</div>
        </div>
        <div class="kpi-card kpi-danger">
          <div class="kpi-label">Expired / Quarantine</div>
          <div class="kpi-value">${summary.expired} / ${activeQuarantine.length}</div>
          <div class="kpi-sub">${pendingDamage.length} damage report(s) pending</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Active Returns &amp; Disposal</div>
          <div class="kpi-value">${pendingReturns.length} / ${openDisposal.length}</div>
          <div class="kpi-sub">Returnable Queue: ${summary.returnableQueue} · Mkt: ${summary.marketplaceQueue}</div>
        </div>
      `;
      quickActionsHtml = `
        <a href="inventory.html" class="btn btn-primary">Manage Inventory</a>
        <a href="expiry-monitoring.html" class="btn btn-outline">Expiry Bands</a>
        <a href="returns.html" class="btn btn-outline">Manufacturer Returns</a>
        <a href="marketplace.html" class="btn btn-outline">Marketplace</a>
        <a href="damage-management.html" class="btn btn-outline">Damage Reports</a>
        <a href="quarantine.html" class="btn btn-outline">48h Quarantine</a>
        <a href="analytics.html" class="btn btn-secondary">Financial Analytics</a>
      `;
    } else if (user.orgType === 'Manufacturer') {
      const mfgReturns = state.returnRequests.filter((r) => r.manufacturerOrgId === user.orgId);
      const awaitingReview = mfgReturns.filter((r) => r.status === 'Submitted' || r.status === 'Under Review').length;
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
          <div class="kpi-label">Awaiting Review</div>
          <div class="kpi-value">${awaitingReview}</div>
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
      quickActionsHtml = `
        <a href="manufacturer.html" class="btn btn-primary">Open Manufacturer Return &amp; QA Portal</a>
        <a href="compliance.html" class="btn btn-outline">View Audit Logs</a>
      `;
    } else if (user.orgType === 'Disposal Agency') {
      const myDisposals = state.disposalRequests.filter((d) => d.agencyOrgId === user.orgId || !d.agencyOrgId);
      const pendingPickups = myDisposals.filter((d) => ['Disposal Pending', 'Approved', 'Pickup Scheduled'].includes(d.status)).length;
      const inFacility = myDisposals.filter((d) => ['Collected', 'Verified at Facility', 'Processing'].includes(d.status)).length;
      const certs = state.disposalCertificates.length;

      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Assigned Requests</div>
          <div class="kpi-value">${myDisposals.length}</div>
          <div class="kpi-sub">${U.escapeHtml(user.orgName)}</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Pending Collection</div>
          <div class="kpi-value">${pendingPickups}</div>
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
      quickActionsHtml = `
        <a href="disposal-agency.html" class="btn btn-primary">Open Disposal Agency Portal</a>
        <a href="disposal.html" class="btn btn-outline">View Certificates</a>
        <a href="compliance.html" class="btn btn-outline">Audit Logs</a>
      `;
    } else {
      kpiCardsHtml = `
        <div class="kpi-card">
          <div class="kpi-label">Organizations</div>
          <div class="kpi-value">${state.organizations.length}</div>
          <div class="kpi-sub">${state.organizations.filter((o) => o.status === 'Pending').length} pending approval</div>
        </div>
        <div class="kpi-card kpi-teal">
          <div class="kpi-label">Registered Users</div>
          <div class="kpi-value">${state.users.length}</div>
          <div class="kpi-sub">${state.users.filter((u) => u.status === 'Active').length} active accounts</div>
        </div>
        <div class="kpi-card kpi-warning">
          <div class="kpi-label">Inventory Batches</div>
          <div class="kpi-value">${state.inventory.length}</div>
          <div class="kpi-sub">${pendingReturns.length} active return(s)</div>
        </div>
        <div class="kpi-card kpi-danger">
          <div class="kpi-label">Disposal Requests</div>
          <div class="kpi-value">${openDisposal.length} Open</div>
          <div class="kpi-sub">${state.disposalCertificates.length} certificate(s) issued</div>
        </div>
      `;
      quickActionsHtml = `
        <a href="admin.html" class="btn btn-primary">Admin Governance Console</a>
        <a href="analytics.html" class="btn btn-secondary">Financial Analytics</a>
        <a href="compliance.html" class="btn btn-outline">Audit Trail</a>
      `;
    }

    const recentAudit = state.auditLogs.slice(0, 6);
    const urgentBatches = hospInv
      .filter((i) => Number(i.quantity) > 0 && i.daysRemaining !== null && i.daysRemaining <= 90 && !['Consumed', 'Disposed', 'Returned & Redistributed'].includes(i.status))
      .sort((a, b) => a.daysRemaining - b.daysRemaining)
      .slice(0, 6);

    root.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Welcome, ${U.escapeHtml(user.fullName)}</h1>
          <p class="page-desc">${U.escapeHtml(user.role)} · ${U.escapeHtml(user.orgName)} (${U.escapeHtml(user.orgType)})</p>
        </div>
        <div class="flex-gap">${quickActionsHtml}</div>
      </div>

      <div class="kpi-grid">${kpiCardsHtml}</div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Priority Expiry &amp; Risk Watchlist</h3>
              <p class="card-subtitle">Batches expired or within 90 days of expiry</p>
            </div>
            <a href="expiry-monitoring.html" class="btn btn-sm btn-outline">View All</a>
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
                      <td>${b.daysRemaining < 0 ? `<span style="color:#B91C1C;font-weight:700;">${b.daysRemaining}d</span>` : `${b.daysRemaining}d`}</td>
                      <td>${U.statusBadge(b.expiryBand)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Recent Audit Activity</h3>
              <p class="card-subtitle">Live append-only events from centralized localStorage</p>
            </div>
            <a href="compliance.html" class="btn btn-sm btn-outline">Full Audit Trail</a>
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
                ${recentAudit.map((a) => `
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
      </div>
    `;
  }

  document.addEventListener('DOMContentLoaded', renderDashboard);
})(window);
