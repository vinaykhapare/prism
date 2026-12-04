/* ==========================================================================
   PRISM — Hospital Manufacturer Return Request Module
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function initReturnsPage() {
    const auth = PRISM.App.initShell({ moduleKey: 'returns', pageTitle: 'Manufacturer Returns' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const canCreate = PRISM.Auth.canPerform('returns:create', user) || user.role === 'Inventory Manager' || user.role === 'System Administrator';

    const createBtn = document.getElementById('createReturnBtn');
    if (createBtn) {
      createBtn.classList.toggle('hidden', !canCreate);
      createBtn.addEventListener('click', () => openCreateReturnModal(user, render));
    }

    document.getElementById('retFilterStatus')?.addEventListener('change', render);
    document.getElementById('retSearch')?.addEventListener('input', render);

    function render() {
      const state = PRISM.Storage.getState();
      const orgMap = {};
      state.organizations.forEach((o) => { orgMap[o.id] = o; });

      // Returnable Queue Summary
      const returnableInv = state.inventory.filter((i) => {
        if (user.orgType === 'Hospital' && i.orgId !== user.orgId) return false;
        if (i.returnEligible !== 'Yes') return false;
        if (Number(i.quantity) <= 0) return false;
        if (['Damaged', 'Quarantined', 'Consumed', 'Disposed', 'Returned & Redistributed'].includes(i.status)) return false;
        if (i.status === 'Expired' && !(state.settings && state.settings.allowExpiredReturnsPolicy)) return false;
        return true;
      });

      const queueBadge = document.getElementById('returnableQueueCount');
      if (queueBadge) queueBadge.textContent = String(returnableInv.length);

      const fStatus = document.getElementById('retFilterStatus')?.value || '';
      const search = (document.getElementById('retSearch')?.value || '').trim().toLowerCase();

      const requests = state.returnRequests.filter((r) => {
        if (user.orgType === 'Hospital' && r.hospitalOrgId !== user.orgId) return false;
        if (user.orgType === 'Manufacturer' && r.manufacturerOrgId !== user.orgId) return false;
        if (fStatus && r.status !== fStatus) return false;
        if (search) {
          const hay = `${r.id} ${r.productName} ${r.batchNumber} ${r.reason}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const tbody = document.getElementById('returnsTableBody');
      tbody.innerHTML = requests.length === 0
        ? '<tr><td colspan="8" class="empty-state"><div class="empty-state-title">No return requests found</div><p>Eligible returnable inventory can be submitted for manufacturer pickup.</p></td></tr>'
        : requests.map((r) => {
          const hosp = orgMap[r.hospitalOrgId];
          const mfg = orgMap[r.manufacturerOrgId];
          const docCount = (r.supportingDocs || []).length;
          return `
            <tr>
              <td class="mono"><strong>${U.escapeHtml(r.id)}</strong></td>
              <td><strong>${U.escapeHtml(r.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(r.batchNumber)}</span></td>
              <td>${U.escapeHtml(mfg ? mfg.name : 'Manufacturer')}</td>
              <td>${U.escapeHtml(hosp ? hosp.name : 'Hospital')}</td>
              <td>${r.quantity} units<br><span class="text-muted" style="font-size:11.5px;">${U.formatCurrency(r.quantity * (r.unitPrice || 0))}</span></td>
              <td>${U.statusBadge(r.status)}</td>
              <td>${docCount > 0 ? `<span class="badge badge-info">${docCount} doc(s)</span>` : '<span class="text-muted">None</span>'}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-sm btn-outline" data-track="${U.escapeHtml(r.id)}">Track Lifecycle</button>
                </div>
              </td>
            </tr>
          `;
        }).join('');

      tbody.querySelectorAll('[data-track]').forEach((b) => b.addEventListener('click', () => openReturnDetailsModal(b.getAttribute('data-track'))));
    }

    render();

    const params = new URLSearchParams(global.location.search);
    const invParam = params.get('inv');
    if (invParam && canCreate) {
      openCreateReturnModal(user, render, invParam);
    }
  }

  function openCreateReturnModal(user, onSaved, preselectedInvId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const allowExpired = Boolean(state.settings && state.settings.allowExpiredReturnsPolicy);

    const eligible = state.inventory.filter((i) => {
      if (user.orgType === 'Hospital' && i.orgId !== user.orgId) return false;
      if (i.returnEligible !== 'Yes') return false;
      if (Number(i.quantity) <= 0) return false;
      if (['Damaged', 'Quarantined', 'Consumed', 'Disposed', 'Returned & Redistributed'].includes(i.status)) return false;
      if (i.status === 'Expired' && !allowExpired) return false;
      return true;
    });

    if (eligible.length === 0) {
      U.showToast('No eligible returnable inventory batches found.', 'warning');
      return;
    }

    const invOpts = eligible.map((i) => `
      <option value="${U.escapeHtml(i.id)}" ${preselectedInvId === i.id ? 'selected' : ''}>
        ${U.escapeHtml(i.productName)} · Batch ${U.escapeHtml(i.batchNumber)} (Qty: ${i.quantity}, ${U.escapeHtml(i.expiryBand)})
      </option>
    `).join('');

    U.openModal({
      title: 'Create Manufacturer Return Request',
      size: 'md',
      bodyHtml: `
        <form id="retCreateForm" novalidate>
          <div class="form-group">
            <label class="form-label">Select Returnable Product &amp; Batch <span class="req">*</span></label>
            <select id="rInvId" class="form-select">${invOpts}</select>
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Return Quantity <span class="req">*</span></label>
              <input type="number" id="rQty" class="form-control" min="1" value="${eligible[0].quantity}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Target Manufacturer</label>
              <input type="text" id="rMfgPreview" class="form-control" readonly value="${U.escapeHtml(eligible[0].manufacturer)}" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Return Reason <span class="req">*</span></label>
            <textarea id="rReason" class="form-textarea" rows="2" placeholder="e.g., Approaching expiry window; sealed unopened stock"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Supporting Document (JPG, PNG, PDF — optional)</label>
            <input type="file" id="rDocFile" class="form-control" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" />
            <span class="form-hint">Stored locally via IndexedDB for manufacturer verification.</span>
          </div>
        </form>
      `,
      onRender: ({ body }) => {
        const sel = body.querySelector('#rInvId');
        const syncSelected = () => {
          const item = state.inventory.find((i) => i.id === sel.value);
          if (item) {
            body.querySelector('#rQty').value = item.quantity;
            body.querySelector('#rQty').max = item.quantity;
            body.querySelector('#rMfgPreview').value = item.manufacturer;
          }
        };
        sel.addEventListener('change', syncSelected);
        syncSelected();
      },
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Submit Return Request',
          className: 'btn btn-primary',
          onClick: async ({ body, close }) => {
            const invId = body.querySelector('#rInvId').value;
            const qty = Number(body.querySelector('#rQty').value);
            const reason = body.querySelector('#rReason').value.trim();
            const fileInput = body.querySelector('#rDocFile');
            const item = state.inventory.find((i) => i.id === invId);

            if (!item || !qty || qty <= 0 || qty > item.quantity || !reason) {
              U.showToast('Please select a batch, valid quantity within stock, and return reason.', 'error');
              return;
            }

            const docs = [];
            if (fileInput.files && fileInput.files[0]) {
              try {
                const savedDoc = await PRISM.FileStore.saveFile(fileInput.files[0], invId);
                docs.push(savedDoc);
              } catch (err) {
                U.showToast('File upload error: ' + err.message, 'error');
                return;
              }
            }

            const mfgOrg = state.organizations.find(
              (o) => o.type === 'Manufacturer' && o.name.toLowerCase() === item.manufacturer.toLowerCase()
            ) || state.organizations.find((o) => o.type === 'Manufacturer');

            const retId = U.generateId('RET');
            const nowIso = new Date().toISOString();
            const reqRecord = {
              id: retId,
              inventoryId: item.id,
              hospitalOrgId: item.orgId,
              manufacturerOrgId: mfgOrg ? mfgOrg.id : 'ORG-MFG-01',
              productName: item.productName,
              batchNumber: item.batchNumber,
              quantity: qty,
              unitPrice: item.unitPrice,
              reason,
              status: 'Submitted',
              requestedBy: user.fullName,
              requestedAt: nowIso,
              supportingDocs: docs,
              remarks: '',
              recoveredValue: 0,
              timeline: [
                { status: 'Submitted', at: nowIso, by: user.fullName, note: reason }
              ]
            };

            item.status = 'Return Requested';
            item.history = item.history || [];
            item.history.unshift({
              timestamp: nowIso,
              action: 'Return Requested',
              details: `Return ${retId} submitted for ${qty} units to ${item.manufacturer}.`
            });

            state.returnRequests.unshift(reqRecord);
            PRISM.Storage.saveState(state);
            PRISM.ExpiryEngine.refreshAll();
            PRISM.Storage.appendAuditLog({
              action: 'Return Request Created',
              module: 'Returns',
              previousValue: `Active (${item.batchNumber})`,
              newValue: `${retId} Submitted (Qty: ${qty})`,
              relatedId: retId
            });
            PRISM.Storage.pushNotification({
              title: `New Return Request: ${retId}`,
              message: `${user.orgName} requested return of ${qty} units of ${item.productName} (${item.batchNumber}).`,
              category: 'Returns',
              targetRole: 'Return Manager',
              relatedId: retId
            });

            U.showToast(`Return request ${retId} submitted.`, 'success');
            close();
            if (typeof onSaved === 'function') onSaved();
          }
        }
      ]
    });
  }

  function openReturnDetailsModal(returnId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const r = state.returnRequests.find((x) => x.id === returnId);
    if (!r) return;

    const pickup = state.pickupOrders.find((p) => p.relatedId === r.id);
    const shipment = state.shipments.find((s) => s.relatedId === r.id);
    const insp = state.inspectionRecords.find((i) => i.returnRequestId === r.id);

    const docsHtml = (r.supportingDocs || []).length === 0
      ? '<span class="text-muted">No documents attached.</span>'
      : r.supportingDocs.map((d) => `<button type="button" class="btn btn-sm btn-outline" data-preview-doc="${U.escapeHtml(d.id)}">${U.icon('file', 'icon-sm')} ${U.escapeHtml(d.name)}</button>`).join(' ');

    const timelineHtml = (r.timeline || []).map((t) => `
      <div class="timeline-item">
        <div class="flex-between">
          <strong>${U.escapeHtml(t.status)}</strong>
          <span class="text-muted" style="font-size:11.5px;">${U.formatDateTime(t.at)}</span>
        </div>
        <div style="font-size:12.5px;">By ${U.escapeHtml(t.by)} — ${U.escapeHtml(t.note || '')}</div>
      </div>
    `).join('');

    U.openModal({
      title: `Return Lifecycle — ${r.id}`,
      size: 'lg',
      bodyHtml: `
        <div class="grid-3 mb-3">
          <div><div class="text-muted" style="font-size:11.5px;">Product</div><strong>${U.escapeHtml(r.productName)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Batch / Qty</div><strong class="mono">${U.escapeHtml(r.batchNumber)}</strong> (${r.quantity} units)</div>
          <div><div class="text-muted" style="font-size:11.5px;">Current Status</div>${U.statusBadge(r.status)}</div>
          <div><div class="text-muted" style="font-size:11.5px;">Recovered Value</div><strong>${U.formatCurrency(r.recoveredValue || 0)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Pickup Order</div><strong>${pickup ? U.escapeHtml(`${pickup.id} (${pickup.carrier})`) : 'Not scheduled'}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Shipment</div><strong>${shipment ? U.escapeHtml(`${shipment.id} — ${shipment.status}`) : 'Pending'}</strong></div>
        </div>
        ${insp ? `
          <div class="alert ${insp.result === 'Passed' ? 'alert-success' : 'alert-danger'} mb-3">
            <div><strong>Quality Inspection (${U.escapeHtml(insp.id)}):</strong> ${U.escapeHtml(insp.result)} by ${U.escapeHtml(insp.inspectorName)} · Verified Qty: ${insp.quantityReceived} · ${U.escapeHtml(insp.remarks)}</div>
          </div>
        ` : ''}
        <div class="mb-3"><strong>Supporting Documents:</strong> ${docsHtml}</div>
        <div class="mb-3"><strong>Reason / Remarks:</strong> <span class="text-muted">${U.escapeHtml(r.reason)} ${r.remarks ? ' | ' + U.escapeHtml(r.remarks) : ''}</span></div>
        <h4 style="margin-bottom:8px;">Workflow Timeline</h4>
        <div class="timeline-list">${timelineHtml}</div>
      `,
      onRender: ({ body }) => {
        body.querySelectorAll('[data-preview-doc]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const docId = btn.getAttribute('data-preview-doc');
            const doc = (r.supportingDocs || []).find((d) => d.id === docId);
            if (doc) PRISM.FileStore.previewFileModal(doc);
          });
        });
      },
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
    });
  }

  PRISM.ReturnsPage = {
    initReturnsPage,
    openReturnDetailsModal
  };
})(window);
