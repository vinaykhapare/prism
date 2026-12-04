/* ==========================================================================
   PRISM — In-App Notification Center
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function getForCurrentUser(filterCategory) {
    const state = PRISM.Storage.getState();
    const user = PRISM.Auth.getCurrentUser();
    const role = user ? user.role : 'All';
    return state.notifications.filter((n) => {
      const roleMatch = n.targetRole === 'All' || !n.targetRole || n.targetRole === role || role === 'System Administrator';
      const catMatch = !filterCategory || filterCategory === 'All' || n.category === filterCategory;
      return roleMatch && catMatch;
    });
  }

  function getUnreadCount() {
    return getForCurrentUser('All').filter((n) => !n.read).length;
  }

  function markAsRead(id) {
    const state = PRISM.Storage.getState();
    const n = state.notifications.find((item) => item.id === id);
    if (n && !n.read) {
      n.read = true;
      PRISM.Storage.saveState(state);
    }
  }

  function markAllAsRead() {
    const state = PRISM.Storage.getState();
    const visible = new Set(getForCurrentUser('All').map((n) => n.id));
    state.notifications.forEach((n) => {
      if (visible.has(n.id)) n.read = true;
    });
    PRISM.Storage.saveState(state);
  }

  function openNotificationsModal() {
    const U = PRISM.Utils;
    let activeFilter = 'All';

    function renderBody(container) {
      const items = getForCurrentUser(activeFilter);
      const categories = ['All', 'Expiry', 'Returns', 'Damage', 'Quarantine', 'Disposal', 'Marketplace'];
      const filterPills = categories
        .map((c) => `<button type="button" class="btn btn-sm ${activeFilter === c ? 'btn-primary' : 'btn-outline'}" data-ncat="${U.escapeHtml(c)}">${U.escapeHtml(c)}</button>`)
        .join('');

      const listHtml = items.length === 0
        ? `<div class="empty-state"><div class="empty-state-title">No notifications</div><p>No alerts in this category.</p></div>`
        : items.map((n) => `
          <div class="notif-item ${n.read ? '' : 'unread'}" data-nid="${U.escapeHtml(n.id)}">
            <div class="flex-between">
              <strong>${U.escapeHtml(n.title)}</strong>
              <span class="badge ${n.read ? 'badge-neutral' : 'badge-info'}">${U.escapeHtml(n.category)}</span>
            </div>
            <div style="margin:4px 0;color:var(--color-text);">${U.escapeHtml(n.message)}</div>
            <div class="flex-between text-muted" style="font-size:11.5px;">
              <span>${U.formatDateTime(n.createdAt)}</span>
              ${!n.read ? `<button type="button" class="btn btn-sm btn-outline" data-markread="${U.escapeHtml(n.id)}">Mark Read</button>` : '<span>Read</span>'}
            </div>
          </div>
        `).join('');

      container.innerHTML = `
        <div class="flex-between mb-2">
          <div class="flex-gap">${filterPills}</div>
          <button type="button" class="btn btn-sm btn-secondary" id="notifMarkAllBtn">Mark All Read</button>
        </div>
        <div style="border:1px solid var(--color-border);border-radius:8px;max-height:380px;overflow-y:auto;">
          ${listHtml}
        </div>
      `;

      container.querySelectorAll('[data-ncat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeFilter = btn.getAttribute('data-ncat');
          renderBody(container);
        });
      });

      container.querySelectorAll('[data-markread]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          markAsRead(btn.getAttribute('data-markread'));
          renderBody(container);
          if (PRISM.App && PRISM.App.updateNotificationBadge) PRISM.App.updateNotificationBadge();
        });
      });

      const markAllBtn = container.querySelector('#notifMarkAllBtn');
      if (markAllBtn) {
        markAllBtn.addEventListener('click', () => {
          markAllAsRead();
          renderBody(container);
          if (PRISM.App && PRISM.App.updateNotificationBadge) PRISM.App.updateNotificationBadge();
        });
      }
    }

    U.openModal({
      title: 'Notification Center',
      size: 'lg',
      bodyHtml: '<div id="notifModalContent"></div>',
      onRender: ({ body }) => {
        renderBody(body.querySelector('#notifModalContent'));
      },
      buttons: [{ label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }]
    });
  }

  PRISM.Notifications = {
    getForCurrentUser,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    openNotificationsModal
  };
})(window);
