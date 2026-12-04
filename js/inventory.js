/* ==========================================================================
   PRISM — Inventory Management Module & Expiry Monitoring View
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  let sortField = 'expiryDate';
  let sortAsc = true;
  let currentPage = 1;
  const PAGE_SIZE = 8;

  function initInventoryPage() {
    const auth = PRISM.App.initShell({ moduleKey: 'inventory', pageTitle: 'Inventory Management' });
    if (!auth || auth.unauthorized) return;

    const user = auth.user;
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();

    const canWrite = PRISM.Auth.canPerform('inventory:write', user);
    const canConsume = PRISM.Auth.canPerform('inventory:consume', user) || canWrite;
    const canQuarantine = PRISM.Auth.canPerform('quarantine:initiate', user) || canWrite;

    const addBtn = document.getElementById('addInventoryBtn');
    if (addBtn) {
      addBtn.classList.toggle('hidden', !canWrite);
      addBtn.addEventListener('click', () => openInventoryFormModal(null, user));
    }

    populateFilterDropdowns(state);

    ['invSearch', 'invFilterMfg', 'invFilterBand', 'invFilterLoc', 'invFilterStatus'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => { currentPage = 1; renderInventoryTable(user, { canWrite, canConsume, canQuarantine }); });
        el.addEventListener('change', () => { currentPage = 1; renderInventoryTable(user, { canWrite, canConsume, canQuarantine }); });
      }
    });

    document.querySelectorAll('#inventoryTable th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.getAttribute('data-sort');
        if (sortField === key) sortAsc = !sortAsc;
        else { sortField = key; sortAsc = true; }
        renderInventoryTable(user, { canWrite, canConsume, canQuarantine });
      });
    });

    const resetFilterBtn = document.getElementById('invResetFiltersBtn');
    if (resetFilterBtn) {
      resetFilterBtn.addEventListener('click', () => {
        ['invSearch', 'invFilterMfg', 'invFilterBand', 'invFilterLoc', 'invFilterStatus'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        currentPage = 1;
        renderInventoryTable(user, { canWrite, canConsume, canQuarantine });
      });
    }

    renderInventoryTable(user, { canWrite, canConsume, canQuarantine });
  }

  function populateFilterDropdowns(state) {
    const U = PRISM.Utils;
    const mfgEl = document.getElementById('invFilterMfg');
    const locEl = document.getElementById('invFilterLoc');
    if (mfgEl) {
      const mfgs = Array.from(new Set(state.masterData.manufacturers.concat(state.inventory.map((i) => i.manufacturer))));
      mfgEl.innerHTML = '<option value="">All Manufacturers</option>' +
        mfgs.map((m) => `<option value="${U.escapeHtml(m)}">${U.escapeHtml(m)}</option>`).join('');
    }
    if (locEl) {
      const locs = Array.from(new Set(state.masterData.storageLocations.concat(state.inventory.map((i) => i.storageLocation))));
      locEl.innerHTML = '<option value="">All Locations</option>' +
        locs.map((l) => `<option value="${U.escapeHtml(l)}">${U.escapeHtml(l)}</option>`).join('');
    }
  }

  function getScopedInventory(state, user) {
    if (user.orgType === 'Hospital') {
      return state.inventory.filter((i) => i.orgId === user.orgId);
    }
    return state.inventory;
  }

  function renderInventoryTable(user, perms) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const tbody = document.getElementById('inventoryTableBody');
    const pagBar = document.getElementById('inventoryPagination');
    if (!tbody) return;

    const search = (document.getElementById('invSearch')?.value || '').trim().toLowerCase();
    const fMfg = document.getElementById('invFilterMfg')?.value || '';
    const fBand = document.getElementById('invFilterBand')?.value || '';
    const fLoc = document.getElementById('invFilterLoc')?.value || '';
    const fStatus = document.getElementById('invFilterStatus')?.value || '';

    let rows = getScopedInventory(state, user).filter((item) => {
      if (search) {
        const hay = `${item.productName} ${item.batchNumber} ${item.id} ${item.category}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (fMfg && item.manufacturer !== fMfg) return false;
      if (fBand && item.expiryBand !== fBand) return false;
      if (fLoc && item.storageLocation !== fLoc) return false;
      if (fStatus && item.status !== fStatus) return false;
      return true;
    });

    rows.sort((a, b) => {
      let va = a[sortField];
      let vb = b[sortField];
      if (sortField === 'quantity' || sortField === 'unitPrice' || sortField === 'daysRemaining') {
        va = Number(va) || 0;
        vb = Number(vb) || 0;
      } else {
        va = String(va || '').toLowerCase();
        vb = String(vb || '').toLowerCase();
      }
      if (va < vb) return sortAsc ? -1 : 1;
      if (va > vb) return sortAsc ? 1 : -1;
      return 0;
    });

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const pageRows = rows.slice(startIdx, startIdx + PAGE_SIZE);

    if (pageRows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty-state"><div class="empty-state-title">No matching inventory records</div><p>Try clearing filters or registering a new medicine batch.</p></td></tr>';
    } else {
      tbody.innerHTML = pageRows.map((item) => {
        const totalVal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
        const daysLabel = item.daysRemaining < 0
          ? `<span class="text-danger" style="font-weight:700;">Expired (${Math.abs(item.daysRemaining)}d ago)</span>`
          : `${item.daysRemaining}d left`;

        return `
          <tr>
            <td>
              <span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(item.id)}</span><br>
              <strong>${U.escapeHtml(item.productName)}</strong><br>
              <span class="text-muted" style="font-size:11.5px;">${U.escapeHtml(item.category)}</span>
            </td>
            <td>
              <span class="mono">${U.escapeHtml(item.batchNumber)}</span><br>
              <span class="text-muted" style="font-size:11.5px;">${U.escapeHtml(item.manufacturer)}</span>
            </td>
            <td>
              ${U.formatDate(item.expiryDate)}<br>
              <span style="font-size:11.5px;">${daysLabel}</span>
            </td>
            <td>${U.statusBadge(item.expiryBand)}</td>
            <td>
              <strong>${U.escapeHtml(item.quantity)}</strong>
              <span class="text-muted" style="font-size:11.5px;">/ ${U.escapeHtml(item.initialQuantity || item.quantity)}</span><br>
              <span class="text-muted" style="font-size:11.5px;">${U.formatCurrency(totalVal)}</span>
            </td>
            <td>${U.escapeHtml(item.storageLocation)}</td>
            <td>
              <span class="badge ${item.returnEligible === 'Yes' ? 'badge-teal' : 'badge-neutral'}">${U.escapeHtml(item.returnEligible)}</span><br>
              <span class="text-muted" style="font-size:11px;">${U.escapeHtml(item.queueType || '—')}</span>
            </td>
            <td>${U.statusBadge(item.status)}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="btn btn-sm btn-outline" data-view="${U.escapeHtml(item.id)}">View</button>
                ${perms.canWrite ? `<button type="button" class="btn btn-sm btn-outline" data-edit="${U.escapeHtml(item.id)}">Edit</button>` : ''}
                ${perms.canConsume && item.quantity > 0 && !['Expired', 'Consumed', 'Disposed'].includes(item.status)
                  ? `<button type="button" class="btn btn-sm btn-secondary" data-consume="${U.escapeHtml(item.id)}">Consume</button>` : ''}
                ${perms.canQuarantine && item.quantity > 0 && !['Quarantined', 'Consumed', 'Disposed'].includes(item.status)
                  ? `<button type="button" class="btn btn-sm btn-warning" data-quarantine="${U.escapeHtml(item.id)}">Quarantine</button>` : ''}
                ${perms.canWrite ? `<button type="button" class="btn btn-sm btn-danger" data-del="${U.escapeHtml(item.id)}">Del</button>` : ''}
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    if (pagBar) {
      pagBar.innerHTML = `
        <span>Showing ${total === 0 ? 0 : startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, total)} of ${total} record(s)</span>
        <div class="pagination-controls">
          <button type="button" class="btn btn-sm btn-outline" id="invPrevPage" ${currentPage <= 1 ? 'disabled' : ''}>${U.icon('arrow-left', 'icon-sm')} Prev</button>
          <span>Page ${currentPage} of ${totalPages}</span>
          <button type="button" class="btn btn-sm btn-outline" id="invNextPage" ${currentPage >= totalPages ? 'disabled' : ''}>Next ${U.icon('arrow-right', 'icon-sm')}</button>
        </div>
      `;
      pagBar.querySelector('#invPrevPage')?.addEventListener('click', () => {
        if (currentPage > 1) { currentPage--; renderInventoryTable(user, perms); }
      });
      pagBar.querySelector('#invNextPage')?.addEventListener('click', () => {
        if (currentPage < totalPages) { currentPage++; renderInventoryTable(user, perms); }
      });
    }

    tbody.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => openHistoryModal(b.getAttribute('data-view'))));
    tbody.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openInventoryFormModal(b.getAttribute('data-edit'), user, () => renderInventoryTable(user, perms))));
    tbody.querySelectorAll('[data-consume]').forEach((b) => b.addEventListener('click', () => openConsumeModal(b.getAttribute('data-consume'), user, () => renderInventoryTable(user, perms))));
    tbody.querySelectorAll('[data-quarantine]').forEach((b) => b.addEventListener('click', () => openQuickQuarantineModal(b.getAttribute('data-quarantine'), user, () => renderInventoryTable(user, perms))));
    tbody.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => deleteInventoryItem(b.getAttribute('data-del'), user, () => renderInventoryTable(user, perms))));
  }

  function openInventoryFormModal(itemId, user, onSaved) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const existing = itemId ? state.inventory.find((i) => i.id === itemId) : null;
    const md = state.masterData;

    const mfgOptions = md.manufacturers.map((m) => `<option value="${U.escapeHtml(m)}" ${existing && existing.manufacturer === m ? 'selected' : ''}>${U.escapeHtml(m)}</option>`).join('');
    const locOptions = md.storageLocations.map((l) => `<option value="${U.escapeHtml(l)}" ${existing && existing.storageLocation === l ? 'selected' : ''}>${U.escapeHtml(l)}</option>`).join('');
    const catOptions = md.medicineCategories.map((c) => `<option value="${U.escapeHtml(c)}" ${existing && existing.category === c ? 'selected' : ''}>${U.escapeHtml(c)}</option>`).join('');

    U.openModal({
      title: existing ? `Edit Inventory — ${existing.id}` : 'Register Medicine Inventory',
      size: 'lg',
      bodyHtml: `
        <form id="invModalForm" novalidate>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Product Name <span class="req">*</span></label>
              <input type="text" id="fProdName" class="form-control" value="${U.escapeHtml(existing ? existing.productName : '')}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Manufacturer <span class="req">*</span></label>
              <select id="fMfg" class="form-select" required>${mfgOptions}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Batch Number <span class="req">*</span></label>
              <input type="text" id="fBatch" class="form-control" value="${U.escapeHtml(existing ? existing.batchNumber : '')}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Medicine Category <span class="req">*</span></label>
              <select id="fCat" class="form-select" required>${catOptions}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Manufacturing Date <span class="req">*</span></label>
              <input type="date" id="fMfgDate" class="form-control" value="${U.escapeHtml(existing ? existing.mfgDate : U.addDaysISO(-120))}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Expiry Date <span class="req">*</span></label>
              <input type="date" id="fExpDate" class="form-control" value="${U.escapeHtml(existing ? existing.expiryDate : U.addDaysISO(120))}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Quantity <span class="req">*</span></label>
              <input type="number" id="fQty" min="0" class="form-control" value="${U.escapeHtml(existing ? existing.quantity : 100)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Unit Price (₹) <span class="req">*</span></label>
              <input type="number" id="fPrice" min="0.01" step="0.01" class="form-control" value="${U.escapeHtml(existing ? existing.unitPrice : 50)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Storage Location <span class="req">*</span></label>
              <select id="fLoc" class="form-select" required>${locOptions}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Return Eligibility <span class="req">*</span></label>
              <select id="fReturnElig" class="form-select" required>
                <option value="Yes" ${existing && existing.returnEligible === 'Yes' ? 'selected' : ''}>Yes — Eligible for Manufacturer Return</option>
                <option value="No" ${existing && existing.returnEligible === 'No' ? 'selected' : ''}>No — Route to Marketplace Queue</option>
              </select>
            </div>
            <div class="form-group full-span">
              <label class="form-label">Remarks</label>
              <textarea id="fRemarks" rows="2" class="form-textarea">${U.escapeHtml(existing ? existing.remarks : '')}</textarea>
            </div>
          </div>
          <div id="invFormError" class="alert alert-danger hidden"></div>
        </form>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: existing ? 'Save Changes' : 'Register Batch',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const errEl = body.querySelector('#invFormError');
            errEl.classList.add('hidden');

            const productName = body.querySelector('#fProdName').value.trim();
            const manufacturer = body.querySelector('#fMfg').value;
            const batchNumber = body.querySelector('#fBatch').value.trim();
            const category = body.querySelector('#fCat').value;
            const mfgDate = body.querySelector('#fMfgDate').value;
            const expiryDate = body.querySelector('#fExpDate').value;
            const quantity = Number(body.querySelector('#fQty').value);
            const unitPrice = Number(body.querySelector('#fPrice').value);
            const storageLocation = body.querySelector('#fLoc').value;
            const returnEligible = body.querySelector('#fReturnElig').value;
            const remarks = body.querySelector('#fRemarks').value.trim();

            if (!productName || !batchNumber || !mfgDate || !expiryDate) {
              errEl.textContent = 'Please fill in all required product, batch, and date fields.';
              errEl.classList.remove('hidden');
              return;
            }
            if (new Date(expiryDate) <= new Date(mfgDate)) {
              errEl.textContent = 'Expiry Date must be later than Manufacturing Date.';
              errEl.classList.remove('hidden');
              return;
            }
            if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(unitPrice) || unitPrice <= 0) {
              errEl.textContent = 'Quantity must be 0 or more and Unit Price must be greater than 0.';
              errEl.classList.remove('hidden');
              return;
            }

            if (existing) {
              const prevSummary = `${existing.productName} (${existing.batchNumber}, Qty:${existing.quantity})`;
              Object.assign(existing, {
                productName, manufacturer, batchNumber, category, mfgDate, expiryDate,
                quantity, unitPrice, storageLocation, returnEligible, remarks
              });
              if (quantity === 0 && existing.status === 'Active') existing.status = 'Consumed';
              existing.history = existing.history || [];
              existing.history.unshift({
                timestamp: new Date().toISOString(),
                action: 'Updated',
                details: `Edited by ${user.fullName}. Qty: ${quantity}, Exp: ${expiryDate}.`
              });
              PRISM.Storage.saveState(state);
              PRISM.ExpiryEngine.refreshAll();
              PRISM.Storage.appendAuditLog({
                action: 'Inventory Modified',
                module: 'Inventory',
                previousValue: prevSummary,
                newValue: `${productName} (${batchNumber}, Qty:${quantity})`,
                relatedId: existing.id
              });
              U.showToast('Inventory record updated.', 'success');
            } else {
              const newItem = {
                id: U.generateId('INV'),
                orgId: user.orgType === 'Hospital' ? user.orgId : 'ORG-HOSP-01',
                productName, manufacturer, batchNumber, mfgDate, expiryDate,
                quantity, initialQuantity: quantity, unitPrice, storageLocation,
                returnEligible, category, remarks, status: 'Active',
                history: [{
                  timestamp: new Date().toISOString(),
                  action: 'Registered',
                  details: `Initial stock ${quantity} registered by ${user.fullName}.`
                }],
                createdAt: U.toISODate()
              };
              state.inventory.unshift(newItem);
              PRISM.Storage.saveState(state);
              PRISM.ExpiryEngine.refreshAll();
              PRISM.Storage.appendAuditLog({
                action: 'Inventory Created',
                module: 'Inventory',
                previousValue: '—',
                newValue: `${newItem.id} (${productName}, Batch:${batchNumber}, Qty:${quantity})`,
                relatedId: newItem.id
              });
              U.showToast(`Batch ${batchNumber} registered (${newItem.id}).`, 'success');
            }

            close();
            if (typeof onSaved === 'function') onSaved();
            else renderInventoryTable(user, { canWrite: true, canConsume: true, canQuarantine: true });
          }
        }
      ]
    });
  }

  function openConsumeModal(itemId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const item = state.inventory.find((i) => i.id === itemId);
    if (!item) return;

    U.openModal({
      title: `Record Consumption / Stock Adjustment — ${item.batchNumber}`,
      size: 'sm',
      bodyHtml: `
        <p><strong>${U.escapeHtml(item.productName)}</strong><br>Available Quantity: <strong>${item.quantity}</strong></p>
        <div class="form-group">
          <label class="form-label">Quantity Consumed / Dispensed <span class="req">*</span></label>
          <input type="number" id="cQty" class="form-control" min="1" max="${item.quantity}" value="${Math.min(10, item.quantity)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Notes</label>
          <input type="text" id="cNote" class="form-control" placeholder="e.g., Ward dispensing" />
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Confirm Consumption',
          className: 'btn btn-secondary',
          onClick: ({ body, close }) => {
            const qty = Number(body.querySelector('#cQty').value);
            const note = body.querySelector('#cNote').value.trim() || 'Clinical consumption';
            if (!qty || qty <= 0 || qty > item.quantity) {
              U.showToast('Enter a valid quantity within available stock.', 'error');
              return;
            }
            const prevQty = item.quantity;
            item.quantity -= qty;
            if (item.quantity === 0) item.status = 'Consumed';
            item.history = item.history || [];
            item.history.unshift({
              timestamp: new Date().toISOString(),
              action: 'Consumed',
              details: `${qty} units consumed by ${user.fullName}. Note: ${note}`
            });
            PRISM.Storage.saveState(state);
            PRISM.ExpiryEngine.refreshAll();
            PRISM.Storage.appendAuditLog({
              action: 'Stock Consumed',
              module: 'Inventory',
              previousValue: `Qty: ${prevQty}`,
              newValue: `Qty: ${item.quantity} (${note})`,
              relatedId: item.id
            });
            U.showToast(`Recorded consumption of ${qty} units.`, 'success');
            close();
            if (typeof onDone === 'function') onDone();
          }
        }
      ]
    });
  }

  function openQuickQuarantineModal(itemId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const item = state.inventory.find((i) => i.id === itemId);
    if (!item) return;

    const officers = state.users.filter((u) => u.role === 'Compliance Officer' || u.role === 'System Administrator');
    const offOptions = officers.map((o) => `<option value="${U.escapeHtml(o.fullName)}">${U.escapeHtml(o.fullName)}</option>`).join('');

    U.openModal({
      title: `Move Batch to 48-Hour Quarantine — ${item.batchNumber}`,
      size: 'md',
      bodyHtml: `
        <p><strong>${U.escapeHtml(item.productName)}</strong> · Available Qty: <strong>${item.quantity}</strong></p>
        <div class="form-group">
          <label class="form-label">Quantity to Quarantine <span class="req">*</span></label>
          <input type="number" id="qQty" class="form-control" min="1" max="${item.quantity}" value="${item.quantity}" />
        </div>
        <div class="form-group">
          <label class="form-label">Assigned Compliance Officer <span class="req">*</span></label>
          <select id="qOfficer" class="form-select">${offOptions}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Quarantine Reason <span class="req">*</span></label>
          <textarea id="qReason" class="form-textarea" rows="2" placeholder="e.g., Cold-chain excursion, suspected contamination, or packaging defect"></textarea>
        </div>
      `,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Initiate 48h Quarantine',
          className: 'btn btn-warning',
          onClick: ({ body, close }) => {
            const qty = Number(body.querySelector('#qQty').value);
            const officer = body.querySelector('#qOfficer').value;
            const reason = body.querySelector('#qReason').value.trim();
            if (!qty || qty <= 0 || qty > item.quantity || !reason) {
              U.showToast('Provide a valid quantity and quarantine reason.', 'error');
              return;
            }
            const prevStatus = item.status;
            item.status = 'Quarantined';
            item.history = item.history || [];
            item.history.unshift({
              timestamp: new Date().toISOString(),
              action: 'Quarantined',
              details: `${qty} units quarantined by ${user.fullName}. Reason: ${reason}`
            });
            const qRec = {
              id: U.generateId('QRN'),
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
            };
            state.quarantineRecords.unshift(qRec);
            PRISM.Storage.saveState(state);
            PRISM.ExpiryEngine.refreshAll();
            PRISM.Storage.appendAuditLog({
              action: 'Quarantine Initiated',
              module: 'Quarantine',
              previousValue: prevStatus,
              newValue: `Quarantined (${qRec.id}, Qty:${qty})`,
              relatedId: qRec.id
            });
            PRISM.Storage.pushNotification({
              title: `Quarantine Initiated: ${item.productName}`,
              message: `48-hour compliance timer started for ${qRec.id} (${qty} units). Assigned to ${officer}.`,
              category: 'Quarantine',
              targetRole: 'Compliance Officer',
              relatedId: qRec.id
            });
            U.showToast(`Quarantine case ${qRec.id} started (48h timer active).`, 'success');
            close();
            if (typeof onDone === 'function') onDone();
          }
        }
      ]
    });
  }

  function deleteInventoryItem(itemId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const idx = state.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const target = state.inventory[idx];

    U.confirmDialog(`Delete inventory record ${target.id} (${target.productName}, Batch ${target.batchNumber})? This action is logged in the audit trail.`, () => {
      state.inventory.splice(idx, 1);
      PRISM.Storage.saveState(state);
      PRISM.Storage.appendAuditLog({
        action: 'Inventory Deleted',
        module: 'Inventory',
        previousValue: `${target.id} (${target.productName}, Batch:${target.batchNumber}, Qty:${target.quantity})`,
        newValue: 'Deleted',
        relatedId: target.id
      });
      U.showToast(`Deleted ${target.id}.`, 'success');
      if (typeof onDone === 'function') onDone();
    }, 'Delete Inventory Record');
  }

  function openHistoryModal(itemId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const item = state.inventory.find((i) => i.id === itemId);
    if (!item) return;

    const historyHtml = (item.history || []).map((h) => `
      <div class="timeline-item">
        <div class="flex-between">
          <strong>${U.escapeHtml(h.action)}</strong>
          <span class="text-muted" style="font-size:11.5px;">${U.formatDateTime(h.timestamp)}</span>
        </div>
        <div style="font-size:12.5px;color:var(--color-text);">${U.escapeHtml(h.details)}</div>
      </div>
    `).join('');

    U.openModal({
      title: `Inventory Details — ${item.productName}`,
      size: 'lg',
      bodyHtml: `
        <div class="grid-3 mb-3">
          <div><div class="text-muted" style="font-size:11.5px;">Inventory ID</div><strong class="mono">${U.escapeHtml(item.id)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Batch Number</div><strong class="mono">${U.escapeHtml(item.batchNumber)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Manufacturer</div><strong>${U.escapeHtml(item.manufacturer)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Mfg / Expiry</div><strong>${U.formatDate(item.mfgDate)} to ${U.formatDate(item.expiryDate)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Quantity / Unit Price</div><strong>${item.quantity} units @ ${U.formatCurrency(item.unitPrice)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Assigned Queue</div><strong>${U.escapeHtml(item.queueType || '—')}</strong></div>
        </div>
        <div class="mb-3"><strong>Status:</strong> ${U.statusBadge(item.status)} ${U.statusBadge(item.expiryBand)}</div>
        <div class="mb-3"><strong>Remarks:</strong> <span class="text-muted">${U.escapeHtml(item.remarks || 'None')}</span></div>
        <h4 style="margin-bottom:8px;">Inventory Lifecycle History</h4>
        <div class="timeline-list">${historyHtml || '<p class="text-muted">No history events recorded.</p>'}</div>
      `,
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
    });
  }

  function initExpiryMonitoringPage() {
    const auth = PRISM.App.initShell({ moduleKey: 'expiry', pageTitle: 'Automated Expiry Monitoring' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    let activeBandTab = 'ALL';

    function render() {
      const state = PRISM.Storage.getState();
      const scoped = user.orgType === 'Hospital'
        ? state.inventory.filter((i) => i.orgId === user.orgId)
        : state.inventory;
      const counts = PRISM.ExpiryEngine.getSummaryCounts(user.orgType === 'Hospital' ? user.orgId : null);

      const kpiEl = document.getElementById('expiryKpiGrid');
      kpiEl.innerHTML = `
        <div class="kpi-card kpi-warning"><div class="kpi-label">Approaching Expiry</div><div class="kpi-value">${counts.approachingExpiry}</div><div class="kpi-sub">All batches ≤ 180 days</div></div>
        <div class="kpi-card kpi-info"><div class="kpi-label">180-Day Band (91–180d)</div><div class="kpi-value">${counts.band180}</div><div class="kpi-sub">Early planning window</div></div>
        <div class="kpi-card kpi-warning"><div class="kpi-label">90-Day Band (31–90d)</div><div class="kpi-value">${counts.band90}</div><div class="kpi-sub">Active redistribution window</div></div>
        <div class="kpi-card kpi-danger"><div class="kpi-label">30-Day Band (0–30d)</div><div class="kpi-value">${counts.band30}</div><div class="kpi-sub">Urgent action required</div></div>
        <div class="kpi-card kpi-danger"><div class="kpi-label">Expired Stock</div><div class="kpi-value">${counts.expired}</div><div class="kpi-sub">Auto-routed to disposal</div></div>
      `;

      const policyCb = document.getElementById('allowExpiredReturnsToggle');
      if (policyCb) {
        policyCb.checked = Boolean(state.settings && state.settings.allowExpiredReturnsPolicy);
      }

      const filtered = scoped.filter((item) => {
        if (Number(item.quantity) <= 0) return false;
        if (item.status === 'Consumed' || item.status === 'Disposed' || item.status === 'Returned & Redistributed') return false;
        if (activeBandTab === '180') return item.expiryBand === '180-Day Band';
        if (activeBandTab === '90') return item.expiryBand === '90-Day Band';
        if (activeBandTab === '30') return item.expiryBand === '30-Day Band';
        if (activeBandTab === 'EXPIRED') return item.expiryBand === 'Expired' || item.status === 'Expired';
        if (activeBandTab === 'RET_Q') return item.queueType === 'Returnable Queue';
        if (activeBandTab === 'MKT_Q') return item.queueType === 'Marketplace Queue';
        return true;
      }).sort((a, b) => (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999));

      const tbody = document.getElementById('expiryTableBody');
      tbody.innerHTML = filtered.length === 0
        ? '<tr><td colspan="8" class="empty-state">No medicines in this band or queue.</td></tr>'
        : filtered.map((item) => {
          const val = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
          return `
            <tr>
              <td><strong>${U.escapeHtml(item.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(item.batchNumber)}</span></td>
              <td>${U.escapeHtml(item.manufacturer)}</td>
              <td>${U.formatDate(item.expiryDate)}</td>
              <td>${item.daysRemaining < 0 ? `<strong class="text-danger">${item.daysRemaining} days</strong>` : `<strong>${item.daysRemaining} days</strong>`}</td>
              <td>${U.statusBadge(item.expiryBand)}</td>
              <td>${item.quantity} (${U.formatCurrency(val)})</td>
              <td>
                <span class="badge ${item.queueType === 'Returnable Queue' ? 'badge-teal' : item.queueType === 'Marketplace Queue' ? 'badge-info' : 'badge-neutral'}">
                  ${U.escapeHtml(item.queueType)}
                </span>
              </td>
              <td>
                <div class="row-actions">
                  ${item.queueType === 'Returnable Queue' ? `<a href="returns.html?inv=${encodeURIComponent(item.id)}" class="btn btn-sm btn-primary">Return</a>` : ''}
                  ${item.queueType === 'Marketplace Queue' ? `<a href="marketplace.html?inv=${encodeURIComponent(item.id)}" class="btn btn-sm btn-secondary">List on Mkt</a>` : ''}
                  ${item.status === 'Expired' ? `<a href="disposal.html" class="btn btn-sm btn-outline">Disposal Ticket</a>` : ''}
                </div>
              </td>
            </tr>
          `;
        }).join('');
    }

    document.querySelectorAll('#expiryTabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#expiryTabs .tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeBandTab = btn.getAttribute('data-tab');
        render();
      });
    });

    document.getElementById('runExpiryScanBtn')?.addEventListener('click', () => {
      PRISM.ExpiryEngine.refreshAll();
      PRISM.App.updateNotificationBadge();
      PRISM.Utils.showToast('Automated expiry scan & queue assignment refreshed.', 'success');
      render();
    });

    document.getElementById('allowExpiredReturnsToggle')?.addEventListener('change', (e) => {
      const state = PRISM.Storage.getState();
      state.settings.allowExpiredReturnsPolicy = e.target.checked;
      PRISM.Storage.saveState(state);
      PRISM.Storage.appendAuditLog({
        action: 'Expired Return Policy Updated',
        module: 'Expiry Monitoring',
        previousValue: String(!e.target.checked),
        newValue: String(e.target.checked),
        relatedId: 'POLICY'
      });
      PRISM.Utils.showToast(`Expired returns policy ${e.target.checked ? 'enabled' : 'disabled'}.`, 'info');
    });

    render();
  }

  PRISM.InventoryPage = { initInventoryPage };
  PRISM.ExpiryPage = { initExpiryMonitoringPage };
})(window);
