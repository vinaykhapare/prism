/* ==========================================================================
   PRISM — Disposal Agency Portal (Collection Operator & Facility Operator)
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function initDisposalAgencyPortal() {
    const auth = PRISM.App.initShell({ moduleKey: 'disposal-agency', pageTitle: 'Disposal Agency Portal' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const canCollect = PRISM.Auth.canPerform('disposal:collect', user) || user.role === 'System Administrator';
    const canFacility = PRISM.Auth.canPerform('disposal:process', user) || user.role === 'System Administrator';

    let activeTab = 'ALL';

    function render() {
      const state = PRISM.Storage.getState();
      const myReqs = state.disposalRequests.filter((d) => {
        if (user.orgType === 'Disposal Agency') return !d.agencyOrgId || d.agencyOrgId === user.orgId;
        return true;
      });

      const awaitingPickup = myReqs.filter((d) => ['Disposal Pending', 'Approved', 'Pickup Scheduled'].includes(d.status)).length;
      const inTransitOrCol = myReqs.filter((d) => ['Collected', 'In Transit'].includes(d.status)).length;
      const atFacility = myReqs.filter((d) => ['Verified at Facility', 'Processing', 'Completed'].includes(d.status)).length;
      const closedCount = myReqs.filter((d) => d.status === 'Closed').length;

      document.getElementById('agencyKpiGrid').innerHTML = `
        <div class="kpi-card kpi-warning"><div class="kpi-label">Pending Pickup / Schedule</div><div class="kpi-value">${awaitingPickup}</div><div class="kpi-sub">Collection Operator queue</div></div>
        <div class="kpi-card kpi-info"><div class="kpi-label">Collected / In Transit</div><div class="kpi-value">${inTransitOrCol}</div><div class="kpi-sub">En route to facility</div></div>
        <div class="kpi-card kpi-teal"><div class="kpi-label">Facility Processing</div><div class="kpi-value">${atFacility}</div><div class="kpi-sub">Verification &amp; treatment</div></div>
        <div class="kpi-card kpi-success"><div class="kpi-label">Closed &amp; Certified</div><div class="kpi-value">${closedCount}</div><div class="kpi-sub">Simulated certificates issued</div></div>
      `;

      const filtered = myReqs.filter((d) => {
        if (activeTab === 'PICKUP') return ['Disposal Pending', 'Approved', 'Pickup Scheduled'].includes(d.status);
        if (activeTab === 'TRANSIT') return ['Collected', 'In Transit'].includes(d.status);
        if (activeTab === 'FACILITY') return ['Verified at Facility', 'Processing', 'Completed'].includes(d.status);
        if (activeTab === 'CLOSED') return ['Closed', 'Rejected'].includes(d.status);
        return true;
      });

      const tbody = document.getElementById('agencyTableBody');
      tbody.innerHTML = filtered.length === 0
        ? '<tr><td colspan="7" class="empty-state">No disposal requests in this queue.</td></tr>'
        : filtered.map((d) => {
          const actions = [];
          actions.push(`<button type="button" class="btn btn-sm btn-outline" data-view="${U.escapeHtml(d.id)}">Timeline</button>`);

          if (canCollect) {
            if (d.status === 'Disposal Pending' || d.status === 'Approved') {
              actions.push(`<button type="button" class="btn btn-sm btn-primary" data-schedule="${U.escapeHtml(d.id)}">Accept &amp; Schedule</button>`);
              actions.push(`<button type="button" class="btn btn-sm btn-danger" data-reject="${U.escapeHtml(d.id)}">Reject</button>`);
            }
            if (d.status === 'Pickup Scheduled') {
              actions.push(`<button type="button" class="btn btn-sm btn-secondary" data-collect="${U.escapeHtml(d.id)}">Collect Waste</button>`);
            }
            if (d.status === 'Collected') {
              actions.push(`<button type="button" class="btn btn-sm btn-warning" data-transit="${U.escapeHtml(d.id)}">Mark In Transit</button>`);
            }
          }

          if (canFacility) {
            if (d.status === 'In Transit' || d.status === 'Collected') {
              actions.push(`<button type="button" class="btn btn-sm btn-primary" data-verify="${U.escapeHtml(d.id)}">Verify Receipt</button>`);
            }
            if (d.status === 'Verified at Facility') {
              actions.push(`<button type="button" class="btn btn-sm btn-secondary" data-process="${U.escapeHtml(d.id)}">Process Waste</button>`);
            }
            if (d.status === 'Processing') {
              actions.push(`<button type="button" class="btn btn-sm btn-success" data-cert="${U.escapeHtml(d.id)}">Generate Certificate &amp; Close</button>`);
            }
          }

          if (d.certificateId) {
            actions.push(`<button type="button" class="btn btn-sm btn-outline" data-open-cert="${U.escapeHtml(d.certificateId)}">Print Cert</button>`);
          }

          return `
            <tr>
              <td class="mono"><strong>${U.escapeHtml(d.id)}</strong></td>
              <td>${U.escapeHtml(d.hospitalName)}</td>
              <td><strong>${U.escapeHtml(d.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(d.batchNumber)} (${d.quantity} units)</span></td>
              <td>${U.escapeHtml(d.wasteCategory)}</td>
              <td><span class="badge ${d.priority === 'High' ? 'badge-danger' : 'badge-warning'}">${U.escapeHtml(d.priority)}</span></td>
              <td>${U.statusBadge(d.status)}</td>
              <td><div class="row-actions">${actions.join('')}</div></td>
            </tr>
          `;
        }).join('');

      tbody.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => PRISM.DisposalPage.openDisposalDetailsModal(b.getAttribute('data-view'))));
      tbody.querySelectorAll('[data-schedule]').forEach((b) => b.addEventListener('click', () => openSchedulePickupModal(b.getAttribute('data-schedule'), user, render)));
      tbody.querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', () => rejectAssignment(b.getAttribute('data-reject'), user, render)));
      tbody.querySelectorAll('[data-collect]').forEach((b) => b.addEventListener('click', () => markCollected(b.getAttribute('data-collect'), user, render)));
      tbody.querySelectorAll('[data-transit]').forEach((b) => b.addEventListener('click', () => markTransit(b.getAttribute('data-transit'), user, render)));
      tbody.querySelectorAll('[data-verify]').forEach((b) => b.addEventListener('click', () => openVerifyFacilityModal(b.getAttribute('data-verify'), user, render)));
      tbody.querySelectorAll('[data-process]').forEach((b) => b.addEventListener('click', () => openProcessWasteModal(b.getAttribute('data-process'), user, render)));
      tbody.querySelectorAll('[data-cert]').forEach((b) => b.addEventListener('click', () => generateCertificateAndClose(b.getAttribute('data-cert'), user, render)));
      tbody.querySelectorAll('[data-open-cert]').forEach((b) => b.addEventListener('click', () => PRISM.DisposalPage.openCertificateModal(b.getAttribute('data-open-cert'))));
    }

    document.querySelectorAll('#agencyTabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#agencyTabs .tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    render();
  }

  function openSchedulePickupModal(dispId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;

    U.openModal({
      title: `Accept & Schedule Waste Pickup — ${d.id}`,
      size: 'sm',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Authorized Waste Collector <span class="req">*</span></label>
          <input type="text" id="daCollector" class="form-control" value="${U.escapeHtml(user.fullName)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Bio-Waste Vehicle No <span class="req">*</span></label>
          <input type="text" id="daVehicle" class="form-control" value="MH-43-BW-1190" />
        </div>
        <div class="form-group">
          <label class="form-label">Scheduled Collection Date <span class="req">*</span></label>
          <input type="date" id="daDate" class="form-control" value="${U.addDaysISO(1)}" />
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Schedule Collection',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const collector = body.querySelector('#daCollector').value.trim();
            const vehicle = body.querySelector('#daVehicle').value.trim();
            const dateVal = body.querySelector('#daDate').value;
            if (!collector || !vehicle || !dateVal) {
              U.showToast('All pickup fields are required.', 'error');
              return;
            }
            const pkpId = U.generateId('PKP');
            state.pickupOrders.unshift({
              id: pkpId,
              orderType: 'Disposal',
              relatedId: d.id,
              carrier: user.orgName,
              driverName: collector,
              vehicleNo: vehicle,
              scheduledDate: dateVal,
              status: 'Pickup Scheduled',
              createdAt: U.toISODate()
            });
            d.pickupOrderId = pkpId;
            d.agencyOrgId = user.orgId;
            d.agencyName = user.orgName;
            d.status = 'Pickup Scheduled';
            d.timeline.push({ status: 'Pickup Scheduled', at: new Date().toISOString(), by: user.fullName, note: `Pickup ${pkpId} assigned to ${collector} (${vehicle}) for ${dateVal}.` });

            PRISM.Storage.saveState(state);
            PRISM.Storage.appendAuditLog({
              action: 'Disposal Pickup Scheduled',
              module: 'Disposal Agency',
              previousValue: 'Disposal Pending',
              newValue: `Pickup Scheduled (${pkpId})`,
              relatedId: d.id
            });
            PRISM.Storage.pushNotification({
              title: `Waste Pickup Scheduled: ${d.id}`,
              message: `${user.orgName} scheduled collection for ${dateVal} (${pkpId}).`,
              category: 'Disposal',
              targetRole: 'All',
              relatedId: d.id
            });
            U.showToast(`Pickup ${pkpId} scheduled.`, 'success');
            close();
            onDone();
          }
        }
      ]
    });
  }

  function rejectAssignment(dispId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;
    U.confirmDialog(`Reject disposal assignment ${d.id}?`, () => {
      d.status = 'Rejected';
      d.timeline.push({ status: 'Rejected', at: new Date().toISOString(), by: user.fullName, note: 'Assignment rejected by disposal agency.' });
      PRISM.Storage.saveState(state);
      PRISM.Storage.appendAuditLog({
        action: 'Disposal Assignment Rejected',
        module: 'Disposal Agency',
        previousValue: 'Disposal Pending',
        newValue: 'Rejected',
        relatedId: d.id
      });
      U.showToast(`${d.id} rejected.`, 'warning');
      onDone();
    }, 'Reject Assignment');
  }

  function markCollected(dispId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;
    const nowIso = new Date().toISOString();
    d.status = 'Collected';
    d.collectedAt = nowIso;
    d.timeline.push({ status: 'Collected', at: nowIso, by: user.fullName, note: `Sealed bio-waste collected (${d.quantity} units).` });
    if (d.pickupOrderId) {
      const pkp = state.pickupOrders.find((p) => p.id === d.pickupOrderId);
      if (pkp) pkp.status = 'Collected';
    }
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      action: 'Waste Collected',
      module: 'Disposal Agency',
      previousValue: 'Pickup Scheduled',
      newValue: `Collected (${d.quantity} units)`,
      relatedId: d.id
    });
    PRISM.Storage.pushNotification({
      title: `Waste Collected: ${d.id}`,
      message: `${d.productName} (${d.quantity} units) collected by ${user.fullName}.`,
      category: 'Disposal',
      targetRole: 'All',
      relatedId: d.id
    });
    U.showToast(`Waste collection recorded for ${d.id}.`, 'success');
    onDone();
  }

  function markTransit(dispId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;
    d.status = 'In Transit';
    d.timeline.push({ status: 'In Transit', at: new Date().toISOString(), by: user.fullName, note: 'Bio-waste manifest en route to treatment facility.' });
    state.shipments.unshift({
      id: U.generateId('SHP'),
      pickupOrderId: d.pickupOrderId,
      relatedId: d.id,
      origin: d.hospitalName,
      destination: user.orgName + ' Treatment Facility',
      status: 'In Transit',
      updatedAt: new Date().toISOString()
    });
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      action: 'Waste In Transit',
      module: 'Disposal Agency',
      previousValue: 'Collected',
      newValue: 'In Transit',
      relatedId: d.id
    });
    U.showToast(`${d.id} marked In Transit.`, 'success');
    onDone();
  }

  function openVerifyFacilityModal(dispId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;

    U.openModal({
      title: `Verify Waste Receipt at Facility — ${d.id}`,
      size: 'sm',
      bodyHtml: `
        <p><strong>${U.escapeHtml(d.productName)}</strong> · Manifest Qty: <strong>${d.quantity}</strong></p>
        <div class="form-group">
          <label class="form-label">Verified Quantity Received <span class="req">*</span></label>
          <input type="number" id="vfQty" class="form-control" min="1" value="${d.quantity}" />
        </div>
        <div class="form-group">
          <label class="form-label">Verification Notes</label>
          <input type="text" id="vfNote" class="form-control" value="Seal intact &amp; batch count verified at weighbridge." />
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Confirm Facility Receipt',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const qty = Number(body.querySelector('#vfQty').value);
            const note = body.querySelector('#vfNote').value.trim();
            if (!qty || qty <= 0) {
              U.showToast('Verified quantity must be greater than 0.', 'error');
              return;
            }
            d.quantity = qty;
            d.status = 'Verified at Facility';
            d.verifiedAt = new Date().toISOString();
            d.timeline.push({ status: 'Verified at Facility', at: d.verifiedAt, by: user.fullName, note: `Verified ${qty} units. ${note}` });
            const shp = state.shipments.find((s) => s.relatedId === d.id);
            if (shp) { shp.status = 'Delivered'; shp.updatedAt = d.verifiedAt; }
            PRISM.Storage.saveState(state);
            PRISM.Storage.appendAuditLog({
              action: 'Waste Verified at Facility',
              module: 'Disposal Agency',
              previousValue: 'In Transit',
              newValue: `Verified (${qty} units)`,
              relatedId: d.id
            });
            U.showToast(`Facility receipt verified for ${d.id}.`, 'success');
            close();
            onDone();
          }
        }
      ]
    });
  }

  function openProcessWasteModal(dispId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;

    const methodOpts = state.masterData.disposalMethods.map((m) => `<option value="${U.escapeHtml(m)}">${U.escapeHtml(m)}</option>`).join('');

    U.openModal({
      title: `Process Pharmaceutical Waste — ${d.id}`,
      size: 'sm',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Treatment / Processing Method <span class="req">*</span></label>
          <select id="pwMethod" class="form-select">${methodOpts}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Processing Batch / Kiln Log Note</label>
          <input type="text" id="pwNote" class="form-control" value="Treatment cycle initiated per CPCB bio-medical guidelines (simulated)." />
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Start Processing',
          className: 'btn btn-secondary',
          onClick: ({ body, close }) => {
            const method = body.querySelector('#pwMethod').value;
            const note = body.querySelector('#pwNote').value.trim();
            d.processingMethod = method;
            d.status = 'Processing';
            d.timeline.push({ status: 'Processing', at: new Date().toISOString(), by: user.fullName, note: `${method}. ${note}` });
            PRISM.Storage.saveState(state);
            PRISM.Storage.appendAuditLog({
              action: 'Waste Processing Started',
              module: 'Disposal Agency',
              previousValue: 'Verified at Facility',
              newValue: `Processing (${method})`,
              relatedId: d.id
            });
            U.showToast(`Waste processing started for ${d.id}.`, 'success');
            close();
            onDone();
          }
        }
      ]
    });
  }

  function generateCertificateAndClose(dispId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;

    const certId = 'CERT-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    const nowIso = new Date().toISOString();

    const cert = {
      id: certId,
      disposalRequestId: d.id,
      hospitalName: d.hospitalName,
      wasteDetails: `${d.productName} — ${d.wasteCategory}`,
      batchNumber: d.batchNumber,
      quantityProcessed: d.quantity,
      processingMethod: d.processingMethod || state.masterData.disposalMethods[0],
      facilityName: `${user.orgName} Treatment Facility`,
      processingDate: U.toISODate(),
      authorizedOperator: user.fullName,
      status: 'Issued (Simulated)',
      simulated: true,
      issuedAt: nowIso
    };

    state.disposalCertificates.unshift(cert);
    d.certificateId = certId;
    d.status = 'Closed';
    d.timeline.push({ status: 'Completed', at: nowIso, by: user.fullName, note: `Waste destroyed via ${cert.processingMethod}.` });
    d.timeline.push({ status: 'Closed', at: nowIso, by: user.fullName, note: `Simulated Disposal Certificate ${certId} issued.` });

    if (d.sourceType === 'Damaged' && d.sourceId) {
      const dmg = state.damageReports.find((r) => r.id === d.sourceId);
      if (dmg) dmg.status = 'Disposed';
    }
    if (d.inventoryId) {
      const inv = state.inventory.find((i) => i.id === d.inventoryId);
      if (inv && Number(inv.quantity) === 0) inv.status = 'Disposed';
    }

    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      action: 'Disposal Certificate Generated & Request Closed',
      module: 'Disposal Agency',
      previousValue: 'Processing',
      newValue: `Closed (${certId} - Simulated)`,
      relatedId: d.id
    });
    PRISM.Storage.pushNotification({
      title: `Disposal Certificate Ready: ${certId}`,
      message: `Simulated disposal certificate generated for ${d.productName} (${d.id}).`,
      category: 'Disposal',
      targetRole: 'All',
      relatedId: certId
    });
    U.showToast(`Simulated certificate ${certId} issued and ${d.id} closed.`, 'success');
    onDone();
  }

  PRISM.DisposalAgencyPortal = { initDisposalAgencyPortal };
})(window);
