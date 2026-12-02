/* ==========================================================================
   PRISM — Non-Returnable Near-Expiry Medicine Marketplace
   Discovery & contact sharing ONLY — NO financial transactions or payments.
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function initMarketplacePage() {
    const auth = PRISM.App.initShell({ moduleKey: 'marketplace', pageTitle: 'Medicine Marketplace' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    const user = auth.user;
    const canWrite = PRISM.Auth.canPerform('marketplace:write', user);

    const createBtn = document.getElementById('createListingBtn');
    if (createBtn) {
      createBtn.classList.toggle('hidden', !canWrite);
      createBtn.addEventListener('click', () => openListingModal(null, user, render));
    }

    ['mktSearch', 'mktFilterBand', 'mktFilterMfg', 'mktFilterLoc'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', render);
        el.addEventListener('change', render);
      }
    });

    function populateFilters() {
      const state = PRISM.Storage.getState();
      const mfgEl = document.getElementById('mktFilterMfg');
      const locEl = document.getElementById('mktFilterLoc');
      if (mfgEl) {
        const mfgs = Array.from(new Set(state.marketplaceListings.map((l) => l.manufacturer)));
        mfgEl.innerHTML = '<option value="">All Manufacturers</option>' +
          mfgs.map((m) => `<option value="${U.escapeHtml(m)}">${U.escapeHtml(m)}</option>`).join('');
      }
      if (locEl) {
        const locs = Array.from(new Set(state.marketplaceListings.map((l) => l.location)));
        locEl.innerHTML = '<option value="">All Locations</option>' +
          locs.map((l) => `<option value="${U.escapeHtml(l)}">${U.escapeHtml(l)}</option>`).join('');
      }
    }

    function render() {
      populateFilters();
      const state = PRISM.Storage.getState();
      const search = (document.getElementById('mktSearch')?.value || '').trim().toLowerCase();
      const fBand = document.getElementById('mktFilterBand')?.value || '';
      const fMfg = document.getElementById('mktFilterMfg')?.value || '';
      const fLoc = document.getElementById('mktFilterLoc')?.value || '';

      const listings = state.marketplaceListings.filter((l) => {
        if (search) {
          const hay = `${l.productName} ${l.batchNumber} ${l.hospitalName} ${l.manufacturer}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        if (fBand && l.expiryBand !== fBand) return false;
        if (fMfg && l.manufacturer !== fMfg) return false;
        if (fLoc && l.location !== fLoc) return false;
        return true;
      });

      const tbody = document.getElementById('marketplaceTableBody');
      tbody.innerHTML = listings.length === 0
        ? '<tr><td colspan="8" class="empty-state"><div class="empty-state-title">No marketplace listings found</div><p>Eligible non-returnable near-expiry medicines appear here.</p></td></tr>'
        : listings.map((l) => {
          const isOwner = user.role === 'System Administrator' || l.orgId === user.orgId;
          return `
            <tr>
              <td>
                <strong>${U.escapeHtml(l.productName)}</strong><br>
                <span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(l.batchNumber)} · ${U.escapeHtml(l.id)}</span>
              </td>
              <td>${U.escapeHtml(l.manufacturer)}</td>
              <td><strong>${l.availableQuantity}</strong> units</td>
              <td>${U.formatDate(l.expiryDate)}<br>${U.statusBadge(l.expiryBand)}</td>
              <td><strong>${U.escapeHtml(l.hospitalName)}</strong><br><span class="text-muted" style="font-size:11.5px;">${U.escapeHtml(l.location)}</span></td>
              <td style="font-size:12px;">${U.escapeHtml(l.contactName)}<br><span class="text-muted">${U.escapeHtml(l.contactPhone)}</span></td>
              <td>${U.statusBadge(l.status)}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-sm btn-outline" data-view="${U.escapeHtml(l.id)}">Details</button>
                  <button type="button" class="btn btn-sm btn-secondary" data-contact="${U.escapeHtml(l.id)}">Contact</button>
                  ${isOwner && canWrite && ['Active', 'Allocated'].includes(l.status) && l.availableQuantity > 0
                    ? `<button type="button" class="btn btn-sm btn-primary" data-transfer="${U.escapeHtml(l.id)}">Record Transfer</button>` : ''}
                  ${isOwner && canWrite && l.status !== 'Removed'
                    ? `<button type="button" class="btn btn-sm btn-outline" data-edit="${U.escapeHtml(l.id)}">Edit</button>` : ''}
                  ${isOwner && canWrite && l.status !== 'Removed'
                    ? `<button type="button" class="btn btn-sm btn-danger" data-remove="${U.escapeHtml(l.id)}">Remove</button>` : ''}
                </div>
              </td>
            </tr>
          `;
        }).join('');

      tbody.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => openDetailsModal(b.getAttribute('data-view'))));
      tbody.querySelectorAll('[data-contact]').forEach((b) => b.addEventListener('click', () => openContactModal(b.getAttribute('data-contact'))));
      tbody.querySelectorAll('[data-transfer]').forEach((b) => b.addEventListener('click', () => openTransferModal(b.getAttribute('data-transfer'), user, render)));
      tbody.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openListingModal(b.getAttribute('data-edit'), user, render)));
      tbody.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => removeListing(b.getAttribute('data-remove'), render)));

      const txBody = document.getElementById('marketplaceTxBody');
      if (txBody) {
        const txs = state.marketplaceTransactions || [];
        txBody.innerHTML = txs.length === 0
          ? '<tr><td colspan="6" class="empty-state">No transfers recorded yet.</td></tr>'
          : txs.map((t) => `
            <tr>
              <td class="mono">${U.escapeHtml(t.id)}</td>
              <td><strong>${U.escapeHtml(t.productName)}</strong><br><span class="mono text-muted" style="font-size:11.5px;">${U.escapeHtml(t.batchNumber)}</span></td>
              <td>${U.escapeHtml(t.toOrgName)}</td>
              <td>${t.quantityTransferred} units</td>
              <td><strong>${U.formatCurrency(t.recoveredValue)}</strong></td>
              <td>${U.formatDateTime(t.recordedAt)}</td>
            </tr>
          `).join('');
      }
    }

    render();

    // Support direct link from Expiry Monitoring (?inv=INV-xxxx)
    const params = new URLSearchParams(global.location.search);
    const invParam = params.get('inv');
    if (invParam && canWrite) {
      openListingModal(null, user, render, invParam);
    }
  }

  function openListingModal(listingId, user, onSaved, preselectedInvId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const existing = listingId ? state.marketplaceListings.find((l) => l.id === listingId) : null;

    const eligibleInv = state.inventory.filter((i) => {
      if (user.orgType === 'Hospital' && i.orgId !== user.orgId) return false;
      if (i.returnEligible !== 'No') return false;
      return PRISM.ExpiryEngine.isEligibleForRedistribution(i);
    });

    if (!existing && eligibleInv.length === 0) {
      U.showToast('No eligible non-returnable active inventory available to list (expired/damaged stock is excluded).', 'warning');
      return;
    }

    const invOptions = eligibleInv.map((i) => `
      <option value="${U.escapeHtml(i.id)}" ${(preselectedInvId === i.id) ? 'selected' : ''}>
        ${U.escapeHtml(i.productName)} · Batch ${U.escapeHtml(i.batchNumber)} (Qty: ${i.quantity}, ${U.escapeHtml(i.expiryBand)})
      </option>
    `).join('');

    const org = state.organizations.find((o) => o.id === (existing ? existing.orgId : user.orgId));

    U.openModal({
      title: existing ? `Edit Listing — ${existing.id}` : 'Create Marketplace Listing (Discovery Only)',
      size: 'md',
      bodyHtml: `
        <div class="alert alert-info">
          <span>PRISM Marketplace supports inter-hospital discovery and contact sharing only. Online payments are disabled.</span>
        </div>
        ${existing ? `
          <p><strong>${U.escapeHtml(existing.productName)}</strong> (Batch <span class="mono">${U.escapeHtml(existing.batchNumber)}</span>)</p>
        ` : `
          <div class="form-group">
            <label class="form-label">Select Eligible Non-Returnable Inventory <span class="req">*</span></label>
            <select id="mInvId" class="form-select">${invOptions}</select>
          </div>
        `}
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Available Quantity <span class="req">*</span></label>
            <input type="number" id="mQty" class="form-control" min="1" value="${existing ? existing.availableQuantity : (eligibleInv[0] ? eligibleInv[0].quantity : 1)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Contact Person <span class="req">*</span></label>
            <input type="text" id="mContactName" class="form-control" value="${U.escapeHtml(existing ? existing.contactName : user.fullName)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Contact Email <span class="req">*</span></label>
            <input type="email" id="mContactEmail" class="form-control" value="${U.escapeHtml(existing ? existing.contactEmail : user.email)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Contact Phone <span class="req">*</span></label>
            <input type="tel" id="mContactPhone" class="form-control" value="${U.escapeHtml(existing ? existing.contactPhone : (org ? org.phone : user.mobile))}" />
          </div>
          <div class="form-group full-span">
            <label class="form-label">Transfer / Handling Notes</label>
            <textarea id="mNotes" rows="2" class="form-textarea">${U.escapeHtml(existing ? existing.notes : '')}</textarea>
          </div>
        </div>
      `,
      onRender: ({ body }) => {
        const sel = body.querySelector('#mInvId');
        if (sel) {
          sel.addEventListener('change', () => {
            const inv = state.inventory.find((i) => i.id === sel.value);
            if (inv) body.querySelector('#mQty').value = inv.quantity;
          });
        }
      },
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: existing ? 'Update Listing' : 'Publish Listing',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const qty = Number(body.querySelector('#mQty').value);
            const contactName = body.querySelector('#mContactName').value.trim();
            const contactEmail = body.querySelector('#mContactEmail').value.trim();
            const contactPhone = body.querySelector('#mContactPhone').value.trim();
            const notes = body.querySelector('#mNotes').value.trim();

            if (!qty || qty <= 0 || !contactName || !U.isValidEmail(contactEmail) || !U.isValidPhone(contactPhone)) {
              U.showToast('Please enter valid quantity and contact details.', 'error');
              return;
            }

            if (existing) {
              const inv = state.inventory.find((i) => i.id === existing.inventoryId);
              if (inv && qty > inv.quantity) {
                U.showToast(`Quantity cannot exceed available stock (${inv.quantity}).`, 'error');
                return;
              }
              existing.availableQuantity = qty;
              existing.contactName = contactName;
              existing.contactEmail = contactEmail;
              existing.contactPhone = contactPhone;
              existing.notes = notes;
              PRISM.Storage.saveState(state);
              PRISM.Storage.appendAuditLog({
                action: 'Marketplace Listing Updated',
                module: 'Marketplace',
                previousValue: existing.id,
                newValue: `Qty: ${qty}`,
                relatedId: existing.id
              });
              U.showToast('Listing updated.', 'success');
            } else {
              const invId = body.querySelector('#mInvId').value;
              const inv = state.inventory.find((i) => i.id === invId);
              if (!inv || !PRISM.ExpiryEngine.isEligibleForRedistribution(inv)) {
                U.showToast('Selected inventory is not eligible (expired, damaged, or quarantined).', 'error');
                return;
              }
              if (qty > inv.quantity) {
                U.showToast(`Quantity cannot exceed current stock (${inv.quantity}).`, 'error');
                return;
              }
              const hosp = state.organizations.find((o) => o.id === inv.orgId);
              const newListing = {
                id: U.generateId('MKT'),
                inventoryId: inv.id,
                orgId: inv.orgId,
                hospitalName: hosp ? hosp.name : user.orgName,
                location: hosp ? hosp.city : 'India',
                contactName,
                contactEmail,
                contactPhone,
                productName: inv.productName,
                manufacturer: inv.manufacturer,
                batchNumber: inv.batchNumber,
                availableQuantity: qty,
                unitPrice: inv.unitPrice,
                expiryDate: inv.expiryDate,
                expiryBand: inv.expiryBand,
                status: 'Active',
                notes,
                createdAt: U.toISODate()
              };
              state.marketplaceListings.unshift(newListing);
              PRISM.Storage.saveState(state);
              PRISM.Storage.appendAuditLog({
                action: 'Marketplace Listing Created',
                module: 'Marketplace',
                previousValue: '—',
                newValue: `${newListing.id} (${inv.productName}, Qty:${qty})`,
                relatedId: newListing.id
              });
              U.showToast(`Listing ${newListing.id} published.`, 'success');
            }

            close();
            if (typeof onSaved === 'function') onSaved();
          }
        }
      ]
    });
  }

  function openDetailsModal(listingId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const l = state.marketplaceListings.find((x) => x.id === listingId);
    if (!l) return;

    U.openModal({
      title: `Marketplace Listing — ${l.productName}`,
      size: 'md',
      bodyHtml: `
        <div class="grid-2 mb-3">
          <div><div class="text-muted" style="font-size:11.5px;">Listing ID</div><strong class="mono">${U.escapeHtml(l.id)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Batch Number</div><strong class="mono">${U.escapeHtml(l.batchNumber)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Manufacturer</div><strong>${U.escapeHtml(l.manufacturer)}</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Available Quantity</div><strong>${l.availableQuantity} units</strong></div>
          <div><div class="text-muted" style="font-size:11.5px;">Expiry Date</div><strong>${U.formatDate(l.expiryDate)}</strong> ${U.statusBadge(l.expiryBand)}</div>
          <div><div class="text-muted" style="font-size:11.5px;">Listing Status</div>${U.statusBadge(l.status)}</div>
          <div><div class="text-muted" style="font-size:11.5px;">Listing Hospital</div><strong>${U.escapeHtml(l.hospitalName)}</strong> (${U.escapeHtml(l.location)})</div>
          <div><div class="text-muted" style="font-size:11.5px;">Reference Unit Value</div><strong>${U.formatCurrency(l.unitPrice)}</strong> (no online payment)</div>
        </div>
        <div><strong>Notes:</strong> <span class="text-muted">${U.escapeHtml(l.notes || 'None')}</span></div>
      `,
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
    });
  }

  function openContactModal(listingId) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const l = state.marketplaceListings.find((x) => x.id === listingId);
    if (!l) return;

    U.openModal({
      title: `Contact Listing Organization — ${l.hospitalName}`,
      size: 'sm',
      bodyHtml: `
        <div class="alert alert-info">
          <span>Coordinate transfer directly with the listing hospital pharmacy. PRISM does not process financial payments.</span>
        </div>
        <p><strong>Product:</strong> ${U.escapeHtml(l.productName)} (<span class="mono">${U.escapeHtml(l.batchNumber)}</span>)</p>
        <p><strong>Contact Person:</strong> ${U.escapeHtml(l.contactName)}</p>
        <p><strong>Email:</strong> <a href="mailto:${U.escapeHtml(l.contactEmail)}">${U.escapeHtml(l.contactEmail)}</a></p>
        <p><strong>Phone:</strong> <span class="mono">${U.escapeHtml(l.contactPhone)}</span></p>
        <p><strong>Location:</strong> ${U.escapeHtml(l.location)}</p>
      `,
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
    });
  }

  function openTransferModal(listingId, user, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const l = state.marketplaceListings.find((x) => x.id === listingId);
    if (!l) return;

    const otherOrgs = state.organizations
      .filter((o) => o.type === 'Hospital' && o.id !== l.orgId)
      .map((o) => `<option value="${U.escapeHtml(o.name)}">${U.escapeHtml(o.name)} (${U.escapeHtml(o.city)})</option>`)
      .join('');

    U.openModal({
      title: `Record Inter-Hospital Transfer / Allocation — ${l.id}`,
      size: 'md',
      bodyHtml: `
        <p><strong>${U.escapeHtml(l.productName)}</strong> · Available on listing: <strong>${l.availableQuantity}</strong> units</p>
        <div class="form-group">
          <label class="form-label">Receiving Hospital / Clinic <span class="req">*</span></label>
          <select id="tOrgSel" class="form-select">
            ${otherOrgs}
            <option value="__CUSTOM__">Other Partner Facility...</option>
          </select>
          <input type="text" id="tOrgCustom" class="form-control hidden mt-1" placeholder="Enter receiving organization name" />
        </div>
        <div class="form-group">
          <label class="form-label">Quantity Transferred <span class="req">*</span></label>
          <input type="number" id="tQty" class="form-control" min="1" max="${l.availableQuantity}" value="${l.availableQuantity}" />
        </div>
        <div class="form-group">
          <label class="form-label">Transfer Notes</label>
          <input type="text" id="tNotes" class="form-control" placeholder="e.g., Cold-chain courier handoff completed" />
        </div>
      `,
      onRender: ({ body }) => {
        const sel = body.querySelector('#tOrgSel');
        const custom = body.querySelector('#tOrgCustom');
        sel.addEventListener('change', () => {
          custom.classList.toggle('hidden', sel.value !== '__CUSTOM__');
        });
      },
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Confirm Transfer',
          className: 'btn btn-primary',
          onClick: ({ body, close }) => {
            const sel = body.querySelector('#tOrgSel').value;
            const custom = body.querySelector('#tOrgCustom').value.trim();
            const toOrgName = sel === '__CUSTOM__' ? custom : sel;
            const qty = Number(body.querySelector('#tQty').value);
            const notes = body.querySelector('#tNotes').value.trim();

            if (!toOrgName || !qty || qty <= 0 || qty > l.availableQuantity) {
              U.showToast('Provide a valid receiving facility and quantity.', 'error');
              return;
            }

            const inv = state.inventory.find((i) => i.id === l.inventoryId);
            if (inv && qty > inv.quantity) {
              U.showToast(`Inventory stock (${inv.quantity}) is insufficient.`, 'error');
              return;
            }

            l.availableQuantity -= qty;
            l.status = l.availableQuantity === 0 ? 'Transferred' : 'Allocated';

            if (inv) {
              inv.quantity -= qty;
              if (inv.quantity === 0) inv.status = 'Returned & Redistributed';
              inv.history = inv.history || [];
              inv.history.unshift({
                timestamp: new Date().toISOString(),
                action: 'Marketplace Transfer',
                details: `${qty} units transferred to ${toOrgName}.`
              });
            }

            const recoveredValue = qty * (Number(l.unitPrice) || 0);
            const tx = {
              id: U.generateId('MTX'),
              listingId: l.id,
              inventoryId: l.inventoryId,
              fromOrgId: l.orgId,
              toOrgName,
              productName: l.productName,
              batchNumber: l.batchNumber,
              quantityTransferred: qty,
              unitPrice: l.unitPrice,
              recoveredValue,
              recordedBy: user.fullName,
              recordedAt: new Date().toISOString(),
              notes
            };
            state.marketplaceTransactions = state.marketplaceTransactions || [];
            state.marketplaceTransactions.unshift(tx);

            PRISM.Storage.saveState(state);
            PRISM.ExpiryEngine.refreshAll();
            PRISM.Storage.appendAuditLog({
              action: 'Marketplace Transfer Recorded',
              module: 'Marketplace',
              previousValue: `Listing Qty: ${l.availableQuantity + qty}`,
              newValue: `Transferred ${qty} to ${toOrgName} (Recovered: ${U.formatCurrency(recoveredValue)})`,
              relatedId: tx.id
            });
            PRISM.Storage.pushNotification({
              title: `Marketplace Transfer Completed: ${l.productName}`,
              message: `${qty} units transferred to ${toOrgName}. Recovered value: ${U.formatCurrency(recoveredValue)}.`,
              category: 'Marketplace',
              targetRole: 'All',
              relatedId: tx.id
            });

            U.showToast(`Transfer recorded (${U.formatCurrency(recoveredValue)} recovered).`, 'success');
            close();
            if (typeof onDone === 'function') onDone();
          }
        }
      ]
    });
  }

  function removeListing(listingId, onDone) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    const l = state.marketplaceListings.find((x) => x.id === listingId);
    if (!l) return;

    U.confirmDialog(`Remove marketplace listing ${l.id} (${l.productName})?`, () => {
      l.status = 'Removed';
      PRISM.Storage.saveState(state);
      PRISM.Storage.appendAuditLog({
        action: 'Marketplace Listing Removed',
        module: 'Marketplace',
        previousValue: 'Active',
        newValue: 'Removed',
        relatedId: l.id
      });
      U.showToast('Listing removed.', 'success');
      if (typeof onDone === 'function') onDone();
    }, 'Remove Listing');
  }

  PRISM.MarketplacePage = { initMarketplacePage };
})(window);
