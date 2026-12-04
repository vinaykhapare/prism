/* ==========================================================================
   PRISM — System Administration Console
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function initAdminPage() {
    const auth = PRISM.App.initShell({ moduleKey: 'admin', pageTitle: 'Platform Administration' });
    if (!auth || auth.unauthorized) return;

    const U = PRISM.Utils;
    let activeTab = 'ORGS';

    document.querySelectorAll('#adminTabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#adminTabs .tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    function render() {
      const state = PRISM.Storage.getState();

      const activeReturns = state.returnRequests.filter((r) => !['Redistributed', 'Rejected', 'Sent for Disposal'].includes(r.status)).length;
      const pendingDisp = state.disposalRequests.filter((d) => !['Closed', 'Rejected'].includes(d.status)).length;
      const completedDisp = state.disposalRequests.filter((d) => ['Completed', 'Closed'].includes(d.status)).length;

      document.getElementById('adminKpiGrid').innerHTML = `
        <div class="kpi-card"><div class="kpi-label">Organizations</div><div class="kpi-value">${state.organizations.length}</div><div class="kpi-sub">${state.organizations.filter((o) => o.status === 'Pending').length} pending approval</div></div>
        <div class="kpi-card kpi-teal"><div class="kpi-label">Registered Users</div><div class="kpi-value">${state.users.length}</div><div class="kpi-sub">${state.users.filter((u) => u.status === 'Active').length} active users</div></div>
        <div class="kpi-card kpi-info"><div class="kpi-label">Inventory Batches</div><div class="kpi-value">${state.inventory.length}</div><div class="kpi-sub">${activeReturns} active return(s)</div></div>
        <div class="kpi-card kpi-warning"><div class="kpi-label">Disposal Requests</div><div class="kpi-value">${pendingDisp} / ${completedDisp}</div><div class="kpi-sub">Pending / Completed</div></div>
      `;

      const container = document.getElementById('adminTabContent');
      if (activeTab === 'ORGS') renderOrgs(container, state);
      else if (activeTab === 'USERS') renderUsers(container, state);
      else if (activeTab === 'ROLES') renderRoles(container, state);
      else renderMasterData(container, state);
    }

    function renderOrgs(container, state) {
      container.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Org ID</th>
                <th>Name &amp; Type</th>
                <th>License No</th>
                <th>Contact</th>
                <th>Location</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${state.organizations.map((o) => `
                <tr>
                  <td class="mono">${U.escapeHtml(o.id)}</td>
                  <td><strong>${U.escapeHtml(o.name)}</strong><br><span class="text-muted" style="font-size:11.5px;">${U.escapeHtml(o.type)}</span></td>
                  <td class="mono">${U.escapeHtml(o.licenseNo)}</td>
                  <td style="font-size:12px;">${U.escapeHtml(o.email)}<br>${U.escapeHtml(o.phone)}</td>
                  <td>${U.escapeHtml(o.city)}</td>
                  <td>${U.statusBadge(o.status)}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="btn btn-sm btn-outline" data-org-view="${U.escapeHtml(o.id)}">View</button>
                      ${o.status !== 'Approved' ? `<button type="button" class="btn btn-sm btn-success" data-org-set="Approved" data-id="${U.escapeHtml(o.id)}">Approve</button>` : ''}
                      ${o.status === 'Pending' ? `<button type="button" class="btn btn-sm btn-danger" data-org-set="Rejected" data-id="${U.escapeHtml(o.id)}">Reject</button>` : ''}
                      ${o.status === 'Approved' && o.type !== 'Administrator' ? `<button type="button" class="btn btn-sm btn-warning" data-org-set="Suspended" data-id="${U.escapeHtml(o.id)}">Suspend</button>` : ''}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('[data-org-view]').forEach((b) => {
        b.addEventListener('click', () => {
          const o = state.organizations.find((x) => x.id === b.getAttribute('data-org-view'));
          if (!o) return;
          U.openModal({
            title: `Organization Details — ${o.name}`,
            size: 'sm',
            bodyHtml: `
              <p><strong>ID:</strong> <span class="mono">${U.escapeHtml(o.id)}</span></p>
              <p><strong>Type:</strong> ${U.escapeHtml(o.type)}</p>
              <p><strong>License:</strong> <span class="mono">${U.escapeHtml(o.licenseNo)}</span></p>
              <p><strong>Email:</strong> ${U.escapeHtml(o.email)}</p>
              <p><strong>Phone:</strong> ${U.escapeHtml(o.phone)}</p>
              <p><strong>Address:</strong> ${U.escapeHtml(o.address)}, ${U.escapeHtml(o.city)}</p>
              <p><strong>Status:</strong> ${U.statusBadge(o.status)}</p>
            `,
            buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
          });
        });
      });

      container.querySelectorAll('[data-org-set]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-id');
          const next = b.getAttribute('data-org-set');
          const org = state.organizations.find((x) => x.id === id);
          if (!org) return;
          const prev = org.status;
          org.status = next;
          PRISM.Storage.saveState(state);
          PRISM.Storage.appendAuditLog({
            action: `Organization ${next}`,
            module: 'Administration',
            previousValue: prev,
            newValue: `${org.name}: ${next}`,
            relatedId: org.id
          });
          U.showToast(`${org.name} status updated to ${next}.`, 'success');
          render();
        });
      });
    }

    function renderUsers(container, state) {
      const orgMap = {};
      state.organizations.forEach((o) => { orgMap[o.id] = o; });

      container.innerHTML = `
        <div class="flex-between mb-2">
          <span class="text-muted">Manage stakeholder user accounts and role assignments.</span>
          <button type="button" class="btn btn-primary" id="adminAddUserBtn">+ Add User</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>User ID</th>
                <th>Full Name &amp; Email</th>
                <th>Organization</th>
                <th>Designation</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${state.users.map((u) => {
                const org = orgMap[u.orgId];
                return `
                  <tr>
                    <td class="mono">${U.escapeHtml(u.id)}</td>
                    <td><strong>${U.escapeHtml(u.fullName)}</strong><br><span class="text-muted" style="font-size:11.5px;">${U.escapeHtml(u.email)}</span></td>
                    <td>${U.escapeHtml(org ? org.name : '—')}</td>
                    <td>${U.escapeHtml(u.designation)}</td>
                    <td><span class="badge badge-info">${U.escapeHtml(u.role)}</span></td>
                    <td>${U.statusBadge(u.status)}</td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="btn btn-sm btn-outline" data-uedit="${U.escapeHtml(u.id)}">Edit</button>
                        <button type="button" class="btn btn-sm ${u.status === 'Active' ? 'btn-warning' : 'btn-success'}" data-utoggle="${U.escapeHtml(u.id)}">
                          ${u.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelector('#adminAddUserBtn').addEventListener('click', () => openUserModal(null, state, render));
      container.querySelectorAll('[data-uedit]').forEach((b) => b.addEventListener('click', () => openUserModal(b.getAttribute('data-uedit'), state, render)));
      container.querySelectorAll('[data-utoggle]').forEach((b) => {
        b.addEventListener('click', () => {
          const u = state.users.find((x) => x.id === b.getAttribute('data-utoggle'));
          if (!u) return;
          u.status = u.status === 'Active' ? 'Suspended' : 'Active';
          PRISM.Storage.saveState(state);
          PRISM.Storage.appendAuditLog({
            action: 'User Status Toggled',
            module: 'Administration',
            previousValue: u.email,
            newValue: u.status,
            relatedId: u.id
          });
          U.showToast(`${u.fullName} is now ${u.status}.`, 'success');
          render();
        });
      });
    }

    function openUserModal(userId, state, onDone) {
      const existing = userId ? state.users.find((u) => u.id === userId) : null;
      const roles = Object.keys(state.rolePermissions || PRISM.DemoData.DEFAULT_ROLE_PERMISSIONS);
      const orgOpts = state.organizations.map((o) => `<option value="${U.escapeHtml(o.id)}" ${existing && existing.orgId === o.id ? 'selected' : ''}>${U.escapeHtml(o.name)} (${U.escapeHtml(o.type)})</option>`).join('');
      const roleOpts = roles.map((r) => `<option value="${U.escapeHtml(r)}" ${existing && existing.role === r ? 'selected' : ''}>${U.escapeHtml(r)}</option>`).join('');

      U.openModal({
        title: existing ? `Edit User — ${existing.fullName}` : 'Add New User',
        size: 'md',
        bodyHtml: `
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Full Name <span class="req">*</span></label>
              <input type="text" id="auName" class="form-control" value="${U.escapeHtml(existing ? existing.fullName : '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Email <span class="req">*</span></label>
              <input type="email" id="auEmail" class="form-control" value="${U.escapeHtml(existing ? existing.email : '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Mobile <span class="req">*</span></label>
              <input type="tel" id="auMobile" class="form-control" value="${U.escapeHtml(existing ? existing.mobile : '+91-98000-00000')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Designation <span class="req">*</span></label>
              <input type="text" id="auDesig" class="form-control" value="${U.escapeHtml(existing ? existing.designation : '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Organization <span class="req">*</span></label>
              <select id="auOrg" class="form-select">${orgOpts}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Role <span class="req">*</span></label>
              <select id="auRole" class="form-select">${roleOpts}</select>
            </div>
            ${!existing ? `
              <div class="form-group full-span">
                <label class="form-label">Initial Demo Password <span class="req">*</span></label>
                <input type="password" id="auPass" class="form-control" value="Prism@123" />
              </div>
            ` : ''}
          </div>
        `,
        buttons: [
          { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
          {
            label: existing ? 'Save User' : 'Create User',
            className: 'btn btn-primary',
            onClick: ({ body, close }) => {
              const fullName = body.querySelector('#auName').value.trim();
              const email = body.querySelector('#auEmail').value.trim().toLowerCase();
              const mobile = body.querySelector('#auMobile').value.trim();
              const designation = body.querySelector('#auDesig').value.trim();
              const orgId = body.querySelector('#auOrg').value;
              const role = body.querySelector('#auRole').value;

              if (!fullName || !U.isValidEmail(email) || !designation) {
                U.showToast('Valid name, email, and designation are required.', 'error');
                return;
              }
              if (existing) {
                Object.assign(existing, { fullName, email, mobile, designation, orgId, role });
                PRISM.Storage.saveState(state);
                PRISM.Storage.appendAuditLog({
                  action: 'User Updated',
                  module: 'Administration',
                  previousValue: existing.id,
                  newValue: `${fullName} (${role})`,
                  relatedId: existing.id
                });
                U.showToast('User updated.', 'success');
              } else {
                const pass = body.querySelector('#auPass').value;
                if (!pass || pass.length < 6) {
                  U.showToast('Password must be at least 6 characters.', 'error');
                  return;
                }
                if (state.users.some((u) => u.email.toLowerCase() === email)) {
                  U.showToast('Email already exists.', 'error');
                  return;
                }
                const id = U.generateId('USR');
                const salt = 'SALT_' + id;
                state.users.push({
                  id, fullName, email, mobile, orgId, designation, role,
                  status: 'Active',
                  salt,
                  passwordHash: U.hashPassword(pass, salt),
                  createdAt: U.toISODate()
                });
                PRISM.Storage.saveState(state);
                PRISM.Storage.appendAuditLog({
                  action: 'User Created by Admin',
                  module: 'Administration',
                  previousValue: '—',
                  newValue: `${email} (${role})`,
                  relatedId: id
                });
                U.showToast('User created.', 'success');
              }
              close();
              onDone();
            }
          }
        ]
      });
    }

    function renderRoles(container, state) {
      const allModules = ['dashboard', 'inventory', 'expiry', 'returns', 'marketplace', 'damage', 'quarantine', 'disposal', 'manufacturer', 'disposal-agency', 'analytics', 'compliance', 'admin'];
      const perms = state.rolePermissions || {};

      container.innerHTML = `
        <div class="alert alert-info">
          <span>Configure which modules each demo role can access. Changes take effect immediately across sidebar navigation and page guards.</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Category</th>
                <th>Accessible Modules</th>
                <th>Action Flags</th>
              </tr>
            </thead>
            <tbody>
              ${Object.keys(perms).map((roleName) => {
                const cfg = perms[roleName];
                const modCheckboxes = allModules.map((m) => `
                  <label class="checkbox-inline" style="margin-right:8px;font-size:12px;">
                    <input type="checkbox" data-role-mod="${U.escapeHtml(roleName)}" value="${U.escapeHtml(m)}" ${cfg.modules.includes(m) ? 'checked' : ''} ${(roleName === 'System Administrator' || m === 'admin') ? 'disabled' : ''} />
                    ${U.escapeHtml(m)}
                  </label>
                `).join('');
                return `
                  <tr>
                    <td><strong>${U.escapeHtml(roleName)}</strong></td>
                    <td>${U.escapeHtml(cfg.category)}</td>
                    <td><div style="display:flex;flex-wrap:wrap;gap:4px;">${modCheckboxes}</div></td>
                    <td class="mono" style="font-size:11.5px;">${U.escapeHtml((cfg.actions || []).join(', '))}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('[data-role-mod]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const role = cb.getAttribute('data-role-mod');
          const mod = cb.value;
          const mods = state.rolePermissions[role].modules;
          if (cb.checked && !mods.includes(mod)) mods.push(mod);
          if (!cb.checked) state.rolePermissions[role].modules = mods.filter((x) => x !== mod);
          PRISM.Storage.saveState(state);
          PRISM.Storage.appendAuditLog({
            action: 'Role Permissions Updated',
            module: 'Administration',
            previousValue: role,
            newValue: `${mod}: ${cb.checked ? 'Granted' : 'Revoked'}`,
            relatedId: role
          });
          U.showToast(`Updated module access for ${role}.`, 'success');
        });
      });
    }

    function renderMasterData(container, state) {
      const mdKeys = [
        { key: 'medicineCategories', label: 'Medicine Categories' },
        { key: 'manufacturers', label: 'Manufacturers' },
        { key: 'storageLocations', label: 'Storage Locations' },
        { key: 'damageTypes', label: 'Damage Types' },
        { key: 'wasteCategories', label: 'Waste Categories' },
        { key: 'disposalMethods', label: 'Disposal Methods' },
        { key: 'organizationTypes', label: 'Organization Types' }
      ];

      container.innerHTML = `<div class="grid-2">${mdKeys.map((cfg) => {
        const list = state.masterData[cfg.key] || [];
        return `
          <div class="card">
            <div class="card-header">
              <h4 class="card-title">${U.escapeHtml(cfg.label)}</h4>
              <span class="badge badge-neutral">${list.length}</span>
            </div>
            <div class="card-body">
              <div class="flex-gap mb-2">
                <input type="text" class="form-control" style="flex:1;" placeholder="Add new item..." data-md-input="${U.escapeHtml(cfg.key)}" />
                <button type="button" class="btn btn-sm btn-primary" data-md-add="${U.escapeHtml(cfg.key)}">Add</button>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${list.map((val, idx) => `
                  <span class="badge badge-info" style="padding:5px 10px;">
                    ${U.escapeHtml(val)}
                    <button type="button" data-md-del="${U.escapeHtml(cfg.key)}" data-idx="${idx}" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;margin-left:4px;">×</button>
                  </span>
                `).join('')}
              </div>
            </div>
          </div>
        `;
      }).join('')}</div>`;

      container.querySelectorAll('[data-md-add]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-md-add');
          const input = container.querySelector(`[data-md-input="${key}"]`);
          const val = input.value.trim();
          if (!val) return;
          if (!state.masterData[key].includes(val)) {
            state.masterData[key].push(val);
            PRISM.Storage.saveState(state);
            PRISM.Storage.appendAuditLog({
              action: 'Master Data Added',
              module: 'Administration',
              previousValue: key,
              newValue: val,
              relatedId: key
            });
            U.showToast(`Added "${val}" to ${key}.`, 'success');
            render();
          }
        });
      });

      container.querySelectorAll('[data-md-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-md-del');
          const idx = Number(btn.getAttribute('data-idx'));
          const removed = state.masterData[key][idx];
          state.masterData[key].splice(idx, 1);
          PRISM.Storage.saveState(state);
          PRISM.Storage.appendAuditLog({
            action: 'Master Data Removed',
            module: 'Administration',
            previousValue: removed,
            newValue: 'Removed',
            relatedId: key
          });
          render();
        });
      });
    }

    render();
  }

  PRISM.AdminPage = { initAdminPage };
})(window);
