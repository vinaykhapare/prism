/* ==========================================================================
   PRISM — Damage Management Module (Store Staff & Compliance Officer)
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function initDamagePage() {
    const auth = PRISM.App.initShell({ moduleKey: 'damage', pageTitle: 'Damage Management' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const canCreate = PRISM.Auth.canPerform('damage:create', user) || user.role === 'Inventory Manager' || user.role === 'System Administrator';
    const canReview = PRISM.Auth.canPerform('damage:review', user) || user.role === 'System Administrator';

    const reportBtn = document.getElementById('reportDamageBtn');
    if (reportBtn) {
      reportBtn.classList.toggle('hidden', !canCreate);
      reportBtn.addEventListener('click', () => openReportDamageModal(user, render));
    }

    document.getElementById('dmgFilterStatus')?.addEventListener('change', render);

    function render() {
      const state = PRISM.Storage.getState();
      const fStatus = document.getElementById('dmgFilterStatus')?.value || '';

      const list = state.damageReports.filter((d) => {
        if (user.orgType === 'Hospital' && d.orgId !== user.orgId) return false;
        if (fStatus && d.status !== fStatus) return false;
        return true;
      });

      const tbody = document.getElementById('damageTableBody');
      tbody.innerHTML = list.length === 0
        ? '<tr><td colspan="8" class="empty-state"><div class="empty-state-title">No damage reports found</div><p>Store staff can submit damage reports with photo/PDF evidence.</p></td></tr>'
        : list.map((d) => {
          const evCount = (d.evidence || []).length;
          return `
            <tr>
              <td class="mono"><strong>${U.escapeHtml(d.id)}</strong></td>
              <td><strong>${U.escapeHtml(d.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(d.batchNumber)}</span></td>
              <td>${d.quantity} units</td>
              <td>${U.escapeHtml(d.damageType)}</td>
              <td>${U.escapeHtml(d.reportedBy)}<br><span class="text-muted" style="font-size:11.5px;">${U.formatDateTime(d.reportedAt)}</span></td>
              <td>${evCount > 0 ? `<button type="button" class="btn btn-sm btn-outline" data-ev="${U.escapeHtml(d.id)}">${U.icon('paperclip', 'icon-sm')} View (${evCount})</button>` : '<span class="text-muted">None</span>'}</td>
              <td>${U.statusBadge(d.status)}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-sm btn-outline" data-view="${U.escapeHtml(d.id)}">Details</button>
                  ${canReview && ['Submitted', 'Under Review'].includes(d.status)
                    ? `<button type="button" class="btn btn-sm btn-primary" data-review="${U.escapeHtml(d.id)}">Review</button>` : ''}
                </div>
              </td>
            </tr>
          `;
        }).join('');

      tbody.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => openDamageDetailsModal(b.getAttribute('data-view'))));
      tbody.querySelectorAll('[data-ev]').forEach((b) => b.addEventListener('click', () => previewFirstEvidence(b.getAttribute('data-ev'))));
      tbody.querySelectorAll('[data-review]').forEach((b) => b.addEventListener('click', () => openReviewDamageModal(b.getAttribute('data-review'), user, render)));
    }

    render();
  }

  function previewFirstEvidence(dmgId) {
    const state = PRISM.Storage.getState();
    const d = state.damageReports.find((x) => x.id === dmgId);
    if (d && d.evidence && d.evidence[0]) {
      PRISM.FileStore.previewFileModal(d.evidence[0]);
    }
  }

  function openReportDamageModal(user, onSaved) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();

    const availableInv = state.inventory.filter((i) => {
      if (user.orgType === 'Hospital' && i.orgId !== user.orgId) return false;
      return Number(i.quantity) > 0 && !['Consumed', 'Disposed'].includes(i.status);
    });

    if (availableInv.length === 0) {
      U.showToast('No inventory batches available to report damage against.', 'warning');
      return;
    }

    const invOpts = availableInv.map((i) => `
      <option value="${U.escapeHtml(i.id)}">${U.escapeHtml(i.productName)} · Batch ${U.escapeHtml(i.batchNumber)} (Qty: ${i.quantity})</option>
    `).join('');
    const dmgTypeOpts = state.masterData.damageTypes.map((t) => `<option value="${U.escapeHtml(t)}">${U.escapeHtml(t)}</option>`).join('');

    U.openModal({
      title: 'Report Damaged Medicine Stock',
      size: 'md',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Select Product &amp; Batch <span class="req">*</span></label>
          <select id="dInvId" class="form-select">${invOpts}</select>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Damaged Quantity <span class="req">*</span></label>
            <input type="number" id="dQty" class="form-control" min="1" max="${availableInv[0].quantity}" value="1" />
          </div>
          <div class="form-group">
            <label class="form-label">Damage Type <span class="req">*</span></label>
            <select id="dType" class="form-select">${dmgTypeOpts}</select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Remarks / Incident Description <span class="req">*</span></label>
          <textarea id="dRemarks" class="form-textarea" rows="2" placeholder="Describe how damage occurred..."></textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Supporting Evidence (JPG, PNG, PDF — optional)</label>
          <input type="file" id="dFile" class="form-control" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" />
          <span class="form-hint">Uploaded files are persisted in browser IndexedDB (max 5 MB).</span>
        </div>
      `,
      onRender: ({ body }) => {
        const sel = body.querySelector('#dInvId');
        sel.addEventListener('change', () => {
          const item = state.inventory.find((i) => i.id === sel.value);
          if (item) body.querySelector('#dQty').max = item.quantity;
        });
      },
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Submit Damage Report',
          className: 'btn btn-danger',
          onClick: async ({ body, close }) => {
            const invId = body.querySelector('#dInvId').value;
            const qty = Number(body.querySelector('#dQty').value);
            const damageType = body.querySelector('#dType').value;
            const remarks = body.querySelector('#dRemarks').value.trim();
            const fileInput = body.querySelector('#dFile');
            const item = state.inventory.find((i) => i.id === invId);

            if (!item || !qty || qty <= 0 || qty > item.quantity || !remarks) {
              U.showToast('Provide a valid damaged quantity (within stock) and remarks.', 'error');
              return;
            }

            const evidence = [];
            if (fileInput.files && fileInput.files[0]) {
              try {
                const doc = await PRISM.FileStore.saveFile(fileInput.files[0], invId);
                evidence.push(doc);
              } catch (err) {
                U.showToast('Evidence upload failed: ' + err.message, 'error');
                return;
              }
            }

            const dmgId = U.generateId('DMG');
            const nowIso = new Date().toISOString();
            const report = {
              id: dmgId,
              inventoryId: item.id,
              orgId: item.orgId,
              productName: item.productName,
              batchNumber: item.batchNumber,
              quantity: qty,
              unitPrice: item.unitPrice,
              damageType,
              remarks,
              reportedBy: user.fullName,
              reportedAt: nowIso,
              evidence,
              status: 'Submitted',
              reviewedBy: null,
              reviewRemarks: '',
              disposalRequestId: null
            };

            state.damageReports.unshift(report);
            item.history = item.history || [];
            item.history.unshift({
              timestamp: nowIso,
              action: 'Damage Reported',
              details: `${dmgId}: ${qty} units reported (${damageType}) by ${user.fullName}.`
            });

            PRISM.Storage.saveState(state);
            PRISM.Storage.appendAuditLog({
              action: 'Damage Report Created',
              module: 'Damage',
              previousValue: `Active (${item.batchNumber})`,
              newValue: `${dmgId} Submitted (${qty} units, ${damageType})`,
              relatedId: dmgId
            });
            PRISM.Storage.pushNotification({
              title: `New Damage Report: ${dmgId}`,
              message: `${qty} units of ${item.productName} (${item.batchNumber}) reported for ${damageType}.`,
              category: 'Damage',
              targetRole: 'Compliance Officer',
              relatedId: dmgId
            });

            U.showToast(`Damage report ${dmgId} submitted for compliance review.`, 'success');
            close();
            onSaved();
          }
        }
      ]
    });
  }

  function openDamageDetailsModal(dmgId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.damageReports.find((x) => x.id === dmgId);
    if (!d) return;

    const evHtml = (d.evidence || []).length === 0
      ? '<span class="text-muted">No supporting evidence uploaded.</span>'
      : d.evidence.map((ev) => `<button type="button" class="btn btn-sm btn-outline" data-evid="${U.escapeHtml(ev.id)}">${U.icon('paperclip', 'icon-sm')} ${U.escapeHtml(ev.name)}</button>`).join(' ');

    U.openModal({
      title: `Damage Report — ${d.id}`,
      size: 'md',
      bodyHtml: `
        <div class="grid-2 mb-3">
          <div><div class="text-muted" style="font-size:11.5px;">Product</div><strong>${U.escapeHtml(d.productName)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Batch Number</div><strong class="mono">${U.escapeHtml(d.batchNumber)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Damaged Quantity</div><strong>${d.quantity} units</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Damage Type</div><strong>${U.escapeHtml(d.damageType)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Reported By</div><strong>${U.escapeHtml(d.reportedBy)}</strong> (${U.formatDateTime(d.reportedAt)})</div>
          <div><div class="text-muted" style="font-size:11.5px;">Status</div>${U.statusBadge(d.status)}</div>
        </div>
        <div class="mb-2"><strong>Remarks:</strong> <span class="text-muted">${U.escapeHtml(d.remarks)}</span></div>
        <div class="mb-2"><strong>Evidence:</strong> ${evHtml}</div>
        ${d.reviewedBy ? `<div class="alert alert-info mt-2"><span>Reviewed by <strong>${U.escapeHtml(d.reviewedBy)}</strong>: ${U.escapeHtml(d.reviewRemarks)} ${d.disposalRequestId ? '· Disposal Ticket: ' + U.escapeHtml(d.disposalRequestId) : ''}</span></div>` : ''}
      `,
      onRender: ({ body }) => {
        body.querySelectorAll('[data-evid]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const doc = (d.evidence || []).find((e) => e.id === btn.getAttribute('data-evid'));
            if (doc) PRISM.FileStore.previewFileModal(doc);
          });
        });
      },
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
    });
  }

  function openReviewDamageModal(dmgId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.damageReports.find((x) => x.id === dmgId);
    if (!d) return;

    const agencies = state.organizations.filter((o) => o.type === 'Disposal Agency');
    const agencyOpts = agencies.map((a) => `<option value="${U.escapeHtml(a.id)}">${U.escapeHtml(a.name)}</option>`).join('');
    const wasteOpts = state.masterData.wasteCategories.map((w) => `<option value="${U.escapeHtml(w)}">${U.escapeHtml(w)}</option>`).join('');

    U.openModal({
      title: `Compliance Officer Review — ${d.id}`,
      size: 'md',
      bodyHtml: `
        <p><strong>${U.escapeHtml(d.productName)}</strong> (Batch <span class="mono">${U.escapeHtml(d.batchNumber)}</span>) · Qty: <strong>${d.quantity}</strong></p>
        <p class="text-muted">${U.escapeHtml(d.damageType)}: ${U.escapeHtml(d.remarks)}</p>
        <div class="form-group">
          <label class="form-label">Decision <span class="req">*</span></label>
          <select id="rDecision" class="form-select">
            <option value="Approve">Approve Damage &amp; Generate Disposal Ticket</option>
            <option value="Reject">Reject Report</option>
          </select>
        </div>
        <div id="rDisposalWrap">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Assign Disposal Agency</label>
              <select id="rAgency" class="form-select">${agencyOpts}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Waste Category</label>
              <select id="rWasteCat" class="form-select">${wasteOpts}</select>
            </div>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Compliance Review Remarks <span class="req">*</span></label>
          <textarea id="rRemarks" class="form-textarea" rows="2" placeholder="Enter verification remarks..."></textarea>
        </div>
      `,
      onRender: ({ body }) => {
        const dec = body.querySelector('#rDecision');
        const wrap = body.querySelector('#rDisposalWrap');
        dec.addEventListener('change', () => {
          wrap.classList.toggle('hidden', dec.value !== 'Approve');
        });
      },
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Submit Decision',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const dec = body.querySelector('#rDecision').value;
            const remarks = body.querySelector('#rRemarks').value.trim();
            if (!remarks) {
              U.showToast('Review remarks are required.', 'error');
              return;
            }

            const nowIso = new Date().toISOString();
            d.reviewedBy = user.fullName;
            d.reviewRemarks = remarks;

            if (dec === 'Approve') {
              const agencyId = body.querySelector('#rAgency').value;
              const wasteCat = body.querySelector('#rWasteCat').value;
              const agency = state.organizations.find((o) => o.id === agencyId);
              const hosp = state.organizations.find((o) => o.id === d.orgId);

              const dispId = U.generateId('DSP');
              d.status = 'Disposal Pending';
              d.disposalRequestId = dispId;

              // Exclude damaged inventory from marketplace & redistribution
              const inv = state.inventory.find((i) => i.id === d.inventoryId);
              if (inv) {
                inv.quantity = Math.max(0, Number(inv.quantity) - Number(d.quantity));
                inv.status = 'Damaged';
                inv.history = inv.history || [];
                inv.history.unshift({
                  timestamp: nowIso,
                  action: 'Damage Approved -> Disposal',
                  details: `${d.quantity} units approved damaged (${d.id}). Excluded from marketplace/returns; ticket ${dispId} created.`
                });
              }

              // Deactivate marketplace listings referencing this damaged batch if stock dropped or damaged
              state.marketplaceListings.forEach((l) => {
                if (l.inventoryId === d.inventoryId && l.status === 'Active') {
                  if (!inv || inv.quantity <= 0 || inv.status === 'Damaged') {
                    l.status = 'Removed';
                    l.notes = (l.notes ? l.notes + ' ' : '') + '[Excluded due to approved damage report]';
                  }
                }
              });

              state.disposalRequests.unshift({
                id: dispId,
                inventoryId: d.inventoryId,
                sourceType: 'Damaged',
                sourceId: d.id,
                hospitalOrgId: d.orgId,
                hospitalName: hosp ? hosp.name : user.orgName,
                agencyOrgId: agency ? agency.id : null,
                agencyName: agency ? agency.name : 'EcoShield BioDisposal',
                productName: d.productName,
                batchNumber: d.batchNumber,
                quantity: d.quantity,
                unitPrice: d.unitPrice,
                disposalReason: `Approved Damage Report (${d.id}): ${d.damageType}`,
                wasteCategory: wasteCat,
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
                  note: `Generated from approved damage report ${d.id}. ${remarks}`
                }]
              });

              PRISM.Storage.saveState(state);
              PRISM.ExpiryEngine.refreshAll();
              PRISM.Storage.appendAuditLog({
                action: 'Damage Approved & Disposal Ticket Generated',
                module: 'Damage',
                previousValue: 'Submitted',
                newValue: `Disposal Pending (${dispId})`,
                relatedId: d.id
              });
              PRISM.Storage.pushNotification({
                title: `Disposal Ticket Generated: ${dispId}`,
                message: `Approved damage report ${d.id} routed ${d.quantity} units of ${d.productName} to ${agency ? agency.name : 'Disposal Agency'}.`,
                category: 'Disposal',
                targetRole: 'Collection Operator',
                relatedId: dispId
              });
              U.showToast(`Damage approved and disposal ticket ${dispId} generated.`, 'success');
            } else {
              d.status = 'Rejected';
              PRISM.Storage.saveState(state);
              PRISM.Storage.appendAuditLog({
                action: 'Damage Report Rejected',
                module: 'Damage',
                previousValue: 'Submitted',
                newValue: `Rejected: ${remarks}`,
                relatedId: d.id
              });
              PRISM.Storage.pushNotification({
                title: `Damage Report Rejected: ${d.id}`,
                message: `${d.productName} damage report rejected by ${user.fullName}: ${remarks}`,
                category: 'Damage',
                targetRole: 'Store Staff',
                relatedId: d.id
              });
              U.showToast(`Damage report ${d.id} rejected.`, 'warning');
            }

            close();
            onDone();
          }
        }
      ]
    });
  }

  PRISM.DamagePage = { initDamagePage };
})(window);
