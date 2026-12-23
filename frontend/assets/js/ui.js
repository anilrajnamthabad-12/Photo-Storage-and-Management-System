/* LuminaVault — Shared UI Shell, Icons, Modals, Lightbox, Toasts & Helpers */
window.LuminaUI = (() => {
  const ICONS = {
    logo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    folderPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><polyline points="12 11 15 14 12 17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    chevronLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>',
    hardDrive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
    maximize: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    const num = Number(bytes) || 0;
    if (num < 1024) return `${num} B`;
    if (num < 1024 ** 2) return `${(num / 1024).toFixed(1)} KB`;
    if (num < 1024 ** 3) return `${(num / 1024 ** 2).toFixed(2)} MB`;
    return `${(num / 1024 ** 3).toFixed(2)} GB`;
  }

  function formatDate(isoStr, withTime = false) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '—';
    const opts = { year: 'numeric', month: 'short', day: 'numeric' };
    if (withTime) {
      opts.hour = '2-digit';
      opts.minute = '2-digit';
    }
    return d.toLocaleString(undefined, opts);
  }

  function debounce(fn, delay = 280) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  function initials(name) {
    const parts = String(name || 'U').trim().split(/\s+/);
    return (parts[0]?.[0] || 'U').toUpperCase() + (parts[1]?.[0] || '').toUpperCase();
  }

  // Theme management
  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('lv_theme', t); } catch (_e) {}
    return t;
  }

  function getTheme() {
    try { return localStorage.getItem('lv_theme') || 'light'; } catch (_e) { return 'light'; }
  }

  function getPreferredPageSize() {
    try {
      const val = parseInt(localStorage.getItem('lv_page_size') || '24', 10);
      return [12, 24, 48, 72].includes(val) ? val : 24;
    } catch (_e) {
      return 24;
    }
  }

  function setPreferredPageSize(size) {
    try { localStorage.setItem('lv_page_size', String(size)); } catch (_e) {}
  }

  applyTheme(getTheme());

  // Toast notifications
  function toast(message, type = 'info', duration = 3600) {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 200);
    }, duration);
  }

  // Modal helper
  function openModal({ title, bodyHtml, footerHtml, onMount, maxWidth = '460px' }) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card" style="max-width:${escapeHtml(maxWidth)};" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${escapeHtml(title)}</h3>
          <button type="button" class="modal-close" data-modal-close aria-label="Close">${icon('x')}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    `;

    const close = () => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-modal-close]')) close();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);

    if (typeof onMount === 'function') {
      onMount(backdrop, close);
    }
    return { el: backdrop, close };
  }

  function confirmDialog({ title = 'Confirm Action', message, confirmText = 'Delete', danger = true }) {
    return new Promise((resolve) => {
      let settled = false;
      openModal({
        title,
        bodyHtml: `<p style="margin:0;color:var(--text-secondary);line-height:1.55;">${escapeHtml(message)}</p>`,
        footerHtml: `
          <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" data-confirm-ok>${escapeHtml(confirmText)}</button>
        `,
        onMount(backdrop, close) {
          backdrop.querySelector('[data-confirm-ok]').addEventListener('click', () => {
            settled = true;
            close();
            resolve(true);
          });
          backdrop.querySelectorAll('[data-modal-close]').forEach((btn) => {
            btn.addEventListener('click', () => {
              if (!settled) { settled = true; resolve(false); }
            });
          });
          backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop && !settled) { settled = true; resolve(false); }
          });
        },
      });
    });
  }

  function promptModal({ title, label, initialValue = '', placeholder = '', submitText = 'Save', hint = '' }) {
    return new Promise((resolve) => {
      let settled = false;
      openModal({
        title,
        bodyHtml: `
          <form id="lvPromptForm">
            <div class="form-group">
              <label for="lvPromptInput">${escapeHtml(label)}</label>
              <input id="lvPromptInput" type="text" class="input" value="${escapeHtml(initialValue)}" placeholder="${escapeHtml(placeholder)}" maxlength="120" required>
              ${hint ? `<span class="form-hint">${escapeHtml(hint)}</span>` : ''}
            </div>
          </form>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
          <button type="submit" form="lvPromptForm" class="btn btn-primary btn-sm">${escapeHtml(submitText)}</button>
        `,
        onMount(backdrop, close) {
          const input = backdrop.querySelector('#lvPromptInput');
          setTimeout(() => { input.focus(); input.select(); }, 30);
          backdrop.querySelector('#lvPromptForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const val = input.value.trim();
            if (!val) return;
            settled = true;
            close();
            resolve(val);
          });
          backdrop.querySelectorAll('[data-modal-close]').forEach((b) =>
            b.addEventListener('click', () => { if (!settled) { settled = true; resolve(null); } })
          );
        },
      });
    });
  }

  // Dedicated Create Folder modal (strictly 1 folder per action)
  function createFolderModal(onCreated) {
    let submitting = false;
    openModal({
      title: 'Create New Folder',
      bodyHtml: `
        <form id="createFolderModalForm">
          <div id="createFolderErr" class="alert alert-error" hidden></div>
          <div class="form-group">
            <label for="newFolderNameInput">Folder Name</label>
            <input id="newFolderNameInput" type="text" class="input" placeholder="e.g. Client Events 2026" maxlength="120" required>
            <span class="form-hint">One folder is created per action. Folder names must be unique.</span>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button type="submit" form="createFolderModalForm" class="btn btn-primary btn-sm" id="createFolderSubmitBtn">Create Folder</button>
      `,
      onMount(backdrop, close) {
        const input = backdrop.querySelector('#newFolderNameInput');
        const errBox = backdrop.querySelector('#createFolderErr');
        const submitBtn = backdrop.querySelector('#createFolderSubmitBtn');
        setTimeout(() => input.focus(), 30);

        backdrop.querySelector('#createFolderModalForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          if (submitting) return;
          const folderName = input.value.trim();
          if (!folderName) {
            errBox.textContent = 'Please enter a folder name.';
            errBox.hidden = false;
            return;
          }
          submitting = true;
          submitBtn.disabled = true;
          submitBtn.textContent = 'Creating...';
          errBox.hidden = true;
          try {
            const res = await window.LuminaAPI.post('/api/folders', { folder_name: folderName });
            toast(res.message || 'Folder created.', 'success');
            close();
            if (typeof onCreated === 'function') onCreated(res.folder);
          } catch (err) {
            errBox.textContent = err.message;
            errBox.hidden = false;
          } finally {
            submitting = false;
            submitBtn.disabled = false;
            submitBtn.textContent = 'Create Folder';
          }
        });
      },
    });
  }

  // Move photo(s) to folder modal
  async function movePhotosModal(photoIds, onMoved, excludeFolderId = null) {
    let folders = [];
    try {
      const res = await window.LuminaAPI.get('/api/folders?sort=name_asc');
      folders = (res.folders || []).filter((f) => String(f.folder_id) !== String(excludeFolderId));
    } catch (err) {
      toast(err.message, 'error');
      return;
    }
    if (folders.length === 0) {
      toast('Create another folder first to move photos into it.', 'warning');
      return;
    }

    const optionsHtml = folders
      .map((f) => `<option value="${f.folder_id}">${escapeHtml(f.folder_name)} (${f.photo_count})</option>`)
      .join('');

    openModal({
      title: `Move ${photoIds.length} Photo${photoIds.length > 1 ? 's' : ''}`,
      bodyHtml: `
        <form id="movePhotosForm">
          <div class="form-group">
            <label for="moveTargetFolder">Destination Folder</label>
            <select id="moveTargetFolder" class="select" required>${optionsHtml}</select>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button type="submit" form="movePhotosForm" class="btn btn-primary btn-sm" id="moveSubmitBtn">Move Photos</button>
      `,
      onMount(backdrop, close) {
        backdrop.querySelector('#movePhotosForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const targetId = parseInt(backdrop.querySelector('#moveTargetFolder').value, 10);
          const btn = backdrop.querySelector('#moveSubmitBtn');
          btn.disabled = true;
          try {
            const res = await window.LuminaAPI.post('/api/photos/bulk-move', {
              photo_ids: photoIds,
              folder_id: targetId,
            });
            toast(res.message || 'Photos moved.', 'success');
            close();
            if (typeof onMoved === 'function') onMoved(targetId);
          } catch (err) {
            toast(err.message, 'error');
            btn.disabled = false;
          }
        });
      },
    });
  }

  // Full-screen Lightbox viewer
  function openLightbox(photos, startIndex = 0, callbacks = {}) {
    if (!photos || !photos.length) return;
    let index = Math.max(0, Math.min(startIndex, photos.length - 1));
    let zoom = 1;

    const el = document.createElement('div');
    el.className = 'lightbox';
    el.innerHTML = `
      <div class="lightbox-stage">
        <button type="button" class="lightbox-close-btn" data-lb-close aria-label="Close viewer">${icon('x')}</button>
        <button type="button" class="lightbox-nav-btn prev" data-lb-prev aria-label="Previous photo">${icon('chevronLeft')}</button>
        <img id="lbImage" src="" alt="">
        <button type="button" class="lightbox-nav-btn next" data-lb-next aria-label="Next photo">${icon('chevronRight')}</button>
        <div class="lightbox-zoom-controls">
          <button type="button" data-lb-zoom="-0.25">&minus;</button>
          <button type="button" id="lbZoomLabel">100%</button>
          <button type="button" data-lb-zoom="0.25">+</button>
          <button type="button" data-lb-reset>Reset</button>
        </div>
      </div>
      <aside class="lightbox-sidebar">
        <div>
          <span class="badge badge-primary" id="lbCounter">1 / 1</span>
          <h3 id="lbTitle" style="margin-top:10px;"></h3>
          <div class="lightbox-meta-list" id="lbMeta"></div>
        </div>
        <div class="lightbox-actions">
          <a class="btn btn-primary btn-sm" id="lbDownloadBtn" href="#" download>${icon('download')} Download Original</a>
          <button type="button" class="btn btn-secondary btn-sm" id="lbShareBtn">${icon('share')} Share Link</button>
          <button type="button" class="btn btn-secondary btn-sm" id="lbRenameBtn">${icon('edit')} Rename Photo</button>
          <button type="button" class="btn btn-secondary btn-sm" id="lbMoveBtn">${icon('move')} Move to Folder</button>
          <button type="button" class="btn btn-danger btn-sm" id="lbDeleteBtn">${icon('trash')} Delete Photo</button>
        </div>
      </aside>
    `;

    const imgEl = el.querySelector('#lbImage');
    const zoomLabel = el.querySelector('#lbZoomLabel');
    const prevBtn = el.querySelector('[data-lb-prev]');
    const nextBtn = el.querySelector('[data-lb-next]');

    function renderZoom() {
      imgEl.style.transform = `scale(${zoom})`;
      zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    }

    function render() {
      const p = photos[index];
      zoom = 1;
      renderZoom();
      imgEl.src = p.file_url;
      imgEl.alt = p.photo_name;
      el.querySelector('#lbCounter').textContent = `${index + 1} / ${photos.length}`;
      el.querySelector('#lbTitle').textContent = p.photo_name;
      el.querySelector('#lbDownloadBtn').href = p.download_url;
      el.querySelector('#lbMeta').innerHTML = `
        <div class="lightbox-meta-row"><span>Folder</span><strong>${escapeHtml(p.folder_name)}</strong></div>
        <div class="lightbox-meta-row"><span>Format</span><strong>${escapeHtml((p.mime_type || '').replace('image/', '').toUpperCase())}</strong></div>
        <div class="lightbox-meta-row"><span>Dimensions</span><strong>${p.width && p.height ? `${p.width} × ${p.height} px` : '—'}</strong></div>
        <div class="lightbox-meta-row"><span>File Size</span><strong>${formatBytes(p.file_size)}</strong></div>
        <div class="lightbox-meta-row"><span>Uploaded</span><strong>${formatDate(p.uploaded_at, true)}</strong></div>
      `;
      prevBtn.style.display = photos.length > 1 ? 'grid' : 'none';
      nextBtn.style.display = photos.length > 1 ? 'grid' : 'none';
    }

    function close() {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      el.remove();
    }

    function onKey(e) {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft' && photos.length > 1) { index = (index - 1 + photos.length) % photos.length; render(); }
      else if (e.key === 'ArrowRight' && photos.length > 1) { index = (index + 1) % photos.length; render(); }
    }

    prevBtn.addEventListener('click', () => { index = (index - 1 + photos.length) % photos.length; render(); });
    nextBtn.addEventListener('click', () => { index = (index + 1) % photos.length; render(); });
    el.querySelector('[data-lb-close]').addEventListener('click', close);
    el.querySelectorAll('[data-lb-zoom]').forEach((b) =>
      b.addEventListener('click', () => {
        zoom = Math.max(0.5, Math.min(4, zoom + parseFloat(b.dataset.lbZoom)));
        renderZoom();
      })
    );
    el.querySelector('[data-lb-reset]').addEventListener('click', () => { zoom = 1; renderZoom(); });

    el.querySelector('#lbShareBtn').addEventListener('click', () => {
      const p = photos[index];
      openShareModal({ photo_id: p.photo_id, defaultTitle: p.photo_name });
    });

    el.querySelector('#lbRenameBtn').addEventListener('click', async () => {
      const p = photos[index];
      const nextName = await promptModal({
        title: 'Rename Photo',
        label: 'New Photo Name',
        initialValue: p.photo_name,
        submitText: 'Rename',
      });
      if (!nextName || nextName === p.photo_name) return;
      try {
        const res = await window.LuminaAPI.put(`/api/photos/${p.photo_id}`, { photo_name: nextName });
        photos[index] = res.photo;
        render();
        toast('Photo renamed.', 'success');
        if (callbacks.onChange) callbacks.onChange();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    el.querySelector('#lbMoveBtn').addEventListener('click', () => {
      const p = photos[index];
      movePhotosModal([p.photo_id], () => {
        if (callbacks.onChange) callbacks.onChange();
        close();
      }, p.folder_id);
    });

    el.querySelector('#lbDeleteBtn').addEventListener('click', async () => {
      const p = photos[index];
      const ok = await confirmDialog({
        title: 'Delete Photo',
        message: `Permanently delete "${p.photo_name}"? This action cannot be undone.`,
        confirmText: 'Delete Permanently',
      });
      if (!ok) return;
      try {
        await window.LuminaAPI.del(`/api/photos/${p.photo_id}`);
        toast('Photo deleted.', 'success');
        photos.splice(index, 1);
        if (callbacks.onChange) callbacks.onChange();
        if (photos.length === 0) close();
        else { index = Math.min(index, photos.length - 1); render(); }
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(el);
    render();
  }

  // Reusable pagination bar
  function renderPagination(container, pagination, onPage) {
    if (!container) return;
    if (!pagination || pagination.total === 0) {
      container.innerHTML = '';
      return;
    }
    const { page, page_size, total, total_pages } = pagination;
    const start = (page - 1) * page_size + 1;
    const end = Math.min(total, page * page_size);

    const buttons = [];
    buttons.push(`<button type="button" class="page-btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Prev</button>`);

    const windowStart = Math.max(1, page - 2);
    const windowEnd = Math.min(total_pages, page + 2);
    if (windowStart > 1) buttons.push(`<button type="button" class="page-btn" data-page="1">1</button>`);
    if (windowStart > 2) buttons.push(`<span style="padding:0 4px;">&hellip;</span>`);
    for (let i = windowStart; i <= windowEnd; i++) {
      buttons.push(`<button type="button" class="page-btn ${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`);
    }
    if (windowEnd < total_pages - 1) buttons.push(`<span style="padding:0 4px;">&hellip;</span>`);
    if (windowEnd < total_pages) buttons.push(`<button type="button" class="page-btn" data-page="${total_pages}">${total_pages}</button>`);

    buttons.push(`<button type="button" class="page-btn" data-page="${page + 1}" ${page >= total_pages ? 'disabled' : ''}>Next</button>`);

    container.innerHTML = `
      <div class="pagination-bar">
        <span>Showing <strong>${start}&ndash;${end}</strong> of <strong>${total}</strong> photos</span>
        <div class="pagination-controls">${buttons.join('')}</div>
      </div>
    `;

    container.querySelectorAll('[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = parseInt(btn.dataset.page, 10);
        if (target >= 1 && target <= total_pages && target !== page) {
          onPage(target);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  }

  // Hydrate data-icon placeholders anywhere on the page
  function hydrateIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach((el) => {
      const name = el.getAttribute('data-icon');
      if (ICONS[name]) el.innerHTML = ICONS[name];
    });
  }

  // Update sidebar storage meter & topbar user pill
  function updateShellUser(user) {
    if (!user) return;
    const nameEl = document.getElementById('shellUserName');
    const roleEl = document.getElementById('shellUserHandle');
    const avatarEl = document.getElementById('shellUserAvatar');
    if (nameEl) nameEl.textContent = user.full_name || user.username;
    if (roleEl) roleEl.textContent = `@${user.username}`;
    if (avatarEl) {
      if (user.avatar_url) {
        avatarEl.innerHTML = `<img src="${user.avatar_url}?v=${Date.now()}" alt="${escapeHtml(user.full_name)}">`;
      } else {
        avatarEl.textContent = initials(user.full_name || user.username);
      }
    }
  }

  async function refreshSidebarStorage() {
    try {
      const res = await window.LuminaAPI.get('/api/dashboard/summary');
      const s = res.stats;
      const pctEl = document.getElementById('sidebarStoragePct');
      const fillEl = document.getElementById('sidebarStorageFill');
      const metaEl = document.getElementById('sidebarStorageMeta');
      if (pctEl) pctEl.textContent = `${s.storage_used_percent.toFixed(1)}%`;
      if (fillEl) fillEl.style.width = `${Math.max(1, s.storage_used_percent)}%`;
      if (metaEl) metaEl.textContent = `${formatBytes(s.storage_used_bytes)} of ${formatBytes(s.storage_quota_bytes)} used`;
    } catch (_e) {}
  }

  // Initialize authenticated sidebar + topbar shell
  async function initShell(activePage) {
    const shell = document.getElementById('appShell');
    const mainContent = document.getElementById('pageContent');
    if (!shell || !mainContent) return null;

    const user = await window.LuminaAPI.ensureAuth();

    const navLinks = [
      { id: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
      { id: 'folders', href: '/folders', label: 'My Folders', icon: 'folder' },
      { id: 'gallery', href: '/gallery', label: 'Photo Gallery', icon: 'image' },
      { id: 'upload', href: '/upload', label: 'Upload Photos', icon: 'upload' },
      { id: 'shares', href: '/shares', label: 'Shared Links', icon: 'share' },
    ];
    const accountLinks = [
      { id: 'profile', href: '/profile', label: 'Customer Profile', icon: 'user' },
      { id: 'settings', href: '/settings', label: 'Settings', icon: 'settings' },
    ];

    const renderLink = (item) => `
      <a href="${item.href}" class="nav-item ${activePage === item.id ? 'active' : ''}">
        ${icon(item.icon)}
        <span>${item.label}</span>
      </a>
    `;

    shell.className = 'app-shell';
    const wrapper = document.createElement('div');
    wrapper.className = 'main-area';

    const sidebar = document.createElement('aside');
    sidebar.className = 'sidebar';
    sidebar.id = 'appSidebar';
    sidebar.innerHTML = `
      <div class="sidebar-brand">
        <div class="brand-mark">${icon('logo')}</div>
        <div class="brand-text">
          <strong>LuminaVault</strong>
          <span>Photo Suite</span>
        </div>
      </div>
      <nav class="sidebar-nav">
        <div class="nav-section-label">Workspace</div>
        ${navLinks.map(renderLink).join('')}
        <div class="nav-section-label" style="margin-top:12px;">Account</div>
        ${accountLinks.map(renderLink).join('')}
      </nav>
      <div class="sidebar-storage-widget">
        <div class="storage-top">
          <span>Storage Used</span>
          <strong id="sidebarStoragePct">0%</strong>
        </div>
        <div class="storage-bar"><div class="storage-bar-fill" id="sidebarStorageFill" style="width:0%;"></div></div>
        <small id="sidebarStorageMeta">Calculating...</small>
      </div>
      <div class="sidebar-footer">
        <button type="button" class="nav-item" id="shellLogoutBtn">
          ${icon('logout')}
          <span>Sign Out</span>
        </button>
      </div>
    `;

    const backdrop = document.createElement('div');
    backdrop.className = 'sidebar-backdrop';
    backdrop.id = 'sidebarBackdrop';

    const topbar = document.createElement('header');
    topbar.className = 'topbar';
    topbar.innerHTML = `
      <div class="topbar-left">
        <button type="button" class="menu-toggle" id="sidebarToggleBtn" aria-label="Toggle navigation">${icon('menu')}</button>
        <form class="global-search" id="globalSearchForm">
          ${icon('search')}
          <input type="search" id="globalSearchInput" placeholder="Search photos across your vault...">
        </form>
      </div>
      <div class="topbar-right">
        <button type="button" class="icon-btn" id="themeToggleBtn" title="Toggle theme" aria-label="Toggle theme">
          ${icon(getTheme() === 'dark' ? 'sun' : 'moon')}
        </button>
        <a href="/upload" class="btn btn-primary btn-sm" style="height:36px;">
          ${icon('upload')}
          <span>Upload</span>
        </a>
        <a href="/profile" class="user-pill" title="Customer Profile">
          <div class="avatar-circle" id="shellUserAvatar">U</div>
          <div class="user-pill-info">
            <strong id="shellUserName">User</strong>
            <span id="shellUserHandle">@user</span>
          </div>
        </a>
      </div>
    `;

    shell.insertBefore(sidebar, mainContent);
    shell.insertBefore(backdrop, mainContent);
    wrapper.appendChild(topbar);
    wrapper.appendChild(mainContent);
    shell.appendChild(wrapper);

    hydrateIcons(document);
    updateShellUser(user);
    refreshSidebarStorage();

    // Mobile drawer
    const toggleDrawer = (open) => {
      sidebar.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
    };
    document.getElementById('sidebarToggleBtn').addEventListener('click', () => {
      toggleDrawer(!sidebar.classList.contains('open'));
    });
    backdrop.addEventListener('click', () => toggleDrawer(false));

    // Theme toggle
    const themeBtn = document.getElementById('themeToggleBtn');
    themeBtn.addEventListener('click', () => {
      const next = getTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      themeBtn.innerHTML = icon(next === 'dark' ? 'sun' : 'moon');
    });

    // Global search jumps to gallery filtered by query
    document.getElementById('globalSearchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('globalSearchInput').value.trim();
      if (q) window.location.href = `/gallery?search=${encodeURIComponent(q)}`;
      else window.location.href = '/gallery';
    });

    // Logout
    document.getElementById('shellLogoutBtn').addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Sign Out',
        message: 'Are you sure you want to end your current session?',
        confirmText: 'Sign Out',
        danger: false,
      });
      if (!ok) return;
      try {
        await window.LuminaAPI.post('/api/auth/logout', {});
      } catch (_e) {}
      window.location.href = '/login';
    });

    return user;
  }

  // Secure Share Link generator modal (folder or single photo)
  function openShareModal({ folder_id = null, photo_id = null, defaultTitle = '' }) {
    const label = folder_id ? 'Folder' : 'Photo';
    openModal({
      title: `Share ${label}`,
      maxWidth: '480px',
      bodyHtml: `
        <form id="lvShareForm">
          <div id="lvShareErr" class="alert alert-error" hidden></div>
          <p style="margin:0 0 14px;color:var(--text-muted);font-size:13px;">
            Generate a read-only reference link so someone can view <strong>${escapeHtml(defaultTitle)}</strong> without logging into your account.
          </p>
          <div class="form-group" style="margin-bottom:12px;">
            <label for="lvShareTitle">Link Title</label>
            <input id="lvShareTitle" type="text" class="input" value="${escapeHtml(defaultTitle)}" maxlength="200">
          </div>
          <div class="form-grid" style="margin-bottom:12px;">
            <div class="form-group">
              <label for="lvShareExpiry">Link Expiration</label>
              <select id="lvShareExpiry" class="select">
                <option value="7">Expires in 7 days</option>
                <option value="1">Expires in 1 day</option>
                <option value="30">Expires in 30 days</option>
                <option value="never">Never expires</option>
              </select>
            </div>
            <div class="form-group">
              <label for="lvSharePasscode">Optional Passcode</label>
              <input id="lvSharePasscode" type="password" class="input" placeholder="Min 4 chars (optional)" minlength="4" maxlength="64">
            </div>
          </div>
          <label class="checkbox-label">
            <input id="lvShareAllowDl" type="checkbox" checked>
            Allow recipients to download original photos
          </label>
        </form>
        <div id="lvShareResult" hidden>
          <div class="alert alert-success" style="margin-bottom:12px;">Share link created! Send this link to your recipient:</div>
          <div class="form-group">
            <label for="lvShareUrlOut">Reference Share URL</label>
            <div style="display:flex;gap:8px;">
              <input id="lvShareUrlOut" type="text" class="input" readonly>
              <button type="button" class="btn btn-primary btn-sm" id="lvCopyShareBtn" style="height:41px;">Copy</button>
            </div>
          </div>
          <p class="form-hint" style="margin:10px 0 0;">You can revoke this link anytime from <a href="/shares" class="text-link">Shared Links</a>.</p>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Close</button>
        <button type="submit" form="lvShareForm" class="btn btn-primary btn-sm" id="lvCreateShareBtn">${icon('share')} Generate Link</button>
      `,
      onMount(backdrop) {
        const form = backdrop.querySelector('#lvShareForm');
        const errBox = backdrop.querySelector('#lvShareErr');
        const resultBox = backdrop.querySelector('#lvShareResult');
        const submitBtn = backdrop.querySelector('#lvCreateShareBtn');

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          errBox.hidden = true;
          submitBtn.disabled = true;
          submitBtn.textContent = 'Creating...';
          try {
            const expiryVal = backdrop.querySelector('#lvShareExpiry').value;
            const payload = {
              title: backdrop.querySelector('#lvShareTitle').value.trim(),
              passcode: backdrop.querySelector('#lvSharePasscode').value.trim(),
              allow_download: backdrop.querySelector('#lvShareAllowDl').checked,
              expires_in_days: expiryVal === 'never' ? null : parseInt(expiryVal, 10),
            };
            if (folder_id) payload.folder_id = folder_id;
            else payload.photo_id = photo_id;

            const res = await window.LuminaAPI.post('/api/shares', payload);
            form.hidden = true;
            submitBtn.hidden = true;
            resultBox.hidden = false;
            const urlInput = backdrop.querySelector('#lvShareUrlOut');
            urlInput.value = res.share_url;
            urlInput.select();

            backdrop.querySelector('#lvCopyShareBtn').addEventListener('click', async () => {
              try {
                await navigator.clipboard.writeText(res.share_url);
                toast('Share link copied to clipboard!', 'success');
              } catch (_e) {
                urlInput.select();
                document.execCommand('copy');
                toast('Share link copied!', 'success');
              }
            });
          } catch (err) {
            errBox.textContent = err.message;
            errBox.hidden = false;
            submitBtn.disabled = false;
            submitBtn.innerHTML = `${icon('share')} Generate Link`;
          }
        });
      },
    });
  }

  return {
    icon,
    hydrateIcons,
    escapeHtml,
    formatBytes,
    formatDate,
    debounce,
    initials,
    toast,
    openModal,
    confirmDialog,
    promptModal,
    createFolderModal,
    movePhotosModal,
    openShareModal,
    openLightbox,
    renderPagination,
    initShell,
    updateShellUser,
    refreshSidebarStorage,
    applyTheme,
    getTheme,
    getPreferredPageSize,
    setPreferredPageSize,
  };
})();
