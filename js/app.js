/* ==========================================================================
   PRISM — Shared Application Shell, Navigation, Data Governance & Boot
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  const NAV_ITEMS = [
    { section: 'Core Workspace', key: 'dashboard', label: 'Dashboard', href: 'dashboard.html', icon: '📊' },
    { section: 'Hospital & Stock', key: 'inventory', label: 'Inventory', href: 'inventory.html', icon: '💊' },
    { section: 'Hospital & Stock', key: 'expiry', label: 'Expiry Monitoring', href: 'expiry-monitoring.html', icon: '⏳' },
    { section: 'Hospital & Stock', key: 'returns', label: 'Manufacturer Returns', href: 'returns.html', icon: '↩️' },
    { section: 'Hospital & Stock', key: 'marketplace', label: 'Marketplace', href: 'marketplace.html', icon: '🏥' },
    { section: 'Safety & Disposal', key: 'damage', label: 'Damage Reports', href: 'damage-management.html', icon: '⚠️' },
    { section: 'Safety & Disposal', key: 'quarantine', label: 'Quarantine (48h)', href: 'quarantine.html', icon: '🚧' },
    { section: 'Safety & Disposal', key: 'disposal', label: 'Disposal & Certs', href: 'disposal.html', icon: '♻️' },
    { section: 'Partner Portals', key: 'manufacturer', label: 'Manufacturer Portal', href: 'manufacturer.html', icon: '🏭' },
    { section: 'Partner Portals', key: 'disposal-agency', label: 'Disposal Agency Portal', href: 'disposal-agency.html', icon: '🚛' },
    { section: 'Governance', key: 'analytics', label: 'Financial Analytics', href: 'analytics.html', icon: '📈' },
    { section: 'Governance', key: 'compliance', label: 'Compliance & Audit', href: 'compliance.html', icon: '📜' },
    { section: 'Governance', key: 'admin', label: 'Administration', href: 'admin.html', icon: '⚙️' }
  ];

  function updateNotificationBadge() {
    const badge = document.getElementById('prismNotifBadge');
    if (!badge) return;
    const count = PRISM.Notifications.getUnreadCount();
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('hidden', count === 0);
  }

  function openDataManagementModal() {
    const U = PRISM.Utils;
    U.openModal({
      title: 'Browser Storage & Demo Data Governance',
      size: 'md',
      bodyHtml: `
        <div class="alert alert-info">
          <span>All PRISM state is stored locally in your browser's <code>localStorage</code> and <code>IndexedDB</code>. No external server or database is connected.</span>
        </div>
        <div class="form-group">
          <label class="form-label">Export Complete Application State (JSON)</label>
          <button type="button" class="btn btn-primary" id="dmExportBtn">Export JSON Backup</button>
        </div>
        <hr style="border:none;border-top:1px solid #DCE3EC;margin:14px 0;">
        <div class="form-group">
          <label class="form-label">Import PRISM State from JSON File</label>
          <input type="file" id="dmImportInput" accept=".json,application/json" class="form-control" />
          <span class="form-hint">JSON schema is validated before replacing existing localStorage data.</span>
        </div>
        <hr style="border:none;border-top:1px solid #DCE3EC;margin:14px 0;">
        <div class="form-group">
          <label class="form-label">Reset Demonstration Dataset</label>
          <button type="button" class="btn btn-danger" id="dmResetBtn">Reset All Demo Data to Defaults</button>
        </div>
      `,
      onRender: ({ body, close }) => {
        body.querySelector('#dmExportBtn').addEventListener('click', () => {
          PRISM.Storage.exportJSON();
          U.showToast('JSON backup exported.', 'success');
        });
        body.querySelector('#dmImportInput').addEventListener('change', (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const res = PRISM.Storage.importJSON(reader.result);
            if (res.ok) {
              U.showToast('Application data imported successfully. Reloading...', 'success');
              close();
              setTimeout(() => global.location.reload(), 600);
            } else {
              U.showToast(res.error || 'Import failed.', 'error');
            }
          };
          reader.readAsText(file);
        });
        body.querySelector('#dmResetBtn').addEventListener('click', () => {
          U.confirmDialog('Reset all inventory, requests, logs, and demo records back to initial defaults?', () => {
            PRISM.Storage.resetDemoData();
            U.showToast('Demo data reset complete. Reloading...', 'success');
            close();
            setTimeout(() => global.location.reload(), 600);
          }, 'Confirm Data Reset');
        });
      },
      buttons: [{ label: 'Close', className: 'btn btn-outline', onClick: ({ close }) => close() }]
    });
  }

  function initShell(options) {
    const opts = options || {};
    const U = PRISM.Utils;

    PRISM.Storage.init();
    PRISM.ExpiryEngine.refreshAll();

    const authResult = PRISM.Auth.requirePageAuth(opts.moduleKey);
    if (!authResult) return null; // Redirecting to login.html

    const user = authResult.user;
    const shell = document.getElementById('appShell');
    if (!shell) return authResult;

    const currentPage = opts.pageTitle || 'Dashboard';
    const roleCfg = PRISM.Auth.getRoleConfig(user.role);
    const allowedModules = user.role === 'System Administrator'
      ? NAV_ITEMS.map((i) => i.key)
      : (roleCfg.modules || ['dashboard']);

    // Group visible nav items by section
    const sections = [];
    const sectionMap = {};
    NAV_ITEMS.forEach((item) => {
      if (!allowedModules.includes(item.key)) return;
      if (!sectionMap[item.section]) {
        sectionMap[item.section] = [];
        sections.push({ name: item.section, items: sectionMap[item.section] });
      }
      sectionMap[item.section].push(item);
    });

    const navHtml = sections.map((sec) => `
      <div class="nav-section-title">${U.escapeHtml(sec.name)}</div>
      ${sec.items.map((item) => `
        <a href="${U.escapeHtml(item.href)}" class="nav-link ${item.key === opts.moduleKey ? 'active' : ''}">
          <span class="nav-icon" aria-hidden="true">${item.icon}</span>
          <span class="nav-label">${U.escapeHtml(item.label)}</span>
        </a>
      `).join('')}
    `).join('');

    const initials = user.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');

    const mainContentEl = document.getElementById('pageContent');
    const preservedContent = mainContentEl ? mainContentEl.innerHTML : '';

    shell.innerHTML = `
      <aside class="sidebar no-print" id="prismSidebar">
        <div class="sidebar-brand">
          <img src="assets/images/prism-logo.svg" alt="PRISM" />
          <div class="sidebar-brand-text">
            <div class="sidebar-brand-title">PRISM</div>
            <div class="sidebar-brand-sub">LSHCPS · Expiry &amp; Disposal</div>
          </div>
        </div>
        <nav class="sidebar-nav" aria-label="Primary Navigation">
          ${navHtml}
        </nav>
        <div class="sidebar-footer">
          <div class="sidebar-footer-info">
            <div><strong>${U.escapeHtml(user.orgName)}</strong></div>
            <div style="opacity:0.8;">Frontend Demo · LocalStorage</div>
          </div>
        </div>
      </aside>
      <div class="main-wrap">
        <header class="topbar no-print">
          <div class="topbar-left">
            <button type="button" class="sidebar-toggle-btn" id="sidebarToggleBtn" title="Toggle navigation">☰</button>
            <nav class="breadcrumb" aria-label="Breadcrumb">
              <a href="${U.escapeHtml(roleCfg.home || 'dashboard.html')}">PRISM</a>
              <span>/</span>
              <strong>${U.escapeHtml(currentPage)}</strong>
            </nav>
          </div>
          <div class="topbar-right">
            <button type="button" class="btn btn-sm btn-outline" id="openDataGovBtn" title="Export, Import, or Reset Demo Data">💾 Data</button>
            <button type="button" class="icon-btn" id="notifTriggerBtn" title="Notifications" aria-label="Notifications">
              🔔
              <span class="icon-btn-badge hidden" id="prismNotifBadge">0</span>
            </button>
            <button type="button" class="profile-trigger" id="profileMenuBtn">
              <span class="avatar-circle">${U.escapeHtml(initials || 'PR')}</span>
              <span class="profile-meta">
                <span class="profile-name">${U.escapeHtml(user.fullName)}</span><br />
                <span class="profile-role">${U.escapeHtml(user.role)}</span>
              </span>
              <span style="font-size:11px;color:#64748B;">▾</span>
            </button>
            <div class="dropdown-panel profile-menu hidden" id="profileDropdown">
              <div class="dropdown-header">
                <div>
                  <div>${U.escapeHtml(user.fullName)}</div>
                  <div class="text-muted" style="font-weight:400;font-size:11.5px;">${U.escapeHtml(user.email)}</div>
                </div>
              </div>
              <div style="padding:8px 14px;font-size:12px;color:#475569;border-bottom:1px solid #DCE3EC;">
                <div><strong>Org:</strong> ${U.escapeHtml(user.orgName)}</div>
                <div><strong>Role:</strong> ${U.escapeHtml(user.role)}</div>
              </div>
              <button type="button" class="menu-action" id="menuGoLanding">🏠 Landing Page</button>
              <button type="button" class="menu-action" id="menuSwitchAccount">🔁 Switch Demo Role</button>
              <button type="button" class="menu-action" id="menuDataGov">💾 Export / Import / Reset</button>
              <button type="button" class="menu-action" id="menuLogoutBtn" style="color:#B91C1C;font-weight:600;">🚪 Sign Out</button>
            </div>
          </div>
        </header>
        <div class="sim-banner no-print">
          <span><strong>Simulated Frontend Demo:</strong> Workflows, role checks, and disposal certificates run locally in browser storage without a backend server or legal regulatory integration.</span>
          <span class="mono" style="font-size:11.5px;">Role: ${U.escapeHtml(user.role)}</span>
        </div>
        <main class="main-content" id="pageContent"></main>
      </div>
    `;

    const newPageContent = document.getElementById('pageContent');
    if (authResult.unauthorized) {
      newPageContent.innerHTML = `
        <div class="card">
          <div class="card-body">
            <div class="alert alert-danger">
              <div>
                <strong>Access Restricted (Demo Role Check):</strong> Your current role (<strong>${U.escapeHtml(user.role)}</strong>) does not have permission to view <strong>${U.escapeHtml(currentPage)}</strong>.
              </div>
            </div>
            <a href="${U.escapeHtml(roleCfg.home || 'dashboard.html')}" class="btn btn-primary">Return to My Dashboard</a>
          </div>
        </div>
      `;
    } else {
      newPageContent.innerHTML = preservedContent;
    }

    // Wire shell interactions
    const toggleBtn = document.getElementById('sidebarToggleBtn');
    toggleBtn.addEventListener('click', () => {
      if (global.innerWidth <= 860) {
        shell.classList.toggle('mobile-nav-open');
      } else {
        shell.classList.toggle('sidebar-collapsed');
      }
    });

    const notifBtn = document.getElementById('notifTriggerBtn');
    notifBtn.addEventListener('click', () => {
      PRISM.Notifications.openNotificationsModal();
    });

    const dataGovBtn = document.getElementById('openDataGovBtn');
    dataGovBtn.addEventListener('click', openDataManagementModal);

    const profileBtn = document.getElementById('profileMenuBtn');
    const profileDropdown = document.getElementById('profileDropdown');
    profileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      profileDropdown.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!profileDropdown.contains(e.target) && e.target !== profileBtn) {
        profileDropdown.classList.add('hidden');
      }
    });

    document.getElementById('menuGoLanding').addEventListener('click', () => {
      global.location.href = 'index.html';
    });
    document.getElementById('menuSwitchAccount').addEventListener('click', () => {
      PRISM.Storage.clearSession();
      global.location.href = 'login.html';
    });
    document.getElementById('menuDataGov').addEventListener('click', () => {
      profileDropdown.classList.add('hidden');
      openDataManagementModal();
    });
    document.getElementById('menuLogoutBtn').addEventListener('click', () => {
      PRISM.Auth.logout();
    });

    updateNotificationBadge();
    return authResult;
  }

  PRISM.App = {
    initShell,
    updateNotificationBadge,
    openDataManagementModal
  };
})(window);
