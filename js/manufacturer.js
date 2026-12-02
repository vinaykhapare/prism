/* ==========================================================================
   PRISM — Manufacturer Portal (Return Manager & Quality Inspector)
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function initManufacturerPortal() {
    const auth = PRISM.App.initShell({ moduleKey: 'manufacturer', pageTitle: 'Manufacturer Return & QA Portal' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const canManageReturns = PRISM.Auth.canPerform('returns:review', user) || user.role === 'System Administrator';
    const canInspect = PRISM.Auth.canPerform('returns:inspect', user) || user.role === 'System Administrator';

    let activeTab = 'ALL';

    function render() {
      const state = PRISM.Storage.getState();
      const orgMap = {};
      state.organizations.forEach((o) => { orgMap[o.id] = o; });

      const allReqs = state.returnRequests.filter((r) => {
        if (user.orgType === 'Manufacturer') return r.manufacturerOrgId === user.orgId;
        return true;
      });

      const pendingReview = allReqs.filter((r) => ['Submitted', 'Under Review'].includes(r.status)).length;
      const inLogistics = allReqs.filter((r) => ['Approved', 'Pickup Scheduled', 'In Transit'].includes(r.status)).length;
      const pendingQA = allReqs.filter((r) => ['Received', 'Inspection Pending'].includes(r.status)).length;
      const recovered = allReqs.filter((r) => r.status === 'Redistributed').reduce((s, r) => s + (Number(r.recoveredValue) || 0), 0);

      document.getElementById('mfgKpiGrid').innerHTML = `
        <div class="kpi-card kpi-warning"><div class="kpi-label">Pending Review</div><div class="kpi-value">${pendingReview}</div><div class="kpi-sub">Return Manager actions</div></div>
        <div class="kpi-card kpi-info"><div class="kpi-label">Logistics / Transit</div><div class="kpi-value">${inLogistics}</div><div class="kpi-sub">Pickup &amp; shipment tracking</div></div>
        <div class="kpi-card kpi-teal"><div class="kpi-label">Awaiting QA Inspection</div><div class="kpi-value">${pendingQA}</div><div class="kpi-sub">Quality Inspector queue</div></div>
        <div class="kpi-card kpi-success"><div class="kpi-label">Redistributed Value</div><div class="kpi-value">${U.formatCurrency(recovered)}</div><div class="kpi-sub">Passed &amp; credited</div></div>
      `;

      const filtered = allReqs.filter((r) => {
        if (activeTab === 'REVIEW') return ['Submitted', 'Under Review'].includes(r.status);
        if (activeTab === 'LOGISTICS') return ['Approved', 'Pickup Scheduled', 'In Transit'].includes(r.status);
        if (activeTab === 'QA') return ['Received', 'Inspection Pending', 'Inspection Passed', 'Inspection Failed'].includes(r.status);
        if (activeTab === 'CLOSED') return ['Redistributed', 'Sent for Disposal', 'Rejected'].includes(r.status);
        return true;
      });

      const tbody = document.getElementById('mfgTableBody');
      tbody.innerHTML = filtered.length === 0
        ? '<tr><td colspan="7" class="empty-state">No return requests in this queue.</td></tr>'
        : filtered.map((r) => {
          const hosp = orgMap[r.hospitalOrgId];
          const actions = [];
          actions.push(`<button type="button" class="btn btn-sm btn-outline" data-view="${U.escapeHtml(r.id)}">Details</button>`);

          if (canManageReturns) {
            if (r.status === 'Submitted') {
              actions.push(`<button type="button" class="btn btn-sm btn-outline" data-step="Under Review" data-id="${U.escapeHtml(r.id)}">Review</button>`);
            }
            if (r.status === 'Submitted' || r.status === 'Under Review') {
              actions.push(`<button type="button" class="btn btn-sm btn-success" data-approve="${U.escapeHtml(r.id)}">Approve</button>`);
              actions.push(`<button type="button" class="btn btn-sm btn-danger" data-reject="${U.escapeHtml(r.id)}">Reject</button>`);
            }
            if (r.status === 'Approved') {
              actions.push(`<button type="button" class="btn btn-sm btn-primary" data-pickup="${U.escapeHtml(r.id)}">Schedule Pickup</button>`);
            }
            if (r.status === 'Pickup Scheduled') {
              actions.push(`<button type="button" class="btn btn-sm btn-secondary" data-transit="${U.escapeHtml(r.id)}">Mark In Transit</button>`);
            }
            if (r.status === 'In Transit') {
              actions.push(`<button type="button" class="btn btn-sm btn-primary" data-receive="${U.escapeHtml(r.id)}">Confirm Receipt</button>`);
            }
          }

          if (canInspect) {
            if (r.status === 'Received' || r.status === 'Inspection Pending') {
              actions.push(`<button type="button" class="btn btn-sm btn-warning" data-inspect="${U.escapeHtml(r.id)}">Perform QA Inspection</button>`);
            }
            if (r.status === 'Inspection Passed') {
              actions.push(`<button type="button" class="btn btn-sm btn-success" data-redistribute="${U.escapeHtml(r.id)}">Approve Redistribution</button>`);
            }
          }

          return `
            <tr>
              <td class="mono"><strong>${U.escapeHtml(r.id)}</strong></td>
              <td>${U.escapeHtml(hosp ? hosp.name : 'Hospital')}<br><span class="text-muted" style="font-size:11.5px;">${U.escapeHtml(hosp ? hosp.city : '')}</span></td>
              <td><strong>${U.escapeHtml(r.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">Batch: ${U.escapeHtml(r.batchNumber)}</span></td>
              <td>${r.quantity} units<br><span class="text-muted" style="font-size:11.5px;">${U.formatCurrency(r.quantity * (r.unitPrice || 0))}</span></td>
              <td style="max-width:210px;font-size:12px;">${U.escapeHtml(r.reason)}</td>
              <td>${U.statusBadge(r.status)}</td>
              <td><div class="row-actions">${actions.join('')}</div></td>
            </tr>
          `;
        }).join('');

      tbody.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => PRISM.ReturnsPage.openReturnDetailsModal(b.getAttribute('data-view'))));
      tbody.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => simpleTransition(b.getAttribute('data-id'), b.getAttribute('data-step'), 'Marked Under Review by Return Manager.', user, render)));
      tbody.querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', () => simpleTransition(b.getAttribute('data-approve'), 'Approved', 'Return eligibility verified and approved.', user, render)));
      tbody.querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', () => openRejectModal(b.getAttribute('data-reject'), user, render)));
      tbody.querySelectorAll('[data-pickup]').forEach((b) => b.addEventListener('click', () => openPickupModal(b.getAttribute('data-pickup'), user, render)));
      tbody.querySelectorAll('[data-transit]').forEach((b) => b.addEventListener('click', () => markInTransit(b.getAttribute('data-transit'), user, render)));
      tbody.querySelectorAll('[data-receive]').forEach((b) => b.addEventListener('click', () => confirmReceipt(b.getAttribute('data-receive'), user, render)));
      tbody.querySelectorAll('[data-inspect]').forEach((b) => b.addEventListener('click', () => openInspectionModal(b.getAttribute('data-inspect'), user, render)));
      tbody.querySelectorAll('[data-redistribute]').forEach((b) => b.addEventListener('click', () => finalizeRedistribution(b.getAttribute('data-redistribute'), user, render)));
    }

    document.querySelectorAll('#mfgTabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#mfgTabs .tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    render();
  }

  function simpleTransition(retId, nextStatus, note, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const r = state.returnRequests.find((x) => x.id === retId);
    if (!r) return;
    const prev = r.status;
    r.status = nextStatus;
    r.timeline = r.timeline || [];
    r.timeline.push({ status: nextStatus, at: new Date().toISOString(), by: user.fullName, note });
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      action: `Return ${nextStatus}`,
      module: 'Manufacturer Returns',
      previousValue: prev,
      newValue: `${nextStatus} (${r.id})`,
      relatedId: r.id
    });
    if (nextStatus === 'Approved') {
      PRISM.Storage.pushNotification({
        title: `Return Approved: ${r.id}`,
        message: `${r.productName} (${r.quantity} units) approved by ${user.fullName}. Pickup scheduling next.`,
        category: 'Returns',
        targetRole: 'All',
        relatedId: r.id
      });
    }
    U.showToast(`${r.id} updated to ${nextStatus}.`, 'success');
    onDone();
  }

  function openRejectModal(retId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const r = state.returnRequests.find((x) => x.id === retId);
    if (!r) return;

    U.openModal({
      title: `Reject Return Request — ${r.id}`,
      size: 'sm',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Rejection Remarks <span class="req">*</span></label>
          <textarea id="rejRemarks" class="form-textarea" rows="3" placeholder="Explain why return eligibility failed..."></textarea>
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Reject Request',
          className: 'btn btn-danger',
          onClick: ({ body, close }) => {
            const remarks = body.querySelector('#rejRemarks').value.trim();
            if (!remarks) {
              U.showToast('Please provide rejection remarks.', 'error');
              return;
            }
            const prev = r.status;
            r.status = 'Rejected';
            r.remarks = remarks;
            r.timeline.push({ status: 'Rejected', at: new Date().toISOString(), by: user.fullName, note: remarks });
            const inv = state.inventory.find((i) => i.id === r.inventoryId);
            if (inv && inv.status === 'Return Requested') {
              inv.status = 'Active';
            }
            PRISM.Storage.saveState(state);
            PRISM.ExpiryEngine.refreshAll();
            PRISM.Storage.appendAuditLog({
              action: 'Return Rejected',
              module: 'Manufacturer Returns',
              previousValue: prev,
              newValue: `Rejected: ${remarks}`,
              relatedId: r.id
            });
            PRISM.Storage.pushNotification({
              title: `Return Rejected: ${r.id}`,
              message: `${r.productName} was rejected: ${remarks}`,
              category: 'Returns',
              targetRole: 'All',
              relatedId: r.id
            });
            U.showToast(`Return ${r.id} rejected.`, 'warning');
            close();
            onDone();
          }
        }
      ]
    });
  }

  function openPickupModal(retId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const r = state.returnRequests.find((x) => x.id === retId);
    if (!r) return;

    U.openModal({
      title: `Generate Return Pickup Order — ${r.id}`,
      size: 'sm',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Logistics Carrier <span class="req">*</span></label>
          <input type="text" id="pCarrier" class="form-control" value="MedLogix Cold-Chain Fleet" />
        </div>
        <div class="form-group">
          <label class="form-label">Driver / Courier Name <span class="req">*</span></label>
          <input type="text" id="pDriver" class="form-control" value="Mahesh Nair" />
        </div>
        <div class="form-group">
          <label class="form-label">Vehicle No <span class="req">*</span></label>
          <input type="text" id="pVehicle" class="form-control" value="MH-02-PR-4410" />
        </div>
        <div class="form-group">
          <label class="form-label">Scheduled Pickup Date <span class="req">*</span></label>
          <input type="date" id="pDate" class="form-control" value="${U.addDaysISO(1)}" />
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Schedule Pickup',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const carrier = body.querySelector('#pCarrier').value.trim();
            const driverName = body.querySelector('#pDriver').value.trim();
            const vehicleNo = body.querySelector('#pVehicle').value.trim();
            const scheduledDate = body.querySelector('#pDate').value;
            if (!carrier || !driverName || !vehicleNo || !scheduledDate) {
              U.showToast('All pickup fields are required.', 'error');
              return;
            }
            const pkpId = U.generateId('PKP');
            state.pickupOrders.unshift({
              id: pkpId,
              orderType: 'Return',
              relatedId: r.id,
              carrier,
              driverName,
              vehicleNo,
              scheduledDate,
              status: 'Pickup Scheduled',
              createdAt: U.toISODate()
            });
            r.status = 'Pickup Scheduled';
            r.timeline.push({ status: 'Pickup Scheduled', at: new Date().toISOString(), by: user.fullName, note: `Pickup ${pkpId} scheduled via ${carrier} (${scheduledDate}).` });
            PRISM.Storage.saveState(state);
            PRISM.Storage.appendAuditLog({
              action: 'Return Pickup Scheduled',
              module: 'Manufacturer Returns',
              previousValue: 'Approved',
              newValue: `Pickup Scheduled (${pkpId})`,
              relatedId: r.id
            });
            PRISM.Storage.pushNotification({
              title: `Pickup Scheduled for ${r.id}`,
              message: `Carrier ${carrier} scheduled for ${scheduledDate}.`,
              category: 'Returns',
              targetRole: 'All',
              relatedId: r.id
            });
            U.showToast(`Pickup order ${pkpId} created.`, 'success');
            close();
            onDone();
          }
        }
      ]
    });
  }

  function markInTransit(retId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const r = state.returnRequests.find((x) => x.id === retId);
    if (!r) return;
    const pkp = state.pickupOrders.find((p) => p.relatedId === r.id);
    if (pkp) pkp.status = 'In Transit';
    const hosp = state.organizations.find((o) => o.id === r.hospitalOrgId);
    const mfg = state.organizations.find((o) => o.id === r.manufacturerOrgId);

    const shpId = U.generateId('SHP');
    state.shipments.unshift({
      id: shpId,
      pickupOrderId: pkp ? pkp.id : null,
      relatedId: r.id,
      origin: hosp ? hosp.name : 'Hospital',
      destination: mfg ? mfg.name : 'Manufacturer Hub',
      status: 'In Transit',
      updatedAt: new Date().toISOString()
    });
    r.status = 'In Transit';
    r.timeline.push({ status: 'In Transit', at: new Date().toISOString(), by: user.fullName, note: `Shipment ${shpId} dispatched.` });
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      action: 'Return Shipment In Transit',
      module: 'Manufacturer Returns',
      previousValue: 'Pickup Scheduled',
      newValue: `In Transit (${shpId})`,
      relatedId: r.id
    });
    U.showToast(`Shipment ${shpId} marked In Transit.`, 'success');
    onDone();
  }

  function confirmReceipt(retId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const r = state.returnRequests.find((x) => x.id === retId);
    if (!r) return;
    const shp = state.shipments.find((s) => s.relatedId === r.id);
    if (shp) { shp.status = 'Delivered'; shp.updatedAt = new Date().toISOString(); }
    const pkp = state.pickupOrders.find((p) => p.relatedId === r.id);
    if (pkp) pkp.status = 'Completed';

    r.status = 'Inspection Pending';
    r.timeline.push({ status: 'Received', at: new Date().toISOString(), by: user.fullName, note: 'Physical consignment received at manufacturer hub.' });
    r.timeline.push({ status: 'Inspection Pending', at: new Date().toISOString(), by: user.fullName, note: 'Queued for Quality Inspector verification.' });
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      action: 'Return Consignment Received',
      module: 'Manufacturer Returns',
      previousValue: 'In Transit',
      newValue: 'Inspection Pending',
      relatedId: r.id
    });
    PRISM.Storage.pushNotification({
      title: `QA Inspection Pending: ${r.id}`,
      message: `${r.productName} (${r.batchNumber}) received and ready for quality inspection.`,
      category: 'Returns',
      targetRole: 'Quality Inspector',
      relatedId: r.id
    });
    U.showToast(`${r.id} received and queued for QA inspection.`, 'success');
    onDone();
  }

  function openInspectionModal(retId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const r = state.returnRequests.find((x) => x.id === retId);
    if (!r) return;

    U.openModal({
      title: `Quality Inspection — ${r.id} (${r.batchNumber})`,
      size: 'md',
      bodyHtml: `
        <p><strong>${U.escapeHtml(r.productName)}</strong> · Expected Batch: <span class="mono">${U.escapeHtml(r.batchNumber)}</span> · Expected Qty: <strong>${r.quantity}</strong></p>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Verified Batch Number <span class="req">*</span></label>
            <input type="text" id="qaBatch" class="form-control" value="${U.escapeHtml(r.batchNumber)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Verified Quantity Received <span class="req">*</span></label>
            <input type="number" id="qaQty" class="form-control" min="0" value="${r.quantity}" />
          </div>
        </div>
        <div class="form-group">
          <label class="checkbox-inline"><input type="checkbox" id="qaSeal" checked /> Primary &amp; secondary packaging seals intact</label>
          <label class="checkbox-inline"><input type="checkbox" id="qaTemp" checked /> Cold-chain / storage conditions compliant</label>
        </div>
        <div class="form-group">
          <label class="form-label">Inspection Outcome <span class="req">*</span></label>
          <select id="qaResult" class="form-select">
            <option value="Passed">Pass — Approve for Redistribution</option>
            <option value="Failed">Fail — Route Stock to Safe Disposal</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Inspector Remarks <span class="req">*</span></label>
          <textarea id="qaRemarks" class="form-textarea" rows="2" placeholder="Record GMP inspection observations..."></textarea>
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Submit QA Verdict',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const batchVal = body.querySelector('#qaBatch').value.trim();
            const qtyVal = Number(body.querySelector('#qaQty').value);
            const sealOk = body.querySelector('#qaSeal').checked;
            const tempOk = body.querySelector('#qaTemp').checked;
            const result = body.querySelector('#qaResult').value;
            const remarks = body.querySelector('#qaRemarks').value.trim();

            if (!batchVal || !Number.isFinite(qtyVal) || !remarks) {
              U.showToast('Please verify batch, quantity, and enter inspector remarks.', 'error');
              return;
            }

            const inspId = U.generateId('INS');
            const nowIso = new Date().toISOString();
            state.inspectionRecords.unshift({
              id: inspId,
              returnRequestId: r.id,
              inspectorName: user.fullName,
              batchVerified: batchVal === r.batchNumber,
              quantityReceived: qtyVal,
              packagingIntact: sealOk,
              temperatureCompliant: tempOk,
              result,
              remarks,
              inspectedAt: nowIso
            });

            if (result === 'Passed') {
              r.status = 'Inspection Passed';
              r.timeline.push({ status: 'Inspection Passed', at: nowIso, by: user.fullName, note: `${inspId}: ${remarks}` });
              PRISM.Storage.saveState(state);
              PRISM.Storage.appendAuditLog({
                action: 'Quality Inspection Passed',
                module: 'Manufacturer Returns',
                previousValue: 'Inspection Pending',
                newValue: `Inspection Passed (${inspId})`,
                relatedId: r.id
              });
              U.showToast(`QA Passed (${inspId}). Ready to finalize redistribution.`, 'success');
            } else {
              r.status = 'Sent for Disposal';
              r.timeline.push({ status: 'Inspection Failed', at: nowIso, by: user.fullName, note: `${inspId}: ${remarks}` });
              r.timeline.push({ status: 'Sent for Disposal', at: nowIso, by: user.fullName, note: 'Disposal ticket generated automatically.' });

              const hosp = state.organizations.find((o) => o.id === r.hospitalOrgId);
              const agency = state.organizations.find((o) => o.type === 'Disposal Agency' && o.status === 'Approved')
                || state.organizations.find((o) => o.type === 'Disposal Agency');

              const dispId = U.generateId('DSP');
              state.disposalRequests.unshift({
                id: dispId,
                inventoryId: r.inventoryId,
                sourceType: 'Failed Inspection',
                sourceId: r.id,
                hospitalOrgId: r.hospitalOrgId,
                hospitalName: hosp ? hosp.name : 'Hospital',
                agencyOrgId: agency ? agency.id : null,
                agencyName: agency ? agency.name : 'EcoShield BioDisposal',
                productName: r.productName,
                batchNumber: r.batchNumber,
                quantity: qtyVal || r.quantity,
                unitPrice: r.unitPrice,
                disposalReason: `Failed manufacturer QA inspection (${inspId}): ${remarks}`,
                wasteCategory: 'Discarded Pharmaceutical Vials',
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
                  note: `Routed from failed QA inspection ${inspId}.`
                }]
              });

              const inv = state.inventory.find((i) => i.id === r.inventoryId);
              if (inv) {
                inv.status = 'Disposed';
                inv.quantity = Math.max(0, inv.quantity - r.quantity);
              }

              PRISM.Storage.saveState(state);
              PRISM.ExpiryEngine.refreshAll();
              PRISM.Storage.appendAuditLog({
                action: 'Quality Inspection Failed -> Disposal Created',
                module: 'Manufacturer Returns',
                previousValue: 'Inspection Pending',
                newValue: `Sent for Disposal (${dispId})`,
                relatedId: r.id
              });
              PRISM.Storage.pushNotification({
                title: `Failed Quality Inspection: ${r.id}`,
                message: `${r.productName} failed QA and was routed to Disposal (${dispId}).`,
                category: 'Disposal',
                targetRole: 'All',
                relatedId: dispId
              });
              U.showToast(`QA Failed. Disposal ticket ${dispId} generated.`, 'warning');
            }

            close();
            onDone();
          }
        }
      ]
    });
  }

  function finalizeRedistribution(retId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const r = state.returnRequests.find((x) => x.id === retId);
    if (!r) return;

    const recovered = (Number(r.quantity) || 0) * (Number(r.unitPrice) || 0);
    r.status = 'Redistributed';
    r.recoveredValue = recovered;
    r.timeline.push({
      status: 'Redistributed',
      at: new Date().toISOString(),
      by: user.fullName,
      note: `Approved for redistribution. Recovered value: ${U.formatCurrency(recovered)}.`
    });

    const inv = state.inventory.find((i) => i.id === r.inventoryId);
    if (inv) {
      inv.quantity = Math.max(0, Number(inv.quantity) - Number(r.quantity));
      inv.status = inv.quantity === 0 ? 'Returned & Redistributed' : 'Active';
      inv.history = inv.history || [];
      inv.history.unshift({
        timestamp: new Date().toISOString(),
        action: 'Redistributed via Return',
        details: `${r.quantity} units returned & redistributed under ${r.id}. Recovered ${U.formatCurrency(recovered)}.`
      });
    }

    PRISM.Storage.saveState(state);
    PRISM.ExpiryEngine.refreshAll();
    PRISM.Storage.appendAuditLog({
      action: 'Return Approved for Redistribution',
      module: 'Manufacturer Returns',
      previousValue: 'Inspection Passed',
      newValue: `Redistributed (${U.formatCurrency(recovered)})`,
      relatedId: r.id
    });
    PRISM.Storage.pushNotification({
      title: `Return Redistributed: ${r.id}`,
      message: `${r.productName} approved for redistribution. Recovered ${U.formatCurrency(recovered)}.`,
      category: 'Returns',
      targetRole: 'All',
      relatedId: r.id
    });
    U.showToast(`Redistribution finalized (${U.formatCurrency(recovered)} recovered).`, 'success');
    onDone();
  }

  PRISM.ManufacturerPortal = { initManufacturerPortal };
})(window);
