/* ==========================================================================
   PRISM — Centralized Browser Storage (localStorage + sessionStorage)
   All modules read/write through PRISM.Storage to ensure single-source consistency.
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});
  const STORAGE_KEY = 'prism_app_state_v1';
  const SESSION_KEY = 'prism_session_v1';
  const REQUIRED_KEYS = [
    'users', 'organizations', 'inventory', 'returnRequests',
    'marketplaceListings', 'damageReports', 'disposalRequests',
    'pickupOrders', 'shipments', 'inspectionRecords',
    'quarantineRecords', 'disposalCertificates', 'notifications',
    'auditLogs', 'masterData'
  ];

  let memoryState = null;

  function validateStateShape(obj) {
    if (!obj || typeof obj !== 'object') return false;
    for (let i = 0; i < REQUIRED_KEYS.length; i++) {
      const k = REQUIRED_KEYS[i];
      if (!(k in obj)) return false;
      if (k === 'masterData') {
        if (!obj[k] || typeof obj[k] !== 'object') return false;
      } else if (!Array.isArray(obj[k])) {
        return false;
      }
    }
    return true;
  }

  function loadFromLocalStorage() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!validateStateShape(parsed)) {
        throw new Error('Corrupted or incomplete PRISM storage schema.');
      }
      if (!parsed.marketplaceTransactions) parsed.marketplaceTransactions = [];
      if (!parsed.rolePermissions) {
        parsed.rolePermissions = JSON.parse(JSON.stringify(PRISM.DemoData.DEFAULT_ROLE_PERMISSIONS));
      }
      if (!parsed.settings) {
        parsed.settings = PRISM.DemoData.buildInitialState().settings;
      }
      return parsed;
    } catch (err) {
      console.warn('[PRISM.Storage] Recovery triggered:', err);
      return null;
    }
  }

  function saveState(state) {
    const next = state || memoryState;
    if (!next) return;
    memoryState = next;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      PRISM.Utils.showToast('LocalStorage quota warning: ' + err.message, 'error');
    }
  }

  function init(forceReload) {
    if (memoryState && !forceReload) return memoryState;
    const loaded = loadFromLocalStorage();
    if (loaded) {
      memoryState = loaded;
    } else {
      memoryState = PRISM.DemoData.buildInitialState();
      saveState(memoryState);
    }
    return memoryState;
  }

  function getState() {
    if (!memoryState) return init();
    return memoryState;
  }

  function updateState(mutatorFn) {
    const state = getState();
    mutatorFn(state);
    saveState(state);
    return state;
  }

  function resetDemoData() {
    memoryState = PRISM.DemoData.buildInitialState();
    saveState(memoryState);
    if (PRISM.ExpiryEngine && typeof PRISM.ExpiryEngine.refreshAll === 'function') {
      PRISM.ExpiryEngine.refreshAll();
    }
    return memoryState;
  }

  function exportJSON() {
    const state = getState();
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'PRISM — LSHCPS | Medicine Expiry & Safe Disposal',
      data: state
    };
    const filename = `prism-backup-${PRISM.Utils.toISODate()}.json`;
    PRISM.Utils.downloadTextFile(filename, JSON.stringify(payload, null, 2), 'application/json');
    appendAuditLog({
      action: 'Data Exported (JSON)',
      module: 'Compliance',
      previousValue: '—',
      newValue: filename,
      relatedId: 'EXPORT'
    });
  }

  function importJSON(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      return { ok: false, error: 'Invalid JSON syntax.' };
    }
    const candidate = parsed && parsed.data ? parsed.data : parsed;
    if (!validateStateShape(candidate)) {
      return { ok: false, error: 'JSON does not match the required PRISM data schema.' };
    }
    if (!candidate.marketplaceTransactions) candidate.marketplaceTransactions = [];
    if (!candidate.rolePermissions) {
      candidate.rolePermissions = JSON.parse(JSON.stringify(PRISM.DemoData.DEFAULT_ROLE_PERMISSIONS));
    }
    if (!candidate.settings) {
      candidate.settings = PRISM.DemoData.buildInitialState().settings;
    }
    memoryState = candidate;
    saveState(memoryState);
    if (PRISM.ExpiryEngine && typeof PRISM.ExpiryEngine.refreshAll === 'function') {
      PRISM.ExpiryEngine.refreshAll();
    }
    appendAuditLog({
      action: 'Data Imported (JSON)',
      module: 'Compliance',
      previousValue: 'Previous browser state',
      newValue: 'Imported JSON snapshot',
      relatedId: 'IMPORT'
    });
    return { ok: true };
  }

  function getSession() {
    try {
      const raw = global.sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setSession(sessionObj) {
    try {
      if (!sessionObj) {
        global.sessionStorage.removeItem(SESSION_KEY);
      } else {
        global.sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
      }
    } catch (e) {
      console.warn('[PRISM.Storage] sessionStorage error:', e);
    }
  }

  function clearSession() {
    setSession(null);
  }

  function getActorContext() {
    const sess = getSession();
    if (!sess) return { user: 'System Engine', organization: 'PRISM Platform' };
    return {
      user: sess.fullName || sess.email || 'Demo User',
      organization: sess.orgName || 'PRISM Organization'
    };
  }

  function appendAuditLog(entry) {
    const state = getState();
    const actor = getActorContext();
    const record = {
      id: PRISM.Utils.generateId('AUD'),
      user: entry.user || actor.user,
      organization: entry.organization || actor.organization,
      timestamp: entry.timestamp || new Date().toISOString(),
      action: entry.action || 'Action Recorded',
      module: entry.module || 'System',
      previousValue: entry.previousValue !== undefined ? String(entry.previousValue) : '—',
      newValue: entry.newValue !== undefined ? String(entry.newValue) : '—',
      relatedId: entry.relatedId || '—'
    };
    state.auditLogs.unshift(record);
    saveState(state);
    return record;
  }

  function pushNotification(notif) {
    const state = getState();
    if (notif.dedupeKey) {
      const exists = state.notifications.some((n) => n.dedupeKey === notif.dedupeKey);
      if (exists) return null;
    }
    const record = {
      id: PRISM.Utils.generateId('NTF'),
      title: notif.title || 'PRISM Notification',
      message: notif.message || '',
      category: notif.category || 'System',
      targetRole: notif.targetRole || 'All',
      relatedId: notif.relatedId || '',
      dedupeKey: notif.dedupeKey || null,
      read: false,
      createdAt: new Date().toISOString()
    };
    state.notifications.unshift(record);
    saveState(state);
    return record;
  }

  PRISM.Storage = {
    STORAGE_KEY,
    SESSION_KEY,
    init,
    getState,
    saveState,
    updateState,
    resetDemoData,
    exportJSON,
    importJSON,
    getSession,
    setSession,
    clearSession,
    appendAuditLog,
    pushNotification
  };
})(window);
