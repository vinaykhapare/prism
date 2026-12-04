/* ==========================================================================
   PRISM — Simulated Client-Side Authentication & Role Access Control
   NOTE: Client-side authentication & role checks are strictly for frontend
   demonstration only and do NOT represent production-grade security.
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  const PAGE_MODULE_MAP = {
    'dashboard.html': 'dashboard',
    'inventory.html': 'inventory',
    'expiry-monitoring.html': 'expiry',
    'returns.html': 'returns',
    'marketplace.html': 'marketplace',
    'damage-management.html': 'damage',
    'quarantine.html': 'quarantine',
    'disposal.html': 'disposal',
    'manufacturer.html': 'manufacturer',
    'disposal-agency.html': 'disposal-agency',
    'analytics.html': 'analytics',
    'compliance.html': 'compliance',
    'admin.html': 'admin'
  };

  function resolveModuleKeyFromLocation() {
    const path = (global.location && global.location.pathname) || '';
    const file = path.split('/').pop().toLowerCase();
    return PAGE_MODULE_MAP[file] || null;
  }

  function getCurrentUser() {
    const sess = PRISM.Storage.getSession();
    if (!sess || !sess.userId) return null;
    const state = PRISM.Storage.getState();
    const user = state.users.find((u) => u.id === sess.userId);
    if (!user || user.status !== 'Active') {
      PRISM.Storage.clearSession();
      return null;
    }
    const org = state.organizations.find((o) => o.id === user.orgId);
    return Object.assign({}, user, {
      orgName: org ? org.name : sess.orgName,
      orgType: org ? org.type : sess.orgType
    });
  }

  function getRoleConfig(roleName) {
    const state = PRISM.Storage.getState();
    const perms = state.rolePermissions || PRISM.DemoData.DEFAULT_ROLE_PERMISSIONS;
    return perms[roleName] || { category: 'Hospital', home: 'dashboard.html', modules: ['dashboard'], actions: [] };
  }

  function canAccessModule(moduleKey, user) {
    const u = user || getCurrentUser();
    if (!u) return false;
    if (moduleKey === 'admin') {
      return u.role === 'System Administrator';
    }
    if (u.role === 'System Administrator') {
      return moduleKey === 'dashboard' || moduleKey === 'admin';
    }
    const cfg = getRoleConfig(u.role);
    return Array.isArray(cfg.modules) && cfg.modules.includes(moduleKey);
  }

  function getHomePageForUser(user) {
    const u = user || getCurrentUser();
    if (!u) return 'login.html';
    const cfg = getRoleConfig(u.role);
    const home = cfg.home || 'dashboard.html';
    const homeModule = PAGE_MODULE_MAP[home] || 'dashboard';
    return canAccessModule(homeModule, u) ? home : 'dashboard.html';
  }

  function canPerform(actionKey, user) {
    const u = user || getCurrentUser();
    if (!u) return false;
    if (u.role === 'System Administrator') return true;
    const cfg = getRoleConfig(u.role);
    if (!Array.isArray(cfg.actions)) return false;
    return cfg.actions.includes('*') || cfg.actions.includes(actionKey);
  }

  function login(email, password, selectedRole) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.init();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!U.isValidEmail(cleanEmail)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (!password) {
      return { ok: false, error: 'Password is required.' };
    }
    const user = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      return { ok: false, error: 'No account found with that email address.' };
    }
    if (selectedRole && user.role !== selectedRole) {
      return { ok: false, error: `Selected role (${selectedRole}) does not match this account's assigned role (${user.role}).` };
    }
    if (user.status !== 'Active') {
      return { ok: false, error: `Account is currently ${user.status}. Please contact a System Administrator.` };
    }
    const org = state.organizations.find((o) => o.id === user.orgId);
    if (org && org.status !== 'Approved') {
      return { ok: false, error: `Organization "${org.name}" is ${org.status} and awaiting administrator approval.` };
    }
    const candidateHash = U.hashPassword(password, user.salt);
    if (candidateHash !== user.passwordHash) {
      return { ok: false, error: 'Incorrect password.' };
    }

    const roleCfg = getRoleConfig(user.role);
    const session = {
      userId: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      orgId: user.orgId,
      orgName: org ? org.name : 'Organization',
      orgType: org ? org.type : roleCfg.category,
      loggedInAt: new Date().toISOString()
    };
    PRISM.Storage.setSession(session);
    PRISM.Storage.appendAuditLog({
      user: user.fullName,
      organization: session.orgName,
      action: 'Demo Login',
      module: 'Authentication',
      previousValue: 'Signed Out',
      newValue: `${user.role} Session Started`,
      relatedId: user.id
    });

    return { ok: true, session, redirectTo: roleCfg.home || 'dashboard.html' };
  }

  function logout() {
    const user = getCurrentUser();
    if (user) {
      PRISM.Storage.appendAuditLog({
        user: user.fullName,
        organization: user.orgName,
        action: 'Logout',
        module: 'Authentication',
        previousValue: 'Active Session',
        newValue: 'Signed Out',
        relatedId: user.id
      });
    }
    PRISM.Storage.clearSession();
    global.location.href = 'login.html';
  }

  function registerOrganization(payload) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.init();
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    if (!payload.name || payload.name.trim().length < 3) {
      return { ok: false, error: 'Organization name must be at least 3 characters.' };
    }
    if (!U.isValidEmail(cleanEmail)) {
      return { ok: false, error: 'Valid organization contact email is required.' };
    }
    if (!U.isValidPhone(payload.phone)) {
      return { ok: false, error: 'Valid contact phone number is required.' };
    }
    const dup = state.organizations.some(
      (o) => o.name.toLowerCase() === payload.name.trim().toLowerCase() || o.email.toLowerCase() === cleanEmail
    );
    if (dup) {
      return { ok: false, error: 'An organization with this name or email already exists.' };
    }
    const org = {
      id: U.generateId('ORG'),
      name: payload.name.trim(),
      type: payload.type || 'Hospital',
      licenseNo: String(payload.licenseNo || '').trim() || 'DEMO-LIC-' + Math.floor(1000 + Math.random() * 9000),
      email: cleanEmail,
      phone: payload.phone.trim(),
      address: String(payload.address || '').trim(),
      city: String(payload.city || '').trim(),
      status: 'Approved', // Auto-approved for smooth standalone demo, Admin can suspend/manage
      createdAt: U.toISODate()
    };
    state.organizations.push(org);
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      user: payload.name.trim(),
      organization: org.name,
      action: 'Organization Registered',
      module: 'Authentication',
      previousValue: '—',
      newValue: `${org.name} (${org.type})`,
      relatedId: org.id
    });
    return { ok: true, organization: org };
  }

  function registerUser(payload) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.init();
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    if (!payload.fullName || payload.fullName.trim().length < 2) {
      return { ok: false, error: 'Full Name is required.' };
    }
    if (!U.isValidEmail(cleanEmail)) {
      return { ok: false, error: 'Valid email address is required.' };
    }
    if (!U.isValidPhone(payload.mobile)) {
      return { ok: false, error: 'Valid mobile number is required.' };
    }
    if (!payload.password || payload.password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    if (payload.password !== payload.confirmPassword) {
      return { ok: false, error: 'Passwords do not match.' };
    }
    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }

    let org = state.organizations.find(
      (o) => o.id === payload.orgId || o.name.toLowerCase() === String(payload.orgName || '').trim().toLowerCase()
    );
    if (!org) {
      org = {
        id: U.generateId('ORG'),
        name: String(payload.orgName || 'Registered Organization').trim(),
        type: payload.orgType || 'Hospital',
        licenseNo: 'DEMO-REG-' + Math.floor(1000 + Math.random() * 9000),
        email: cleanEmail,
        phone: payload.mobile.trim(),
        address: 'Registered via Portal',
        city: 'India',
        status: 'Approved',
        createdAt: U.toISODate()
      };
      state.organizations.push(org);
    }

    const userId = U.generateId('USR');
    const salt = 'SALT_' + userId;
    const role = payload.role || defaultRoleForOrgType(org.type);
    const newUser = {
      id: userId,
      fullName: payload.fullName.trim(),
      email: cleanEmail,
      mobile: payload.mobile.trim(),
      orgId: org.id,
      designation: String(payload.designation || role).trim(),
      role,
      status: 'Active',
      salt,
      passwordHash: U.hashPassword(payload.password, salt),
      createdAt: U.toISODate()
    };
    state.users.push(newUser);
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      user: newUser.fullName,
      organization: org.name,
      action: 'User Registered',
      module: 'Authentication',
      previousValue: '—',
      newValue: `${newUser.email} (${newUser.role})`,
      relatedId: newUser.id
    });
    return { ok: true, user: newUser };
  }

  function defaultRoleForOrgType(orgType) {
    if (orgType === 'Manufacturer') return 'Return Manager';
    if (orgType === 'Disposal Agency') return 'Collection Operator';
    if (orgType === 'Administrator') return 'System Administrator';
    return 'Inventory Manager';
  }

  function resetPasswordDemo(email, newPassword) {
    const U = PRISM.Utils;
    const state = PRISM.Storage.init();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) return { ok: false, error: 'Email not found in demo directory.' };
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: 'New password must be at least 6 characters.' };
    }
    user.passwordHash = U.hashPassword(newPassword, user.salt);
    PRISM.Storage.saveState(state);
    PRISM.Storage.appendAuditLog({
      user: user.fullName,
      organization: 'Self-Service Demo',
      action: 'Demo Password Reset',
      module: 'Authentication',
      previousValue: 'Hash Updated',
      newValue: 'Password reset in localStorage',
      relatedId: user.id
    });
    return { ok: true };
  }

  function requirePageAuth(moduleKey) {
    PRISM.Storage.init();
    const user = getCurrentUser();
    if (!user) {
      global.location.replace('login.html?reason=auth');
      return null;
    }
    const effectiveKey = moduleKey || resolveModuleKeyFromLocation();
    if (effectiveKey && !canAccessModule(effectiveKey, user)) {
      const homePage = getHomePageForUser(user);
      const currentFile = ((global.location && global.location.pathname) || '').split('/').pop().toLowerCase();
      if (homePage && currentFile !== homePage.toLowerCase()) {
        global.location.replace(`${homePage}?denied=${encodeURIComponent(effectiveKey)}`);
      }
      return { unauthorized: true, user, redirectTo: homePage, deniedModule: effectiveKey };
    }
    return { unauthorized: false, user };
  }

  PRISM.Auth = {
    PAGE_MODULE_MAP,
    getCurrentUser,
    getRoleConfig,
    canAccessModule,
    canPerform,
    getHomePageForUser,
    login,
    logout,
    registerOrganization,
    registerUser,
    resetPasswordDemo,
    requirePageAuth
  };
})(window);
