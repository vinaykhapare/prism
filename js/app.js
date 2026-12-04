/* ==========================================================================
   PRISM — Shared Application Shell, Role-Based Navigation, Footer & Boot
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  const NAV_ITEMS = [
    { section: 'Core Workspace', key: 'dashboard', label: 'Dashboard', href: 'dashboard.html', icon: 'dashboard' },
    { section: 'Inventory & Stock', key: 'inventory', label: 'Inventory', href: 'inventory.html', icon: 'inventory' },
    { section: 'Inventory & Stock', key: 'expiry', label: 'Expiry Monitoring', href: 'expiry-monitoring.html', icon: 'expiry' },
    { section: 'Inventory & Stock', key: 'returns', label: 'Manufacturer Returns', href: 'returns.html', icon: 'returns' },
    { section: 'Inventory & Stock', key: 'marketplace', label: 'Marketplace', href: 'marketplace.html', icon: 'marketplace' },
    { section: 'Safety & Disposal', key: 'damage', label: 'Damage Reports', href: 'damage-management.html', icon: 'damage' },
    { section: 'Safety & Disposal', key: 'quarantine', label: 'Quarantine (48h)', href: 'quarantine.html', icon: 'quarantine' },
    { section: 'Safety & Disposal', key: 'disposal', label: 'Disposal & Certs', href: 'disposal.html', icon: 'disposal' },
    { section: 'Partner Portals', key: 'manufacturer', label: 'Manufacturer Portal', href: 'manufacturer.html', icon: 'manufacturer' },
    { section: 'Partner Portals', key: 'disposal-agency', label: 'Disposal Agency Portal', href: 'disposal-agency.html', icon: 'disposal-agency' },
    { section: 'Analytics & Audit', key: 'analytics', label: 'Financial Analytics', href: 'analytics.html', icon: 'analytics' },
    { section: 'Analytics & Audit', key: 'compliance', label: 'Compliance & Audit', href: 'compliance.html', icon: 'compliance' },
    { section: 'System Administration', key: 'admin', label: 'Administration', href: 'admin.html', icon: 'admin', adminOnly: true }
  ];

  function resolveSectionLabel(item, user) {
    if (user.orgType === 'Manufacturer') {
      if (item.key === 'manufacturer' || item.key === 'returns') return 'Manufacturer Operations';
    } else if (user.orgType === 'Disposal Agency') {
      if (item.key === 'disposal-agency' || item.key === 'disposal') return 'Disposal Operations';
    }
    return item.section;
  }

  function getSidebarSectionsForUser(user) {
    const sections = [];
    const sectionMap = {};

    NAV_ITEMS.forEach((item) => {
      if (item.adminOnly && user.role !== 'System Administrator') return;
      if (user.role === 'System Administrator' && item.key !== 'dashboard' && item.key !== 'admin') return;
      if (!PRISM.Auth.canAccessModule(item.key, user)) return;

      const secName = resolveSectionLabel(item, user);
      if (!sectionMap[secName]) {
        sectionMap[secName] = [];
        sections.push({ name: secName, items: sectionMap[secName] });
      }
      sectionMap[secName].push(item);
    });

    return sections;
  }

  function updateNotificationBadge() {
    const badge = document.getElementById('prismNotifBadge');
    if (!badge) return;
    const count = PRISM.Notifications.getUnreadCount();
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('hidden', count === 0);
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
    const roleCfg = PRISM.Auth.getRoleConfig(user.role);
    const homeHref = PRISM.Auth.getHomePageForUser(user);

    if (authResult.unauthorized) {
      if (shell) {
        shell.innerHTML = `
          <div class="main-wrap" style="margin-left:0;">
            <main class="main-content" id="pageContent">
              <div class="card">
                <div class="card-body">
                  <div class="alert alert-danger">
                    <div>
                      <strong>Access Restricted:</strong> Your current role (<strong>${U.escapeHtml(user.role)}</strong>) does not have permission to view <strong>${U.escapeHtml(opts.pageTitle || 'this page')}</strong>. Redirecting to your authorized workspace...
                    </div>
                  </div>
                  <a href="${U.escapeHtml(homeHref)}" class="btn btn-primary">Return to My Dashboard</a>
                </div>
              </div>
            </main>
            ${U.getFooterHtml()}
          </div>
        `;
      }
      return authResult;
    }

    if (!shell) return authResult;

    const currentPage = opts.pageTitle || 'Dashboard';
    const sections = getSidebarSectionsForUser(user);

    const navHtml = sections.map((sec) => `
      <div class="nav-section-title">${U.escapeHtml(sec.name)}</div>
      ${sec.items.map((item) => `
        <a href="${U.escapeHtml(item.href)}" class="nav-link ${item.key === opts.moduleKey ? 'active' : ''}">
          <span class="nav-icon" aria-hidden="true">${U.icon(item.icon)}</span>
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
            <div>${U.escapeHtml(user.role)}</div>
          </div>
        </div>
      </aside>
      <div class="main-wrap">
        <header class="topbar no-print">
          <div class="topbar-left">
            <button type="button" class="sidebar-toggle-btn" id="sidebarToggleBtn" title="Toggle navigation" aria-label="Toggle navigation">
              ${U.icon('menu')}
            </button>
            <nav class="breadcrumb" aria-label="Breadcrumb">
              <a href="${U.escapeHtml(homeHref)}">PRISM</a>
              <span>/</span>
              <strong>${U.escapeHtml(currentPage)}</strong>
            </nav>
          </div>
          <div class="topbar-right">
            <button type="button" class="icon-btn" id="notifTriggerBtn" title="Notifications" aria-label="Notifications">
              ${U.icon('bell')}
              <span class="icon-btn-badge hidden" id="prismNotifBadge">0</span>
            </button>
            <button type="button" class="profile-trigger" id="profileMenuBtn">
              <span class="avatar-circle">${U.escapeHtml(initials || 'PR')}</span>
              <span class="profile-meta">
                <span class="profile-name">${U.escapeHtml(user.fullName)}</span><br />
                <span class="profile-role">${U.escapeHtml(user.role)}</span>
              </span>
              <span aria-hidden="true">${U.icon('chevron-down', 'icon-sm')}</span>
            </button>
            <div class="dropdown-panel profile-menu hidden" id="profileDropdown">
              <div class="dropdown-header">
                <div>
                  <div>${U.escapeHtml(user.fullName)}</div>
                  <div class="text-muted" style="font-weight:400;font-size:11.5px;">${U.escapeHtml(user.email)}</div>
                </div>
              </div>
              <div class="dropdown-meta">
                <div><strong>Org:</strong> ${U.escapeHtml(user.orgName)}</div>
                <div><strong>Role:</strong> ${U.escapeHtml(user.role)}</div>
              </div>
              <button type="button" class="menu-action" id="menuGoLanding">${U.icon('home', 'icon-sm')}<span>Landing Page</span></button>
              <button type="button" class="menu-action" id="menuSwitchAccount">${U.icon('switch', 'icon-sm')}<span>Switch Demo Role</span></button>
              <button type="button" class="menu-action menu-action-danger" id="menuLogoutBtn">${U.icon('logout', 'icon-sm')}<span>Sign Out</span></button>
            </div>
          </div>
        </header>
        <div class="sim-banner no-print">
          <span><strong>Simulated Frontend Demo:</strong> Workflows, role checks, and disposal certificates run locally in browser storage without a backend server.</span>
          <span class="mono" style="font-size:11.5px;">Role: ${U.escapeHtml(user.role)}</span>
        </div>
        <main class="main-content" id="pageContent"></main>
        ${U.getFooterHtml()}
      </div>
    `;

    const newPageContent = document.getElementById('pageContent');
    newPageContent.innerHTML = preservedContent;

    // Show notice if redirected from an unauthorized direct URL access
    const params = new URLSearchParams(global.location.search);
    const deniedModule = params.get('denied');
    if (deniedModule) {
      U.showToast(`Access restricted: "${deniedModule}" is not available for role ${user.role}.`, 'warning');
      if (global.history && typeof global.history.replaceState === 'function') {
        params.delete('denied');
        const nextQs = params.toString();
        const nextUrl = global.location.pathname + (nextQs ? '?' + nextQs : '');
        global.history.replaceState({}, '', nextUrl);
      }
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

    const profileBtn = document.getElementById('profileMenuBtn');
    const profileDropdown = document.getElementById('profileDropdown');
    profileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      profileDropdown.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!profileDropdown.contains(e.target) && !profileBtn.contains(e.target)) {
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
    document.getElementById('menuLogoutBtn').addEventListener('click', () => {
      PRISM.Auth.logout();
    });

    updateNotificationBadge();
    return authResult;
  }

  PRISM.App = {
    NAV_ITEMS,
    getSidebarSectionsForUser,
    initShell,
    updateNotificationBadge
  };
})(window);
