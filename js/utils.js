/* ==========================================================================
   PRISM — Shared Utilities, Sanitization, Validation, Modals & Toasts
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateId(prefix) {
    const cleanPrefix = (prefix || 'REC').toUpperCase();
    const ts = Date.now().toString(36).toUpperCase().slice(-5);
    const rand = Math.floor(1000 + Math.random() * 9000);
    return cleanPrefix + '-' + ts + rand;
  }

  function toISODate(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDaysISO(daysFromNow) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + Number(daysFromNow || 0));
    return toISODate(d);
  }

  function addHoursISO(hoursFromNow) {
    const d = new Date(Date.now() + Number(hoursFromNow || 0) * 3600000);
    return d.toISOString();
  }

  function daysUntil(dateStr) {
    if (!dateStr) return null;
    const parts = String(dateStr).split('-');
    let target;
    if (parts.length === 3 && parts[0].length === 4) {
      target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    } else {
      target = new Date(dateStr);
    }
    if (Number.isNaN(target.getTime())) return null;
    const today = new Date();
    const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const targetMid = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    return Math.round((targetMid.getTime() - todayMid.getTime()) / 86400000);
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return escapeHtml(dateStr);
    return d.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit'
    });
  }

  function formatDateTime(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return escapeHtml(dateStr);
    return d.toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function formatCurrency(amount) {
    const num = Number(amount) || 0;
    return '₹' + num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatDurationMs(ms) {
    const abs = Math.abs(ms);
    const totalSec = Math.floor(abs / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const prefix = ms < 0 ? '-' : '';
    return `${prefix}${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }

  /**
   * Synchronous pure-JS SHA-256 hash for demo credential verification.
   * NOTE: Client-side hashing is solely to avoid storing plaintext demo passwords
   * in localStorage; it does not provide production authentication security.
   */
  function sha256Sync(message) {
    const str = unescape(encodeURIComponent(String(message || '')));
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const bytes = [];
    for (let i = 0; i < str.length; i++) bytes.push(str.charCodeAt(i));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push((bitLen / Math.pow(2, i * 8)) & 0xff);

    const w = new Array(64);
    for (let i = 0; i < bytes.length; i += 64) {
      for (let t = 0; t < 16; t++) {
        w[t] = (bytes[i + t * 4] << 24) | (bytes[i + t * 4 + 1] << 16) | (bytes[i + t * 4 + 2] << 8) | bytes[i + t * 4 + 3];
      }
      for (let t = 16; t < 64; t++) {
        const s0 = ((w[t - 15] >>> 7) | (w[t - 15] << 25)) ^ ((w[t - 15] >>> 18) | (w[t - 15] << 14)) ^ (w[t - 15] >>> 3);
        const s1 = ((w[t - 2] >>> 17) | (w[t - 2] << 15)) ^ ((w[t - 2] >>> 19) | (w[t - 2] << 13)) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map((v) => ('00000000' + (v >>> 0).toString(16)).slice(-8)).join('');
  }

  function hashPassword(password, salt) {
    return sha256Sync((salt || 'PRISM_DEMO_SALT') + '::' + String(password || ''));
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function isValidPhone(phone) {
    return /^[+\d\s()-]{7,18}$/.test(String(phone || '').trim());
  }

  function getToastContainer() {
    let container = document.getElementById('prismToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'prismToastContainer';
      container.className = 'toast-container no-print';
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type) {
    const container = getToastContainer();
    const toast = document.createElement('div');
    const variant = type === 'success' ? 'toast-success' : type === 'warning' ? 'toast-warning' : type === 'error' ? 'toast-error' : '';
    toast.className = 'toast ' + variant;

    const msgSpan = document.createElement('span');
    msgSpan.textContent = String(message || '');

    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.appendChild(msgSpan);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 4500);
  }

  function openModal(options) {
    const existing = document.getElementById('prismActiveModal');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'prismActiveModal';
    backdrop.className = 'modal-backdrop';

    const sizeClass = options.size === 'lg' ? 'modal-lg' : options.size === 'sm' ? 'modal-sm' : '';
    const dialog = document.createElement('div');
    dialog.className = 'modal-dialog ' + sizeClass;
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');

    const header = document.createElement('div');
    header.className = 'modal-header';
    const titleEl = document.createElement('h3');
    titleEl.className = 'modal-title';
    titleEl.textContent = options.title || 'Dialog';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'modal-close';
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => closeModal());
    header.appendChild(titleEl);
    header.appendChild(closeBtn);

    const body = document.createElement('div');
    body.className = 'modal-body';
    if (typeof options.bodyHtml === 'string') {
      body.innerHTML = options.bodyHtml;
    } else if (options.bodyElement) {
      body.appendChild(options.bodyElement);
    }

    dialog.appendChild(header);
    dialog.appendChild(body);

    if (options.footerHtml || options.buttons) {
      const footer = document.createElement('div');
      footer.className = 'modal-footer';
      if (options.footerHtml) {
        footer.innerHTML = options.footerHtml;
      } else if (Array.isArray(options.buttons)) {
        options.buttons.forEach((btnCfg) => {
          const btn = document.createElement('button');
          btn.type = btnCfg.type || 'button';
          btn.className = btnCfg.className || 'btn btn-outline';
          btn.textContent = btnCfg.label || 'OK';
          btn.addEventListener('click', () => {
            if (typeof btnCfg.onClick === 'function') {
              btnCfg.onClick({ close: closeModal, body, backdrop });
            } else {
              closeModal();
            }
          });
          footer.appendChild(btn);
        });
      }
      dialog.appendChild(footer);
    }

    backdrop.appendChild(dialog);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop && options.closeOnBackdrop !== false) closeModal();
    });
    document.body.appendChild(backdrop);

    if (typeof options.onRender === 'function') {
      options.onRender({ body, dialog, backdrop, close: closeModal });
    }
    return { backdrop, body, close: closeModal };
  }

  function closeModal() {
    const existing = document.getElementById('prismActiveModal');
    if (existing) existing.remove();
  }

  function confirmDialog(message, onConfirm, title) {
    openModal({
      title: title || 'Confirm Action',
      size: 'sm',
      bodyHtml: `<p style="margin:0;">${escapeHtml(message)}</p>`,
      buttons: [
        { label: 'Cancel', className: 'btn btn-outline', onClick: ({ close }) => close() },
        {
          label: 'Confirm',
          className: 'btn btn-primary',
          onClick: ({ close }) => {
            close();
            if (typeof onConfirm === 'function') onConfirm();
          }
        }
      ]
    });
  }

  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function statusBadge(status) {
    const s = String(status || 'Unknown');
    const map = {
      'Active': 'badge-success',
      'Safe (>180d)': 'badge-success',
      '180-Day Band': 'badge-info',
      '90-Day Band': 'badge-warning',
      '30-Day Band': 'badge-danger',
      'Expired': 'badge-danger',
      'Consumed': 'badge-neutral',
      'Quarantined': 'badge-purple',
      'Damaged': 'badge-danger',
      'Return Requested': 'badge-info',
      'Returned & Redistributed': 'badge-teal',
      'Disposed': 'badge-neutral',
      'Submitted': 'badge-info',
      'Under Review': 'badge-warning',
      'Approved': 'badge-success',
      'Rejected': 'badge-danger',
      'Pickup Scheduled': 'badge-info',
      'In Transit': 'badge-purple',
      'Received': 'badge-teal',
      'Inspection Pending': 'badge-warning',
      'Inspection Passed': 'badge-success',
      'Inspection Failed': 'badge-danger',
      'Redistributed': 'badge-success',
      'Sent for Disposal': 'badge-danger',
      'Disposal Pending': 'badge-warning',
      'Collected': 'badge-info',
      'Verified at Facility': 'badge-teal',
      'Processing': 'badge-purple',
      'Completed': 'badge-success',
      'Closed': 'badge-success',
      'Transferred': 'badge-teal',
      'Allocated': 'badge-info',
      'Removed': 'badge-neutral',
      'Overdue': 'badge-danger',
      'Released': 'badge-success',
      'Suspended': 'badge-danger',
      'Pending': 'badge-warning',
      'Issued (Simulated)': 'badge-teal'
    };
    const cls = map[s] || 'badge-neutral';
    return `<span class="badge ${cls}">${escapeHtml(s)}</span>`;
  }

  const APP_VERSION = '1.0.0';

  const ICON_PATHS = {
    'dashboard': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    'inventory': '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    'expiry': '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
    'returns': '<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
    'marketplace': '<path d="M3 9l9-6 9 6v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    'damage': '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    'quarantine': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    'disposal': '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    'manufacturer': '<path d="M2 20h20"/><path d="M4 20V8l6 4V8l6 4V4h4v16"/>',
    'disposal-agency': '<rect x="1" y="3" width="15" height="13" rx="1"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    'analytics': '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    'compliance': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    'admin': '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    'menu': '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    'bell': '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    'database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    'home': '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    'switch': '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    'logout': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    'chevron-down': '<polyline points="6 9 12 15 18 9"/>',
    'printer': '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    'paperclip': '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
    'file': '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/>',
    'refresh': '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    'arrow-left': '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    'arrow-right': '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'
  };

  function icon(name, sizeClass) {
    const path = ICON_PATHS[name] || ICON_PATHS['file'];
    const cls = sizeClass ? `icon ${sizeClass}` : 'icon';
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  function getFooterHtml() {
    return `
      <footer class="site-footer no-print" role="contentinfo">
        <div class="site-footer-inner">
          <div class="site-footer-brand">
            <img src="assets/images/prism-logo.svg" alt="PRISM Logo" width="26" height="26" />
            <div>
              <div class="site-footer-name">PRISM</div>
              <div class="site-footer-desc">Pharma Redistribution, Inventory &amp; Sustainability Management</div>
            </div>
          </div>
          <div class="site-footer-meta">
            <span>Copyright &copy; 2026 PRISM.</span>
            <span class="site-footer-version">Version ${APP_VERSION}</span>
          </div>
        </div>
      </footer>
    `;
  }

  function mountFooter(targetId) {
    const el = document.getElementById(targetId || 'prismFooter');
    if (el) {
      el.outerHTML = getFooterHtml();
    }
  }

  PRISM.Utils = {
    APP_VERSION,
    icon,
    getFooterHtml,
    mountFooter,
    escapeHtml,
    generateId,
    toISODate,
    addDaysISO,
    addHoursISO,
    daysUntil,
    formatDate,
    formatDateTime,
    formatCurrency,
    formatDurationMs,
    hashPassword,
    isValidEmail,
    isValidPhone,
    showToast,
    openModal,
    closeModal,
    confirmDialog,
    downloadTextFile,
    statusBadge
  };
})(window);
