/* LuminaVault — Folder Management & In-Folder Photo Viewer */
(async () => {
  const UI = window.LuminaUI;
  const API = window.LuminaAPI;

  const user = await UI.initShell('folders');
  if (!user) return;

  const listView = document.getElementById('foldersListView');
  const detailView = document.getElementById('folderDetailView');
  const gridContainer = document.getElementById('foldersGridContainer');
  const searchInput = document.getElementById('folderSearchInput');
  const sortSelect = document.getElementById('folderSortSelect');
  const newFolderBtn = document.getElementById('newFolderBtn');

  newFolderBtn.innerHTML = `${UI.icon('folderPlus')} New Folder`;
  document.getElementById('folderShareBtn').innerHTML = `${UI.icon('share')} Share`;
  document.getElementById('folderRenameBtn').innerHTML = `${UI.icon('edit')} Rename`;
  document.getElementById('folderDownloadZipBtn').innerHTML = `${UI.icon('download')} Download ZIP`;
  document.getElementById('folderDeleteBtn').innerHTML = `${UI.icon('trash')} Delete Folder`;
  document.getElementById('folderUploadLink').innerHTML = `${UI.icon('upload')} Upload Here`;

  let allFolders = [];
  let activeFolder = null;
  let folderPhotos = [];
  let folderPage = 1;
  const selectedIds = new Set();

  // ==================== Folder List ====================
  async function loadFolders() {
    const q = searchInput.value.trim();
    const sort = sortSelect.value;
    const params = new URLSearchParams({ sort });
    if (q) params.set('search', q);

    try {
      const res = await API.get(`/api/folders?${params.toString()}`);
      allFolders = res.folders || [];
      renderFolders();
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  function renderFolders() {
    if (!allFolders.length) {
      const hasSearch = searchInput.value.trim().length > 0;
      gridContainer.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <div class="empty-state-icon">${UI.icon('folder')}</div>
            <h3>${hasSearch ? 'No matching folders found' : 'Create your first folder'}</h3>
            <p>${hasSearch ? 'Try a different folder search term.' : 'Organize your photos into separate folders for clients, events, products, or personal archives.'}</p>
            ${hasSearch ? '' : `<button type="button" class="btn btn-primary" id="emptyNewFolderBtn">${UI.icon('folderPlus')} Create Folder</button>`}
          </div>
        </div>
      `;
      const btn = document.getElementById('emptyNewFolderBtn');
      if (btn) btn.addEventListener('click', () => UI.createFolderModal(() => loadFolders()));
      return;
    }

    gridContainer.innerHTML = `
      <div class="folder-grid">
        ${allFolders.map((f) => `
          <article class="folder-card" data-folder-id="${f.folder_id}">
            <div class="folder-cover" data-open-folder="${f.folder_id}">
              ${f.cover_thumb_url
                ? `<img src="${f.cover_thumb_url}" alt="${UI.escapeHtml(f.folder_name)}" loading="lazy">`
                : `<div class="folder-cover-icon">${UI.icon('folder')}</div>`}
              <span class="folder-cover-badge">${f.photo_count} photo${f.photo_count === 1 ? '' : 's'}</span>
            </div>
            <div class="folder-body" data-open-folder="${f.folder_id}">
              <h3 class="folder-title" title="${UI.escapeHtml(f.folder_name)}">${UI.escapeHtml(f.folder_name)}</h3>
              <div class="folder-meta">
                <span>${UI.formatDate(f.created_at)}</span>
                <span>${UI.formatBytes(f.total_size)}</span>
              </div>
            </div>
            <div class="folder-actions">
              <button type="button" class="btn btn-soft btn-sm" data-open-folder="${f.folder_id}">Open</button>
              <div class="folder-actions-right">
                <button type="button" class="icon-btn" style="width:32px;height:32px;" data-share-folder="${f.folder_id}" title="Share folder">${UI.icon('share')}</button>
                <button type="button" class="icon-btn" style="width:32px;height:32px;" data-rename-folder="${f.folder_id}" title="Rename folder">${UI.icon('edit')}</button>
                <button type="button" class="icon-btn" style="width:32px;height:32px;color:var(--danger);" data-delete-folder="${f.folder_id}" title="Delete folder">${UI.icon('trash')}</button>
              </div>
            </div>
          </article>
        `).join('')}
      </div>
    `;

    gridContainer.querySelectorAll('[data-open-folder]').forEach((el) => {
      el.addEventListener('click', () => openFolder(parseInt(el.dataset.openFolder, 10)));
    });
    gridContainer.querySelectorAll('[data-share-folder]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const f = allFolders.find((x) => x.folder_id === parseInt(el.dataset.shareFolder, 10));
        if (f) UI.openShareModal({ folder_id: f.folder_id, defaultTitle: f.folder_name });
      });
    });
    gridContainer.querySelectorAll('[data-rename-folder]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const f = allFolders.find((x) => x.folder_id === parseInt(el.dataset.renameFolder, 10));
        if (f) renameFolder(f);
      });
    });
    gridContainer.querySelectorAll('[data-delete-folder]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const f = allFolders.find((x) => x.folder_id === parseInt(el.dataset.deleteFolder, 10));
        if (f) confirmDeleteFolder(f);
      });
    });
  }

  async function renameFolder(folder) {
    const newName = await UI.promptModal({
      title: 'Rename Folder',
      label: 'New Folder Name',
      initialValue: folder.folder_name,
      submitText: 'Rename Folder',
    });
    if (!newName || newName === folder.folder_name) return;
    try {
      const res = await API.put(`/api/folders/${folder.folder_id}`, { folder_name: newName });
      UI.toast(res.message, 'success');
      if (activeFolder && activeFolder.folder_id === folder.folder_id) {
        activeFolder = res.folder;
        updateFolderHeader();
      }
      await loadFolders();
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  async function confirmDeleteFolder(folder) {
    // Refresh full folder list so we can offer moving photos to another folder
    const otherFolders = allFolders.filter((f) => f.folder_id !== folder.folder_id);
    if (folder.photo_count === 0) {
      const ok = await UI.confirmDialog({
        title: 'Delete Empty Folder',
        message: `Are you sure you want to delete "${folder.folder_name}"?`,
        confirmText: 'Delete Folder',
      });
      if (!ok) return;
      try {
        const res = await API.del(`/api/folders/${folder.folder_id}`);
        UI.toast(res.message, 'success');
        if (activeFolder && activeFolder.folder_id === folder.folder_id) showListView();
        await loadFolders();
        UI.refreshSidebarStorage();
      } catch (err) {
        UI.toast(err.message, 'error');
      }
      return;
    }

    const moveOptions = otherFolders
      .map((f) => `<option value="${f.folder_id}">${UI.escapeHtml(f.folder_name)}</option>`)
      .join('');

    UI.openModal({
      title: `Delete "${folder.folder_name}"`,
      bodyHtml: `
        <p style="margin:0 0 14px;color:var(--text-secondary);">
          This folder contains <strong>${folder.photo_count} photo${folder.photo_count === 1 ? '' : 's'}</strong> (${UI.formatBytes(folder.total_size)}). Choose what to do with them:
        </p>
        <div style="display:grid;gap:10px;">
          <label class="checkbox-label" style="align-items:flex-start;padding:10px 12px;border:1px solid var(--border);border-radius:10px;">
            <input type="radio" name="delMode" value="delete_photos" checked style="margin-top:2px;">
            <div>
              <strong style="display:block;color:var(--danger);">Delete folder and all photos permanently</strong>
              <span style="font-size:12px;color:var(--text-muted);">Removes all files inside this folder from server storage.</span>
            </div>
          </label>
          ${otherFolders.length ? `
          <label class="checkbox-label" style="align-items:flex-start;padding:10px 12px;border:1px solid var(--border);border-radius:10px;">
            <input type="radio" name="delMode" value="move_photos" style="margin-top:2px;">
            <div style="flex:1;">
              <strong style="display:block;color:var(--text);">Keep photos &amp; move them to another folder</strong>
              <select id="delMoveTarget" class="select" style="height:34px;margin-top:8px;" disabled>${moveOptions}</select>
            </div>
          </label>` : ''}
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary btn-sm" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-danger btn-sm" id="confirmDeleteFolderBtn">Delete Folder</button>
      `,
      onMount(backdrop, close) {
        const targetSelect = backdrop.querySelector('#delMoveTarget');
        backdrop.querySelectorAll('input[name="delMode"]').forEach((radio) => {
          radio.addEventListener('change', () => {
            if (targetSelect) targetSelect.disabled = radio.value !== 'move_photos' || !radio.checked;
          });
        });
        backdrop.querySelector('#confirmDeleteFolderBtn').addEventListener('click', async () => {
          const mode = backdrop.querySelector('input[name="delMode"]:checked').value;
          const btn = backdrop.querySelector('#confirmDeleteFolderBtn');
          btn.disabled = true;
          try {
            const params = new URLSearchParams({ mode });
            if (mode === 'move_photos' && targetSelect) {
              params.set('target_folder_id', targetSelect.value);
            }
            const res = await API.del(`/api/folders/${folder.folder_id}?${params.toString()}`);
            UI.toast(res.message, 'success');
            close();
            if (activeFolder && activeFolder.folder_id === folder.folder_id) showListView();
            await loadFolders();
            UI.refreshSidebarStorage();
          } catch (err) {
            UI.toast(err.message, 'error');
            btn.disabled = false;
          }
        });
      },
    });
  }

  // ==================== Opened Folder View ====================
  function showListView() {
    activeFolder = null;
    selectedIds.clear();
    listView.hidden = false;
    detailView.hidden = true;
    const url = new URL(window.location.href);
    url.searchParams.delete('id');
    window.history.replaceState({}, '', url);
    loadFolders();
  }

  function updateFolderHeader() {
    if (!activeFolder) return;
    document.getElementById('activeFolderBreadcrumb').textContent = activeFolder.folder_name;
    document.getElementById('activeFolderTitle').textContent = activeFolder.folder_name;
    document.getElementById('activeFolderMeta').textContent =
      `${activeFolder.photo_count} photo${activeFolder.photo_count === 1 ? '' : 's'} · ${UI.formatBytes(activeFolder.total_size)} · Created ${UI.formatDate(activeFolder.created_at)}`;
    document.getElementById('folderUploadLink').href = `/upload?folder_id=${activeFolder.folder_id}`;
  }

  async function openFolder(folderId, page = 1) {
    folderPage = page;
    selectedIds.clear();
    updateBulkBar();
    try {
      const fRes = await API.get(`/api/folders/${folderId}`);
      activeFolder = fRes.folder;
      listView.hidden = true;
      detailView.hidden = false;
      updateFolderHeader();

      const url = new URL(window.location.href);
      url.searchParams.set('id', String(folderId));
      window.history.replaceState({}, '', url);

      await loadFolderPhotos();
    } catch (err) {
      UI.toast(err.message, 'error');
      showListView();
    }
  }

  async function loadFolderPhotos() {
    if (!activeFolder) return;
    const params = new URLSearchParams({
      folder_id: String(activeFolder.folder_id),
      page: String(folderPage),
      page_size: String(UI.getPreferredPageSize()),
      sort: document.getElementById('folderPhotoSort').value,
    });
    const q = document.getElementById('folderPhotoSearch').value.trim();
    const df = document.getElementById('folderPhotoDateFrom').value;
    const dt = document.getElementById('folderPhotoDateTo').value;
    if (q) params.set('search', q);
    if (df) params.set('date_from', df);
    if (dt) params.set('date_to', dt);

    try {
      const res = await API.get(`/api/photos?${params.toString()}`);
      folderPhotos = res.photos || [];
      renderFolderPhotos();
      UI.renderPagination(document.getElementById('folderPagination'), res.pagination, (p) => {
        folderPage = p;
        selectedIds.clear();
        updateBulkBar();
        loadFolderPhotos();
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  function renderFolderPhotos() {
    const box = document.getElementById('folderPhotosContainer');
    if (!folderPhotos.length) {
      box.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <div class="empty-state-icon">${UI.icon('image')}</div>
            <h3>This folder has no photos yet</h3>
            <p>Upload photos directly into "${UI.escapeHtml(activeFolder.folder_name)}" or move photos from another folder.</p>
            <a href="/upload?folder_id=${activeFolder.folder_id}" class="btn btn-primary btn-sm">${UI.icon('upload')} Upload to Folder</a>
          </div>
        </div>
      `;
      return;
    }

    box.innerHTML = `
      <div class="photo-grid ${selectedIds.size > 0 ? 'selection-mode' : ''}">
        ${folderPhotos.map((p, idx) => `
          <div class="photo-card ${selectedIds.has(p.photo_id) ? 'selected' : ''}" data-photo-id="${p.photo_id}">
            <div class="photo-thumb-wrap" data-open-lb="${idx}">
              <button type="button" class="photo-select-check" data-select="${p.photo_id}" aria-label="Select photo">${UI.icon('check')}</button>
              <div class="photo-hover-actions">
                <a class="photo-action-dot" href="${p.download_url}" title="Download" data-stop>${UI.icon('download')}</a>
                <button type="button" class="photo-action-dot" data-move="${p.photo_id}" title="Move">${UI.icon('move')}</button>
                <button type="button" class="photo-action-dot danger" data-del="${p.photo_id}" title="Delete">${UI.icon('trash')}</button>
              </div>
              <img src="${p.thumb_url}" alt="${UI.escapeHtml(p.photo_name)}" loading="lazy">
            </div>
            <div class="photo-info">
              <div class="photo-name" title="${UI.escapeHtml(p.photo_name)}">${UI.escapeHtml(p.photo_name)}</div>
              <div class="photo-sub">
                <span>${UI.formatDate(p.uploaded_at)}</span>
                <span>${UI.formatBytes(p.file_size)}</span>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    box.querySelectorAll('[data-stop]').forEach((a) => a.addEventListener('click', (e) => e.stopPropagation()));
    box.querySelectorAll('[data-select]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.select, 10);
        if (selectedIds.has(id)) selectedIds.delete(id);
        else selectedIds.add(id);
        renderFolderPhotos();
        updateBulkBar();
      });
    });
    box.querySelectorAll('[data-open-lb]').forEach((el) => {
      el.addEventListener('click', () => {
        UI.openLightbox([...folderPhotos], parseInt(el.dataset.openLb, 10), {
          onChange: async () => {
            await openFolder(activeFolder.folder_id, folderPage);
            UI.refreshSidebarStorage();
          },
        });
      });
    });
    box.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        UI.movePhotosModal([parseInt(btn.dataset.move, 10)], () => {
          openFolder(activeFolder.folder_id, folderPage);
        }, activeFolder.folder_id);
      });
    });
    box.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.del, 10);
        const ok = await UI.confirmDialog({
          title: 'Delete Photo',
          message: 'Permanently delete this photo from storage? This cannot be undone.',
          confirmText: 'Delete',
        });
        if (!ok) return;
        try {
          await API.del(`/api/photos/${id}`);
          UI.toast('Photo deleted.', 'success');
          selectedIds.delete(id);
          await openFolder(activeFolder.folder_id, folderPage);
          UI.refreshSidebarStorage();
        } catch (err) {
          UI.toast(err.message, 'error');
        }
      });
    });
  }

  function updateBulkBar() {
    const bar = document.getElementById('folderBulkBar');
    bar.hidden = selectedIds.size === 0;
    document.getElementById('folderSelectedCount').textContent = `${selectedIds.size} selected`;
  }

  // Events
  newFolderBtn.addEventListener('click', () => UI.createFolderModal(() => loadFolders()));
  searchInput.addEventListener('input', UI.debounce(loadFolders, 250));
  sortSelect.addEventListener('change', loadFolders);
  document.getElementById('backToFoldersBtn').addEventListener('click', showListView);
  document.getElementById('folderShareBtn').addEventListener('click', () => activeFolder && UI.openShareModal({ folder_id: activeFolder.folder_id, defaultTitle: activeFolder.folder_name }));
  document.getElementById('folderRenameBtn').addEventListener('click', () => activeFolder && renameFolder(activeFolder));
  document.getElementById('folderDeleteBtn').addEventListener('click', () => activeFolder && confirmDeleteFolder(activeFolder));
  document.getElementById('folderDownloadZipBtn').addEventListener('click', async () => {
    if (!activeFolder) return;
    if (activeFolder.photo_count === 0) {
      UI.toast('This folder has no photos to download.', 'warning');
      return;
    }
    try {
      UI.toast('Preparing ZIP download...', 'info');
      await API.downloadBlob('/api/photos/bulk-download', { body: { folder_id: activeFolder.folder_id } }, `${activeFolder.folder_name}.zip`);
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  });

  document.getElementById('folderPhotoSearch').addEventListener('input', UI.debounce(() => { folderPage = 1; loadFolderPhotos(); }, 250));
  document.getElementById('folderPhotoDateFrom').addEventListener('change', () => { folderPage = 1; loadFolderPhotos(); });
  document.getElementById('folderPhotoDateTo').addEventListener('change', () => { folderPage = 1; loadFolderPhotos(); });
  document.getElementById('folderPhotoSort').addEventListener('change', () => { folderPage = 1; loadFolderPhotos(); });

  document.getElementById('folderSelectAllBtn').addEventListener('click', () => {
    folderPhotos.forEach((p) => selectedIds.add(p.photo_id));
    renderFolderPhotos();
    updateBulkBar();
  });
  document.getElementById('folderClearSelectBtn').addEventListener('click', () => {
    selectedIds.clear();
    renderFolderPhotos();
    updateBulkBar();
  });
  document.getElementById('folderBulkMoveBtn').addEventListener('click', () => {
    if (!selectedIds.size) return;
    UI.movePhotosModal([...selectedIds], () => openFolder(activeFolder.folder_id, 1), activeFolder.folder_id);
  });
  document.getElementById('folderBulkDownloadBtn').addEventListener('click', async () => {
    if (!selectedIds.size) return;
    try {
      UI.toast('Preparing ZIP download...', 'info');
      await API.downloadBlob('/api/photos/bulk-download', { body: { photo_ids: [...selectedIds] } }, 'selected_photos.zip');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  });
  document.getElementById('folderBulkDeleteBtn').addEventListener('click', async () => {
    if (!selectedIds.size) return;
    const ok = await UI.confirmDialog({
      title: `Delete ${selectedIds.size} Photo(s)`,
      message: `Permanently delete ${selectedIds.size} selected photo(s)? This cannot be undone.`,
      confirmText: 'Delete Permanently',
    });
    if (!ok) return;
    try {
      const res = await API.post('/api/photos/bulk-delete', { photo_ids: [...selectedIds] });
      UI.toast(res.message, 'success');
      await openFolder(activeFolder.folder_id, 1);
      UI.refreshSidebarStorage();
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  });

  // Boot
  await loadFolders();
  const initialId = new URLSearchParams(window.location.search).get('id');
  if (initialId && /^\d+$/.test(initialId)) {
    await openFolder(parseInt(initialId, 10));
  }
})();
