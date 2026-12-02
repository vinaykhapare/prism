/* ==========================================================================
   PRISM — Automated Expiry Monitoring & Queue Assignment Engine
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  function classifyBand(daysRemaining) {
    if (daysRemaining === null || daysRemaining === undefined) return 'Unknown';
    if (daysRemaining < 0) return 'Expired';
    if (daysRemaining <= 30) return '30-Day Band';
    if (daysRemaining <= 90) return '90-Day Band';
    if (daysRemaining <= 180) return '180-Day Band';
    return 'Safe (>180d)';
  }

  function isEligibleForRedistribution(item) {
    if (!item) return false;
    if (Number(item.quantity) <= 0) return false;
    const blockedStatuses = ['Expired', 'Damaged', 'Quarantined', 'Consumed', 'Disposed', 'Returned & Redistributed'];
    if (blockedStatuses.includes(item.status)) return false;
    if (item.daysRemaining !== null && item.daysRemaining < 0) return false;
    return true;
  }

  function assignQueue(item) {
    if (!isEligibleForRedistribution(item)) return 'Excluded';
    return item.returnEligible === 'Yes' ? 'Returnable Queue' : 'Marketplace Queue';
  }

  function refreshAll() {
    const U = PRISM.Utils;
    const state = PRISM.Storage.getState();
    let changed = false;

    const orgMap = {};
    state.organizations.forEach((o) => { orgMap[o.id] = o; });
    const defaultAgency = state.organizations.find((o) => o.type === 'Disposal Agency' && o.status === 'Approved')
      || state.organizations.find((o) => o.type === 'Disposal Agency');

    state.inventory.forEach((item) => {
      const days = U.daysUntil(item.expiryDate);
      const band = classifyBand(days);
      const prevStatus = item.status;
      const prevBand = item.expiryBand;

      item.daysRemaining = days;
      item.expiryBand = band;

      // Auto-handle newly expired stock
      const terminalStatuses = ['Expired', 'Disposed', 'Consumed', 'Returned & Redistributed'];
      if (days !== null && days < 0 && !terminalStatuses.includes(item.status) && Number(item.quantity) > 0) {
        item.status = 'Expired';
        item.history = item.history || [];
        item.history.unshift({
          timestamp: new Date().toISOString(),
          action: 'Expired',
          details: `Batch reached expiry (${item.expiryDate}). Removed from redistribution eligibility.`
        });
        changed = true;

        // 1. Deactivate any active marketplace listings for this inventory item
        state.marketplaceListings.forEach((listing) => {
          if (listing.inventoryId === item.id && listing.status === 'Active') {
            listing.status = 'Removed';
            listing.notes = (listing.notes ? listing.notes + ' ' : '') + '[Auto-removed: Batch expired]';
          }
        });

        // 2. Auto-generate disposal ticket if not already present
        const hasDisposal = state.disposalRequests.some(
          (d) => d.inventoryId === item.id && d.sourceType === 'Expired' && d.status !== 'Rejected'
        );
        if (!hasDisposal) {
          const hosp = orgMap[item.orgId];
          const dispId = U.generateId('DSP');
          state.disposalRequests.unshift({
            id: dispId,
            inventoryId: item.id,
            sourceType: 'Expired',
            sourceId: item.id,
            hospitalOrgId: item.orgId,
            hospitalName: hosp ? hosp.name : 'Hospital Facility',
            agencyOrgId: defaultAgency ? defaultAgency.id : null,
            agencyName: defaultAgency ? defaultAgency.name : 'Unassigned Agency',
            productName: item.productName,
            batchNumber: item.batchNumber,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            disposalReason: 'Automatic expiry threshold reached',
            wasteCategory: 'Expired Solid Dosage Forms',
            requestDate: U.toISODate(),
            priority: 'High',
            status: 'Disposal Pending',
            pickupOrderId: null,
            collectedAt: null,
            verifiedAt: null,
            processingMethod: '',
            certificateId: null,
            timeline: [
              {
                status: 'Disposal Pending',
                at: new Date().toISOString(),
                by: 'System Expiry Engine',
                note: `Auto-generated disposal ticket for expired batch ${item.batchNumber}.`
              }
            ]
          });
        }

        // 3. Audit Log
        PRISM.Storage.appendAuditLog({
          user: 'System Expiry Engine',
          organization: orgMap[item.orgId] ? orgMap[item.orgId].name : 'PRISM Platform',
          action: 'Expiry Status Changed to Expired',
          module: 'Expiry Monitoring',
          previousValue: prevStatus,
          newValue: `Expired (${item.batchNumber})`,
          relatedId: item.id
        });

        // 4. Notification
        PRISM.Storage.pushNotification({
          title: `Expired Inventory Detected: ${item.productName}`,
          message: `Batch ${item.batchNumber} (${item.quantity} units) expired on ${item.expiryDate}. Disposal ticket created.`,
          category: 'Expiry',
          targetRole: 'All',
          relatedId: item.id,
          dedupeKey: `EXP_${item.id}_${item.expiryDate}`
        });
      } else if (days !== null && days >= 0 && days <= 180 && isEligibleForRedistribution(item)) {
        if (prevBand !== band && (band === '30-Day Band' || band === '90-Day Band')) {
          changed = true;
        }
        if (band === '30-Day Band') {
          PRISM.Storage.pushNotification({
            title: `30-Day Expiry Alert: ${item.productName}`,
            message: `Batch ${item.batchNumber} expires in ${days} day(s). Queue: ${assignQueue(item)}.`,
            category: 'Expiry',
            targetRole: 'All',
            relatedId: item.id,
            dedupeKey: `BAND30_${item.id}`
          });
        } else if (band === '90-Day Band') {
          PRISM.Storage.pushNotification({
            title: `90-Day Expiry Alert: ${item.productName}`,
            message: `Batch ${item.batchNumber} expires in ${days} day(s). Queue: ${assignQueue(item)}.`,
            category: 'Expiry',
            targetRole: 'All',
            relatedId: item.id,
            dedupeKey: `BAND90_${item.id}`
          });
        }
      }

      const nextQueue = assignQueue(item);
      if (item.queueType !== nextQueue || prevBand !== band) {
        item.queueType = nextQueue;
        changed = true;
      }
    });

    // Sync Quarantine 48h compliance timers on load as well
    checkQuarantineTimers(state);

    if (changed) {
      PRISM.Storage.saveState(state);
    }
    return state;
  }

  function checkQuarantineTimers(providedState) {
    const state = providedState || PRISM.Storage.getState();
    const settings = state.settings || {};
    const testMode = Boolean(settings.quarantineTestMode);
    const totalMs = testMode
      ? (Number(settings.quarantineTestTotalSeconds || 48) * 1000)
      : (Number(settings.quarantineBusinessHours || 48) * 3600000);
    const intervalMs = testMode
      ? (Number(settings.quarantineTestIntervalSeconds || 12) * 1000)
      : (Number(settings.quarantineAlertIntervalHours || 12) * 3600000);

    const now = Date.now();
    let updated = false;

    state.quarantineRecords.forEach((q) => {
      if (q.status === 'Released' || q.status === 'Sent for Disposal') return;
      const startMs = new Date(q.initiatedAt).getTime();
      const dueMs = testMode ? (startMs + totalMs) : new Date(q.dueAt).getTime();
      const elapsedMs = Math.max(0, now - startMs);
      const remainingMs = dueMs - now;

      q.alertsSent = q.alertsSent || [];
      const milestonesPassed = Math.min(4, Math.floor(elapsedMs / intervalMs));
      for (let m = 1; m <= milestonesPassed; m++) {
        const labelVal = testMode ? m * (Number(settings.quarantineTestIntervalSeconds || 12)) : m * 12;
        if (!q.alertsSent.includes(labelVal)) {
          q.alertsSent.push(labelVal);
          updated = true;
          const unit = testMode ? 'sec' : 'hr';
          PRISM.Storage.pushNotification({
            title: `Quarantine Compliance Alert (${labelVal}${unit}) — ${q.id}`,
            message: `${q.productName} (Batch ${q.batchNumber}) has reached the ${labelVal}-${unit} quarantine review checkpoint.`,
            category: 'Quarantine',
            targetRole: 'Compliance Officer',
            relatedId: q.id,
            dedupeKey: `QRN_ALR_${q.id}_${m}_${testMode ? 'T' : 'R'}`
          });
        }
      }

      if (remainingMs <= 0 && q.status !== 'Overdue') {
        q.status = 'Overdue';
        updated = true;
        PRISM.Storage.pushNotification({
          title: `Quarantine Compliance Overdue — ${q.id}`,
          message: `${q.productName} (Batch ${q.batchNumber}) exceeded the 48-hour compliance timer.`,
          category: 'Quarantine',
          targetRole: 'Compliance Officer',
          relatedId: q.id,
          dedupeKey: `QRN_OVERDUE_${q.id}`
        });
      }
    });

    if (updated && !providedState) {
      PRISM.Storage.saveState(state);
    }
  }

  function getSummaryCounts(orgId) {
    const state = PRISM.Storage.getState();
    const items = orgId
      ? state.inventory.filter((i) => i.orgId === orgId)
      : state.inventory;

    const counts = {
      totalActive: 0,
      approachingExpiry: 0,
      band180: 0,
      band90: 0,
      band30: 0,
      expired: 0,
      returnableQueue: 0,
      marketplaceQueue: 0
    };

    items.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      if (qty <= 0) return;
      if (item.status === 'Consumed' || item.status === 'Disposed' || item.status === 'Returned & Redistributed') return;

      if (item.expiryBand === 'Expired' || item.status === 'Expired') {
        counts.expired += 1;
      } else {
        counts.totalActive += 1;
        if (item.expiryBand === '180-Day Band') {
          counts.band180 += 1;
          counts.approachingExpiry += 1;
        } else if (item.expiryBand === '90-Day Band') {
          counts.band90 += 1;
          counts.approachingExpiry += 1;
        } else if (item.expiryBand === '30-Day Band') {
          counts.band30 += 1;
          counts.approachingExpiry += 1;
        }
      }

      if (item.queueType === 'Returnable Queue') counts.returnableQueue += 1;
      if (item.queueType === 'Marketplace Queue') counts.marketplaceQueue += 1;
    });

    return counts;
  }

  PRISM.ExpiryEngine = {
    classifyBand,
    isEligibleForRedistribution,
    assignQueue,
    refreshAll,
    checkQuarantineTimers,
    getSummaryCounts
  };
})(window);
