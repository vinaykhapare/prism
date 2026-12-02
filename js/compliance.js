/* ==========================================================================
   PRISM — Compliance & Append-Only Audit Trail Module
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function initCompliancePage() {
    const auth = PRISM.App.initShell({ moduleKey: 'compliance', pageTitle: 'Compliance & Audit Logs' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();

    // Populate filter dropdowns
    const modules = Array.from(new Set(state.auditLogs.map((a) => a.module))).sort();
    const actions = Array.from(new Set(state.auditLogs.map((a) => a.action))).sort();
    const users = Array.from(new Set(state.auditLogs.map((a) => a.user))).sort();

    const modEl = document.getElementById('audFilterModule');
    const actEl = document.getElementById('audFilterAction');
    const usrEl = document.getElementById('audFilterUser');

    if (modEl) modEl.innerHTML = '<option value="">All Modules</option>' + modules.map((m) => `<option value="${U.escapeHtml(m)}">${U.escapeHtml(m)}</option>`).join('');
    if (actEl) actEl.innerHTML = '<option value="">All Event Types</option>' + actions.map((a) => `<option value="${U.escapeHtml(a)}">${U.escapeHtml(a)}</option>`).join('');
    if (usrEl) usrEl.innerHTML = '<option value="">All Users</option>' + users.map((u) => `<option value="${U.escapeHtml(u)}">${U.escapeHtml(u)}</option>`).join('');

    ['audSearchBatch', 'audFromDate', 'audToDate', 'audFilterUser', 'audFilterAction', 'audFilterModule'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', render);
        el.addEventListener('change', render);
      }
    });

    document.getElementById('audPrintBtn')?.addEventListener('click', () => global.print());
    document.getElementById('audExportJsonBtn')?.addEventListener('click', () => {
      PRISM.Storage.exportJSON();
      U.showToast('Audit & system backup exported as JSON.', 'success');
    });

    function render() {
      const s = PRISM.Storage.getState();
      const batchSearch = (document.getElementById('audSearchBatch')?.value || '').trim().toLowerCase();
      const fromDate = document.getElementById('audFromDate')?.value || '';
      const toDate = document.getElementById('audToDate')?.value || '';
      const fUser = document.getElementById('audFilterUser')?.value || '';
      const fAction = document.getElementById('audFilterAction')?.value || '';
      const fModule = document.getElementById('audFilterModule')?.value || '';

      const filtered = s.auditLogs.filter((a) => {
        if (batchSearch) {
          const hay = `${a.relatedId} ${a.previousValue} ${a.newValue} ${a.action}`.toLowerCase();
          if (!hay.includes(batchSearch)) return false;
        }
        if (fUser && a.user !== fUser) return false;
        if (fAction && a.action !== fAction) return false;
        if (fModule && a.module !== fModule) return false;
        const isoDay = String(a.timestamp || '').slice(0, 10);
        if (fromDate && isoDay < fromDate) return false;
        if (toDate && isoDay > toDate) return false;
        return true;
      });

      const countEl = document.getElementById('audTotalCount');
      if (countEl) countEl.textContent = `${filtered.length} of ${s.auditLogs.length} event(s)`;

      const tbody = document.getElementById('auditTableBody');
      tbody.innerHTML = filtered.length === 0
        ? '<tr><td colspan="8" class="empty-state">No audit events match your filter criteria.</td></tr>'
        : filtered.map((a) => `
          <tr>
            <td class="mono" style="font-size:11.5px;">${U.escapeHtml(a.id)}</td>
            <td style="white-space:nowrap;font-size:12px;">${U.formatDateTime(a.timestamp)}</td>
            <td><strong>${U.escapeHtml(a.user)}</strong><br><span class="text-muted" style="font-size:11px;">${U.escapeHtml(a.organization)}</span></td>
            <td><span class="badge badge-neutral">${U.escapeHtml(a.module)}</span></td>
            <td><strong>${U.escapeHtml(a.action)}</strong></td>
            <td style="font-size:12px;">${U.escapeHtml(a.previousValue)}</td>
            <td style="font-size:12px;">${U.escapeHtml(a.newValue)}</td>
            <td class="mono" style="font-size:11.5px;">${U.escapeHtml(a.relatedId)}</td>
          </tr>
        `).join('');
    }

    render();
  }

  PRISM.CompliancePage = { initCompliancePage };
})(window);
