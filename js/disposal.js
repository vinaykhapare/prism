/* ==========================================================================
   PRISM — Disposal Management & Simulated Certificate Viewer
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function initDisposalPage() {
    const auth = PRISM.App.initShell({ moduleKey: 'disposal', pageTitle: 'Disposal & Certificates' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const canCreateOrApprove = PRISM.Auth.canPerform('disposal:approve', user) || user.role === 'Inventory Manager' || user.role === 'System Administrator';

    const createBtn = document.getElementById('createDisposalBtn');
    if (createBtn) {
      createBtn.classList.toggle('hidden', !canCreateOrApprove);
      createBtn.addEventListener('click', () => openCreateDisposalModal(user, render));
    }

    document.getElementById('dispFilterStatus')?.addEventListener('change', render);

    function render() {
      const state = PRISM.Storage.getState();
      const fStatus = document.getElementById('dispFilterStatus')?.value || '';

      const requests = state.disposalRequests.filter((d) => {
        if (user.orgType === 'Hospital' && d.hospitalOrgId !== user.orgId) return false;
        if (user.orgType === 'Disposal Agency' && d.agencyOrgId && d.agencyOrgId !== user.orgId) return false;
        if (fStatus && d.status !== fStatus) return false;
        return true;
      });

      const tbody = document.getElementById('disposalTableBody');
      tbody.innerHTML = requests.length === 0
        ? '<tr><td colspan="8" class="empty-state">No disposal requests found.</td></tr>'
        : requests.map((d) => `
          <tr>
            <td class="mono"><strong>${U.escapeHtml(d.id)}</strong><br><span class="text-muted" style="font-size:11px;">${U.escapeHtml(d.sourceType)}</span></td>
            <td><strong>${U.escapeHtml(d.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(d.batchNumber)}</span></td>
            <td>${d.quantity} units</td>
            <td>${U.escapeHtml(d.wasteCategory)}</td>
            <td>${U.escapeHtml(d.agencyName || 'Unassigned')}</td>
            <td><span class="badge ${d.priority === 'High' ? 'badge-danger' : 'badge-warning'}">${U.escapeHtml(d.priority)}</span></td>
            <td>${U.statusBadge(d.status)}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="btn btn-sm btn-outline" data-view="${U.escapeHtml(d.id)}">Timeline</button>
                ${canCreateOrApprove && d.status === 'Disposal Pending'
                  ? `<button type="button" class="btn btn-sm btn-success" data-approve="${U.escapeHtml(d.id)}">Approve</button>` : ''}
                ${d.certificateId
                  ? `<button type="button" class="btn btn-sm btn-secondary" data-cert="${U.escapeHtml(d.certificateId)}">Certificate</button>` : ''}
              </div>
            </td>
          </tr>
        `).join('');

      tbody.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => openDisposalDetailsModal(b.getAttribute('data-view'))));
      tbody.querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', () => approveDisposalRequest(b.getAttribute('data-approve'), user, render)));
      tbody.querySelectorAll('[data-cert]').forEach((b) => b.addEventListener('click', () => openCertificateModal(b.getAttribute('data-cert'))));

      const certBody = document.getElementById('certificatesTableBody');
      if (certBody) {
        const certs = state.disposalCertificates;
        certBody.innerHTML = certs.length === 0
          ? '<tr><td colspan="7" class="empty-state">No simulated disposal certificates generated yet.</td></tr>'
          : certs.map((c) => `
            <tr>
              <td class="mono"><strong>${U.escapeHtml(c.id)}</strong></td>
              <td class="mono">${U.escapeHtml(c.disposalRequestId)}</td>
              <td>${U.escapeHtml(c.wasteDetails)}<br><span class="mono text-muted" style="font-size:11.5px;">Batch: ${U.escapeHtml(c.batchNumber)}</span></td>
              <td>${c.quantityProcessed} units</td>
              <td>${U.escapeHtml(c.processingMethod)}</td>
              <td>${U.statusBadge(c.status)}</td>
              <td><button type="button" class="btn btn-sm btn-primary" data-open-cert="${U.escapeHtml(c.id)}">View / Print</button></td>
            </tr>
          `).join('');
        certBody.querySelectorAll('[data-open-cert]').forEach((b) => b.addEventListener('click', () => openCertificateModal(b.getAttribute('data-open-cert'))));
      }
    }

    render();
  }

  function approveDisposalRequest(dispId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;
    d.status = 'Approved';
    d.timeline = d.timeline || [];
    d.timeline.push({ status: 'Approved', at: new Date().toISOString(), by: user.fullName, note: 'Compliance approved for waste collection.' });
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      action: 'Disposal Request Approved',
      module: 'Disposal',
      previousValue: 'Disposal Pending',
      newValue: `Approved (${d.id})`,
      relatedId: d.id
    });
    PRISM.Storage.pushNotification({
      title: `Disposal Approved: ${d.id}`,
      message: `${d.productName} (${d.quantity} units) approved for pickup by ${d.agencyName}.`,
      category: 'Disposal',
      targetRole: 'Collection Operator',
      relatedId: d.id
    });
    U.showToast(`Disposal request ${d.id} approved.`, 'success');
    onDone();
  }

  function openCreateDisposalModal(user, onSaved) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const eligible = state.inventory.filter((i) => {
      if (user.orgType === 'Hospital' && i.orgId !== user.orgId) return false;
      return Number(i.quantity) > 0 && !['Consumed', 'Disposed'].includes(i.status);
    });
    const invOpts = eligible.map((i) => `<option value="${U.escapeHtml(i.id)}">${U.escapeHtml(i.productName)} · Batch ${U.escapeHtml(i.batchNumber)} (Qty: ${i.quantity}, ${U.escapeHtml(i.status)})</option>`).join('');
    const agencyOpts = state.organizations.filter((o) => o.type === 'Disposal Agency').map((a) => `<option value="${U.escapeHtml(a.id)}">${U.escapeHtml(a.name)}</option>`).join('');
    const wasteOpts = state.masterData.wasteCategories.map((w) => `<option value="${U.escapeHtml(w)}">${U.escapeHtml(w)}</option>`).join('');

    if (eligible.length === 0) {
      U.showToast('No remaining stock available to create a disposal request.', 'warning');
      return;
    }

    U.openModal({
      title: 'Create Medicine Disposal Request',
      size: 'md',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">Select Inventory Batch <span class="req">*</span></label>
          <select id="cdInv" class="form-select">${invOpts}</select>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Quantity for Disposal <span class="req">*</span></label>
            <input type="number" id="cdQty" class="form-control" min="1" value="${eligible[0].quantity}" />
          </div>
          <div class="form-group">
            <label class="form-label">Priority <span class="req">*</span></label>
            <select id="cdPriority" class="form-select">
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Assigned Disposal Agency <span class="req">*</span></label>
            <select id="cdAgency" class="form-select">${agencyOpts}</select>
          </div>
          <div class="form-group">
            <label class="form-label">Waste Category <span class="req">*</span></label>
            <select id="cdWaste" class="form-select">${wasteOpts}</select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Disposal Reason <span class="req">*</span></label>
          <textarea id="cdReason" class="form-textarea" rows="2" placeholder="Specify reason for disposal..."></textarea>
        </div>
      `,
      onRender: ({ body }) => {
        const sel = body.querySelector('#cdInv');
        sel.addEventListener('change', () => {
          const item = state.inventory.find((i) => i.id === sel.value);
          if (item) body.querySelector('#cdQty').value = item.quantity;
        });
      },
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Create Disposal Ticket',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const invId = body.querySelector('#cdInv').value;
            const qty = Number(body.querySelector('#cdQty').value);
            const priority = body.querySelector('#cdPriority').value;
            const agencyId = body.querySelector('#cdAgency').value;
            const wasteCat = body.querySelector('#cdWaste').value;
            const reason = body.querySelector('#cdReason').value.trim();

            const item = state.inventory.find((i) => i.id === invId);
            const agency = state.organizations.find((o) => o.id === agencyId);
            const hosp = state.organizations.find((o) => o.id === (item ? item.orgId : user.orgId));

            if (!item || !qty || qty <= 0 || qty > item.quantity || !reason) {
              U.showToast('Please verify quantity and disposal reason.', 'error');
              return;
            }

            const dispId = U.generateId('DSP');
            const nowIso = new Date().toISOString();
            state.disposalRequests.unshift({
              id: dispId,
              inventoryId: item.id,
              sourceType: item.status === 'Expired' ? 'Expired' : 'Manual Disposal',
              sourceId: item.id,
              hospitalOrgId: item.orgId,
              hospitalName: hosp ? hosp.name : user.orgName,
              agencyOrgId: agency ? agency.id : null,
              agencyName: agency ? agency.name : 'Disposal Agency',
              productName: item.productName,
              batchNumber: item.batchNumber,
              quantity: qty,
              unitPrice: item.unitPrice,
              disposalReason: reason,
              wasteCategory: wasteCat,
              requestDate: U.toISODate(),
              priority,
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
                note: reason
              }]
            });

            item.quantity = Math.max(0, Number(item.quantity) - qty);
            if (item.quantity === 0) item.status = 'Disposed';
            item.history = item.history || [];
            item.history.unshift({ timestamp: nowIso, action: 'Routed to Disposal', details: `${qty} units queued under ${dispId}.` });

            PRISM.Storage.saveState(state);
            PRISM.ExpiryEngine.refreshAll();
            PRISM.Storage.appendAuditLog({
              action: 'Disposal Request Created',
              module: 'Disposal',
              previousValue: item.batchNumber,
              newValue: `${dispId} (${qty} units)`,
              relatedId: dispId
            });
            U.showToast(`Disposal request ${dispId} created.`, 'success');
            close();
            onSaved();
          }
        }
      ]
    });
  }

  function openDisposalDetailsModal(dispId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const d = state.disposalRequests.find((x) => x.id === dispId);
    if (!d) return;

    const pkp = d.pickupOrderId ? state.pickupOrders.find((p) => p.id === d.pickupOrderId) : null;
    const timelineHtml = (d.timeline || []).map((t) => `
      <div class="timeline-item">
        <div class="flex-between">
          <strong>${U.escapeHtml(t.status)}</strong>
          <span class="text-muted" style="font-size:11.5px;">${U.formatDateTime(t.at)}</span>
        </div>
        <div style="font-size:12.5px;">By ${U.escapeHtml(t.by)} — ${U.escapeHtml(t.note || '')}</div>
      </div>
    `).join('');

    U.openModal({
      title: `Disposal Request — ${d.id}`,
      size: 'lg',
      bodyHtml: `
        <div class="grid-3 mb-3">
          <div><div class="text-muted" style="font-size:11.5px;">Product</div><strong>${U.escapeHtml(d.productName)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Batch / Qty</div><strong class="mono">${U.escapeHtml(d.batchNumber)}</strong> (${d.quantity} units)</div>
          <div><div class="text-muted" style="font-size:11.5px;">Status</div>${U.statusBadge(d.status)}</div>
          <div><div class="text-muted" style="font-size:11.5px;">Hospital</div><strong>${U.escapeHtml(d.hospitalName)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Disposal Agency</div><strong>${U.escapeHtml(d.agencyName || '—')}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Pickup Order</div><strong>${pkp ? U.escapeHtml(`${pkp.id} (${pkp.driverName}, ${pkp.vehicleNo})`) : 'Not scheduled'}</strong></div>
        </div>
        <div class="mb-3"><strong>Reason:</strong> <span class="text-muted">${U.escapeHtml(d.disposalReason)}</span></div>
        <h4 style="margin-bottom:8px;">Disposal Lifecycle Timeline</h4>
        <div class="timeline-list">${timelineHtml}</div>
      `,
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
    });
  }

  function openCertificateModal(certId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const c = state.disposalCertificates.find((x) => x.id === certId);
    if (!c) return;

    U.openModal({
      title: `Disposal Certificate — ${c.id}`,
      size: 'lg',
      bodyHtml: `
        <div class="certificate-sheet" id="printableCertificate">
          <div class="certificate-watermark">
            SIMULATED DEMONSTRATION CERTIFICATE — GENERATED LOCALLY IN BROWSER FOR ACADEMIC/DEMO USE ONLY. NOT A LEGALLY VALID REGULATORY CERTIFICATE.
          </div>
          <div class="flex-between mb-3" style="border-bottom:2px solid #163A5F;padding-bottom:12px;">
            <div>
              <h2 style="margin:0;color:#163A5F;">CERTIFICATE OF PHARMACEUTICAL WASTE DISPOSAL</h2>
              <div class="text-muted">PRISM · LSHCPS Medicine Expiry &amp; Safe Disposal</div>
            </div>
            <div class="text-right">
              <div class="mono" style="font-size:14px;font-weight:800;">${U.escapeHtml(c.id)}</div>
              <div>${U.statusBadge(c.status)}</div>
            </div>
          </div>

          <div class="grid-2" style="gap:14px;margin-bottom:18px;">
            <div><div class="text-muted" style="font-size:11.5px;">Disposal Request ID</div><strong class="mono">${U.escapeHtml(c.disposalRequestId)}</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Originating Hospital</div><strong>${U.escapeHtml(c.hospitalName)}</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Waste Details</div><strong>${U.escapeHtml(c.wasteDetails)}</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Batch Number</div><strong class="mono">${U.escapeHtml(c.batchNumber)}</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Quantity Processed</div><strong>${c.quantityProcessed} units</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Processing Method</div><strong>${U.escapeHtml(c.processingMethod)}</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Treatment Facility</div><strong>${U.escapeHtml(c.facilityName)}</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Processing Date</div><strong>${U.formatDate(c.processingDate)}</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Authorized Operator</div><strong>${U.escapeHtml(c.authorizedOperator)}</strong></div>
            <div><div class="text-muted" style="font-size:11.5px;">Issued Timestamp</div><strong>${U.formatDateTime(c.issuedAt)}</strong></div>
          </div>

          <div style="border-top:1px solid #CBD5E1;padding-top:12px;font-size:12px;color:#475569;">
            Attestation (Simulated): The pharmaceutical waste listed above was received, verified, and processed in this PRISM demonstration workflow.
          </div>
        </div>
      `,
      buttons: [
        {
          label: '🖨️ Print Certificate',
          className: 'btn btn-secondary',
          onClick: () => global.print()
        },
        { label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }
      ]
    });
  }

  PRISM.DisposalPage = {
    initDisposalPage,
    openDisposalDetailsModal,
    openCertificateModal
  };
})(window);
