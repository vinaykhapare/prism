/* ==========================================================================
   PRISM — IndexedDB File Store for Supporting Evidence (JPG, PNG, PDF)
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});
  const DB_NAME = 'prism_files_db';
  const STORE_NAME = 'evidence_files';
  const DB_VERSION = 1;
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
  const MAX_BYTES = 5 * 1024 * 1024; // 5 MB client-side guard

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB is not supported in this browser.'));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
    });
  }

  function validateFile(file) {
    if (!file) return { valid: false, error: 'No file selected.' };
    if (!ALLOWED_TYPES.includes(file.type)) {
      return { valid: false, error: 'Only JPG, PNG, and PDF files are allowed.' };
    }
    if (file.size > MAX_BYTES) {
      return { valid: false, error: 'File exceeds the 5 MB browser storage limit.' };
    }
    return { valid: true };
  }

  function readAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });
  }

  async function saveFile(file, relatedId) {
    const check = validateFile(file);
    if (!check.valid) throw new Error(check.error);

    const dataUrl = await readAsDataUrl(file);
    const record = {
      id: PRISM.Utils.generateId('DOC'),
      relatedId: relatedId || null,
      name: file.name,
      type: file.type,
      size: file.size,
      uploadedAt: new Date().toISOString(),
      dataUrl
    };

    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed.'));
      });
      db.close();
      return {
        id: record.id,
        name: record.name,
        type: record.type,
        size: record.size,
        uploadedAt: record.uploadedAt,
        storage: 'IndexedDB'
      };
    } catch (err) {
      // Fallback: if IndexedDB unavailable and file <= 250KB, return inline metadata
      if (file.size <= 250 * 1024) {
        return {
          id: record.id,
          name: record.name,
          type: record.type,
          size: record.size,
          uploadedAt: record.uploadedAt,
          dataUrl,
          storage: 'inline'
        };
      }
      throw err;
    }
  }

  async function getFile(fileMeta) {
    if (!fileMeta) return null;
    if (fileMeta.dataUrl) return fileMeta;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(fileMeta.id);
      req.onsuccess = () => {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  }

  async function previewFileModal(fileMeta) {
    const U = PRISM.Utils;
    try {
      const rec = await getFile(fileMeta);
      if (!rec || !rec.dataUrl) {
        U.showToast('File content not found in browser IndexedDB storage.', 'warning');
        return;
      }
      let contentHtml = '';
      if (rec.type === 'application/pdf') {
        contentHtml = `<iframe src="${rec.dataUrl}" style="width:100%;height:420px;border:1px solid var(--color-border);border-radius:6px;" title="${U.escapeHtml(rec.name)}"></iframe>`;
      } else {
        contentHtml = `<div style="text-align:center;"><img src="${rec.dataUrl}" alt="${U.escapeHtml(rec.name)}" style="max-width:100%;max-height:420px;border-radius:6px;border:1px solid var(--color-border);" /></div>`;
      }
      U.openModal({
        title: `Evidence Preview — ${rec.name}`,
        size: 'lg',
        bodyHtml: `
          <div class="mb-2 text-muted" style="font-size:12px;">
            Document ID: <code>${U.escapeHtml(rec.id)}</code> · Type: ${U.escapeHtml(rec.type)} · Size: ${(rec.size / 1024).toFixed(1)} KB
          </div>
          ${contentHtml}
        `,
        buttons: [
          {
            label: 'Download',
            className: 'btn btn-outline',
            onClick: () => {
              const a = document.createElement('a');
              a.href = rec.dataUrl;
              a.download = rec.name;
              document.body.appendChild(a);
              a.click();
              a.remove();
            }
          },
          { label: 'Close', className: 'btn btn-primary', onClick: ({ close }) => close() }
        ]
      });
    } catch (err) {
      U.showToast('Unable to preview file: ' + err.message, 'error');
    }
  }

  PRISM.FileStore = {
    validateFile,
    saveFile,
    getFile,
    previewFileModal
  };
})(window);
