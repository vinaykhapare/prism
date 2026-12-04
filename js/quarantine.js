/* ==========================================================================
   PRISM — Quarantine Management (48-Hour Compliance Timer + 12h Alerts)
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});
  let tickerId = null;

  function initQuarantinePage() {
    const auth = PRISM.App.initShell({ moduleKey: 'quarantine', pageTitle: 'Quarantine Management' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const canInitiate = PRISM.Auth.canPerform('quarantine:initiate', user) || user.role === 'System Administrator';
    const canResolve = PRISM.Auth.canPerform('quarantine:resolve', user) || user.role === 'System Administrator';

    let activeTab = 'ACTIVE';

    const initBtn = document.getElementById('newQuarantineBtn');
    if (initBtn) {
      initBtn.classList.toggle('hidden', !canInitiate);
      initBtn.addEventListener('click', () => openInitiateQuarantineModal(user, render));
    }

    const testModeToggle = document.getElementById('quarantineTestModeToggle');
    if (testModeToggle) {
      const state = PRISM.Storage.getState();
      testModeToggle.checked = Boolean(state.settings && state.settings.quarantineTestMode);
      testModeToggle.addEventListener('change', (e) => {
        const s = PRISM.Storage.getState();
        s.settings.quarantineTestMode = e.target.checked;
        PRISM.Storage.saveState(s);
        PRISM.ExpiryEngine.checkQuarantineTimers(s);
        PRISM.Storage.saveState(s);
        PRISM.App.updateNotificationBadge();
        U.showToast(
          e.target.checked
            ? 'Demo Test Mode enabled: 48s compliance timer & 12s alert intervals (default 48h rule preserved).'
            : 'Standard 48-hour compliance timer & 12-hour alert interval active.',
          'info'
        );
        render();
      });
    }

    document.querySelectorAll('#quarantineTabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#quarantineTabs .tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    function computeRemaining(q, settings) {
      const testMode = Boolean(settings && settings.quarantineTestMode);
      const startMs = new Date(q.initiatedAt).getTime();
      const dueMs = testMode
        ? startMs + (Number(settings.quarantineTestTotalSeconds || 48) * 1000)
        : new Date(q.dueAt).getTime();
      return dueMs - Date.now();
    }

    function render() {
      const state = PRISM.Storage.getState();
      PRISM.ExpiryEngine.checkQuarantineTimers(state);
      PRISM.Storage.saveState(state);
      PRISM.App.updateNotificationBadge();

      const records = state.quarantineRecords.filter((q) => {
        if (user.orgType === 'Hospital' && q.orgId !== user.orgId) return false;
        return true;
      });

      const activeCount = records.filter((q) => q.status === 'Active').length;
      const overdueCount = records.filter((q) => q.status === 'Overdue').length;
      const historyCount = records.filter((q) => ['Released', 'Sent for Disposal'].includes(q.status)).length;

      document.getElementById('quarantineKpiGrid').innerHTML = `
        <div class="kpi-card kpi-warning"><div class="kpi-label">Active Quarantine Cases</div><div class="kpi-value">${activeCount}</div><div class="kpi-sub">48-hour compliance window</div></div>
        <div class="kpi-card kpi-danger"><div class="kpi-label">Overdue Cases</div><div class="kpi-value">${overdueCount}</div><div class="kpi-sub">Exceeded 48h SLA</div></div>
        <div class="kpi-card kpi-teal"><div class="kpi-label">Resolved / History</div><div class="kpi-value">${historyCount}</div><div class="kpi-sub">Released or disposed</div></div>
      `;

      const filtered = records.filter((q) => {
        if (activeTab === 'ACTIVE') return q.status === 'Active';
        if (activeTab === 'OVERDUE') return q.status === 'Overdue';
        if (activeTab === 'HISTORY') return ['Released', 'Sent for Disposal'].includes(q.status);
        return true;
      });

      const tbody = document.getElementById('quarantineTableBody');
      tbody.innerHTML = filtered.length === 0
        ? '<tr><td colspan="8" class="empty-state">No quarantine cases in this view.</td></tr>'
        : filtered.map((q) => {
          const isOpen = ['Active', 'Overdue'].includes(q.status);
          const remMs = computeRemaining(q, state.settings);
          const timerHtml = isOpen
            ? `<span class="mono q-timer ${remMs <= 0 ? 'text-danger' : 'text-primary'}" data-qid="${U.escapeHtml(q.id)}" style="font-weight:700;">${remMs <= 0 ? 'OVERDUE (' + U.formatDurationMs(remMs) + ')' : U.formatDurationMs(remMs)}</span>`
            : `<span class="text-muted">Closed ${U.formatDateTime(q.resolvedAt)}</span>`;

          const alertsLabel = (q.alertsSent || []).length > 0
            ? q.alertsSent.map((a) => `${a}${state.settings.quarantineTestMode ? 's' : 'h'}`).join(', ')
            : 'None yet';

          return `
            <tr>
              <td class="mono"><strong>${U.escapeHtml(q.id)}</strong></td>
              <td><strong>${U.escapeHtml(q.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(q.batchNumber)} (${q.quantity} units)</span></td>
              <td style="max-width:210px;font-size:12px;">${U.escapeHtml(q.reason)}</td>
              <td>${U.escapeHtml(q.assignedOfficer)}<br><span class="text-muted" style="font-size:11.5px;">By: ${U.escapeHtml(q.initiatedBy)}</span></td>
              <td>${timerHtml}<br><span class="text-muted" style="font-size:11px;">Alerts: ${U.escapeHtml(alertsLabel)}</span></td>
              <td>${U.statusBadge(q.status)}</td>
              <td>${U.formatDateTime(q.initiatedAt)}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-sm btn-outline" data-view="${U.escapeHtml(q.id)}">Case Details</button>
                  ${canResolve && isOpen
                    ? `<button type="button" class="btn btn-sm btn-primary" data-resolve="${U.escapeHtml(q.id)}">Resolve</button>` : ''}
                </div>
              </td>
            </tr>
          `;
        }).join('');

      tbody.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => openCaseDetails(b.getAttribute('data-view'))));
      tbody.querySelectorAll('[data-resolve]').forEach((b) => b.addEventListener('click', () => openResolveModal(b.getAttribute('data-resolve'), user, render)));
    }

    render();

    if (tickerId) clearInterval(tickerId);
    tickerId = setInterval(() => {
      const state = PRISM.Storage.getState();
      const prevNotifCount = state.notifications.length;
      PRISM.ExpiryEngine.checkQuarantineTimers(state);
      if (state.notifications.length !== prevNotifCount) {
        PRISM.Storage.saveState(state);
        PRISM.App.updateNotificationBadge();
        render();
        return;
      }
      document.querySelectorAll('.q-timer').forEach((el) => {
        const qid = el.getAttribute('data-qid');
        const q = state.quarantineRecords.find((x) => x.id === qid);
        if (!q) return;
        const remMs = computeRemaining(q, state.settings);
        el.className = `mono q-timer ${remMs <= 0 ? 'text-danger' : 'text-primary'}`;
        el.textContent = remMs <= 0 ? `OVERDUE (${U.formatDurationMs(remMs)})` : U.formatDurationMs(remMs);
        if (remMs <= 0 && q.status === 'Active') {
          q.status = 'Overdue';
          PRISM.Storage.saveState(state);
          render();
        }
      });
    }, 1000);
  }

  function openInitiateQuarantineModal(user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const eligible = state.inventory.filter((i) => {
      if (user.orgType === 'Hospital' && i.orgId !== user.orgId) return false;
      return Number(i.quantity) > 0 && !['Quarantined', 'Consumed', 'Disposed'].includes(i.status);
    });
    if (eligible.length === 0) {
      U.showToast('No non-quarantined inventory available.', 'warning');
      return;
    }

    const invOpts = eligible.map((i) => `<option value="${U.escapeHtml(i.id)}">${U.escapeHtml(i.productName)} · Batch ${U.escapeHtml(i.batchNumber)} (Qty: ${i.quantity})</option>`).join('');
    const officers = state.users.filter((u) => u.role === 'Compliance Officer' || u.role === 'System Administrator');
    const offOpts = officers.map((o) => `<option value="${U.escapeHtml(o.fullName)}">${U.escapeHtml(o.fullName)}</option>`).join('');

    U.openModal({
      title: 'Move Inventory to 48-Hour Quarantine',
      size: 'md',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Select Medicine Batch <span class="req">*</span></label>
          <select id="mqInv" class="form-select">${invOpts}</select>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Quantity <span class="req">*</span></label>
            <input type="number" id="mqQty" class="form-control" min="1" value="${eligible[0].quantity}" />
          </div>
          <div class="form-group">
            <label class="form-label">Assigned Compliance Officer <span class="req">*</span></label>
            <select id="mqOfficer" class="form-select">${offOpts}</select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Quarantine Reason <span class="req">*</span></label>
          <textarea id="mqReason" class="form-textarea" rows="2" placeholder="Describe excursion, recall alert, or quality hold reason..."></textarea>
        </div>
      `,
      onRender: ({ body }) => {
        const sel = body.querySelector('#mqInv');
        sel.addEventListener('change', () => {
          const item = state.inventory.find((i) => i.id === sel.value);
          if (item) body.querySelector('#mqQty').value = item.quantity;
        });
      },
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Start Quarantine Timer',
          className: 'btn btn-warning',
          onClick: ({ body, close }) => {
            const invId = body.querySelector('#mqInv').value;
            const qty = Number(body.querySelector('#mqQty').value);
            const officer = body.querySelector('#mqOfficer').value;
            const reason = body.querySelector('#mqReason').value.trim();
            const item = state.inventory.find((i) => i.id === invId);

            if (!item || !qty || qty <= 0 || qty > item.quantity || !reason) {
              U.showToast('Provide a valid quantity and quarantine reason.', 'error');
              return;
            }

            const prevStatus = item.status;
            item.status = 'Quarantined';
            item.history = item.history || [];
            item.history.unshift({
              timestamp: new Date().toISOString(),
              action: 'Quarantined',
              details: `${qty} units placed in 48h quarantine by ${user.fullName}.`
            });

            const qId = U.generateId('QRN');
            state.quarantineRecords.unshift({
              id: qId,
              inventoryId: item.id,
              orgId: item.orgId,
              productName: item.productName,
              batchNumber: item.batchNumber,
              quantity: qty,
              reason,
              initiatedBy: user.fullName,
              assignedOfficer: officer,
              initiatedAt: new Date().toISOString(),
              dueAt: U.addHoursISO(48),
              alertsSent: [],
              status: 'Active',
              resolutionNotes: '',
              resolvedAt: null
            });

            PRISM.Storage.saveState(state);
            PRISM.ExpiryEngine.refreshAll();
            PRISM.Storage.appendAuditLog({
              action: 'Quarantine Initiated',
              module: 'Quarantine',
              previousValue: prevStatus,
              newValue: `Quarantined (${qId}, 48h SLA)`,
              relatedId: qId
            });
            PRISM.Storage.pushNotification({
              title: `Quarantine Started: ${qId}`,
              message: `${item.productName} (${qty} units) placed in 48h quarantine. Officer: ${officer}.`,
              category: 'Quarantine',
              targetRole: 'Compliance Officer',
              relatedId: qId
            });

            U.showToast(`Quarantine case ${qId} started.`, 'success');
            close();
            onDone();
          }
        }
      ]
    });
  }

  function openCaseDetails(qId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const q = state.quarantineRecords.find((x) => x.id === qId);
    if (!q) return;

    U.openModal({
      title: `Quarantine Case — ${q.id}`,
      size: 'md',
      bodyHtml: `
        <div class="grid-2 mb-3">
          <div><div class="text-muted" style="font-size:11.5px;">Product</div><strong>${U.escapeHtml(q.productName)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Batch / Quantity</div><strong class="mono">${U.escapeHtml(q.batchNumber)}</strong> (${q.quantity} units)</div>
          <div><div class="text-muted" style="font-size:11.5px;">Initiated By</div><strong>${U.escapeHtml(q.initiatedBy)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Compliance Officer</div><strong>${U.escapeHtml(q.assignedOfficer)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Initiation Timestamp</div><strong>${U.formatDateTime(q.initiatedAt)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">48h Compliance Deadline</div><strong>${U.formatDateTime(q.dueAt)}</strong></div>
        </div>
        <div class="mb-2"><strong>Status:</strong> ${U.statusBadge(q.status)}</div>
        <div class="mb-2"><strong>Quarantine Reason:</strong> <span class="text-muted">${U.escapeHtml(q.reason)}</span></div>
        ${q.resolutionNotes ? `<div class="alert alert-info mt-2"><span><strong>Resolution (${U.formatDateTime(q.resolvedAt)}):</strong> ${U.escapeHtml(q.resolutionNotes)}</span></div>` : ''}
      `,
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
    });
  }

  function openResolveModal(qId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const q = state.quarantineRecords.find((x) => x.id === qId);
    if (!q) return;

    U.openModal({
      title: `Resolve Quarantine Case — ${q.id}`,
      size: 'sm',
      bodyHtml: `
        <p><strong>${U.escapeHtml(q.productName)}</strong> (Batch <span class="mono">${U.escapeHtml(q.batchNumber)}</span>)</p>
        <div class="form-group">
          <label class="form-label">Compliance Decision <span class="req">*</span></label>
          <select id="qrDec" class="form-select">
            <option value="Release">Release Back to Active Inventory</option>
            <option value="Dispose">Route to Safe Disposal (Generate Ticket)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Resolution Notes <span class="req">*</span></label>
          <textarea id="qrNotes" class="form-textarea" rows="2" placeholder="Enter QA stability / compliance findings..."></textarea>
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Confirm Resolution',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const dec = body.querySelector('#qrDec').value;
            const notes = body.querySelector('#qrNotes').value.trim();
            if (!notes) {
              U.showToast('Resolution notes are required.', 'error');
              return;
            }
            const nowIso = new Date().toISOString();
            const prevStatus = q.status;
            const inv = state.inventory.find((i) => i.id === q.inventoryId);

            q.resolutionNotes = notes;
            q.resolvedAt = nowIso;

            if (dec === 'Release') {
              q.status = 'Released';
              if (inv) {
                inv.status = (inv.daysRemaining !== null && inv.daysRemaining < 0) ? 'Expired' : 'Active';
                inv.history = inv.history || [];
                inv.history.unshift({ timestamp: nowIso, action: 'Released from Quarantine', details: `${q.id}: ${notes}` });
              }
              PRISM.Storage.saveState(state);
              PRISM.ExpiryEngine.refreshAll();
              PRISM.Storage.appendAuditLog({
                action: 'Quarantine Released to Active',
                module: 'Quarantine',
                previousValue: prevStatus,
                newValue: `Released (${q.id})`,
                relatedId: q.id
              });
              U.showToast(`Quarantine case ${q.id} released.`, 'success');
            } else {
              q.status = 'Sent for Disposal';
              const hosp = state.organizations.find((o) => o.id === q.orgId);
              const agency = state.organizations.find((o) => o.type === 'Disposal Agency' && o.status === 'Approved')
                || state.organizations.find((o) => o.type === 'Disposal Agency');

              const dispId = U.generateId('DSP');
              state.disposalRequests.unshift({
                id: dispId,
                inventoryId: q.inventoryId,
                sourceType: 'Quarantine',
                sourceId: q.id,
                hospitalOrgId: q.orgId,
                hospitalName: hosp ? hosp.name : user.orgName,
                agencyOrgId: agency ? agency.id : null,
                agencyName: agency ? agency.name : 'EcoShield BioDisposal',
                productName: q.productName,
                batchNumber: q.batchNumber,
                quantity: q.quantity,
                unitPrice: inv ? inv.unitPrice : 0,
                disposalReason: `Quarantine rejection (${q.id}): ${notes}`,
                wasteCategory: 'Cold-Chain Compromised Biologics',
                requestDate: U.toISODate(),
                priority: 'High',
                status: 'Disposal Pending',
                pickupOrderId: null,
                collectedAt: null,
                verifiedAt: null,
                processingMethod: '',
                certificateId: null,
                timeline: [{
                  status: 'Disposal Pending',
                  at: nowIso,
                  by: user.fullName,
                  note: `Routed from quarantine ${q.id}. ${notes}`
                }]
              });
              if (inv) {
                inv.status = 'Disposed';
                inv.quantity = Math.max(0, Number(inv.quantity) - Number(q.quantity));
              }
              PRISM.Storage.saveState(state);
              PRISM.ExpiryEngine.refreshAll();
              PRISM.Storage.appendAuditLog({
                action: 'Quarantine Routed to Disposal',
                module: 'Quarantine',
                previousValue: prevStatus,
                newValue: `Sent for Disposal (${dispId})`,
                relatedId: q.id
              });
              PRISM.Storage.pushNotification({
                title: `Disposal Created from Quarantine: ${dispId}`,
                message: `${q.productName} (${q.batchNumber}) routed to disposal.`,
                category: 'Disposal',
                targetRole: 'Collection Operator',
                relatedId: dispId
              });
              U.showToast(`Quarantine routed to disposal (${dispId}).`, 'warning');
            }

            close();
            onDone();
          }
        }
      ]
    });
  }

  PRISM.QuarantinePage = { initQuarantinePage };
})(window);
