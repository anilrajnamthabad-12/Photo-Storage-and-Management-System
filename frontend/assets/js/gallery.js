/* LuminaVault — Paginated Photo Gallery with Filters, Search, Bulk Actions & Lightbox */
(async () => {
  const UI = window.LuminaUI;
  const API = window.LuminaAPI;

  const user = await UI.initShell('gallery');
  if (!user) return;

  const searchInput = document.getElementById('gallerySearch');
  const folderFilter = document.getElementById('galleryFolderFilter');
  const typeFilter = document.getElementById('galleryTypeFilter');
  const dateFromInput = document.getElementById('galleryDateFrom');
  const dateToInput = document.getElementById('galleryDateTo');
  const sortSelect = document.getElementById('gallerySort');
  const selectModeBtn = document.getElementById('toggleSelectModeBtn');
  const gridContainer = document.getElementById('galleryGridContainer');
  const paginationEl = document.getElementById('galleryPagination');

  document.getElementById('galleryUploadBtn').innerHTML = `${UI.icon('upload')} Upload Photos`;

  let currentPage = 1;
  let selectionMode = false;
  let photos = [];
  const selectedIds = new Set();

  // Read URL query params (from topbar global search or folder links)
  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) searchInput.value = params.get('search');

  async function loadFolderFilter() {
    try {
      const res = await API.get('/api/folders?sort=name_asc');
      const items = res.folders || [];
      folderFilter.innerHTML = `<option value="">All Folders</option>` +
        items.map((f) => `<option value="${f.folder_id}">${UI.escapeHtml(f.folder_name)} (${f.photo_count})</option>`).join('');
      if (params.get('folder_id')) folderFilter.value = params.get('folder_id');
    } catch (_e) {}
  }

  async function loadPhotos() {
    gridContainer.innerHTML = `
      <div class="photo-grid">
        ${Array.from({ length: 8 }).map(() => '<div class="skeleton" style="aspect-ratio:4/3;height:180px;"></div>').join('')}
      </div>
    `;

    const query = new URLSearchParams({
      page: String(currentPage),
      page_size: String(UI.getPreferredPageSize()),
      sort: sortSelect.value,
    });
    if (searchInput.value.trim()) query.set('search', searchInput.value.trim());
    if (folderFilter.value) query.set('folder_id', folderFilter.value);
    if (typeFilter.value) query.set('type', typeFilter.value);
    if (dateFromInput.value) query.set('date_from', dateFromInput.value);
    if (dateToInput.value) query.set('date_to', dateToInput.value);

    try {
      const res = await API.get(`/api/photos?${query.toString()}`);
      photos = res.photos || [];
      const p = res.pagination;
      document.getElementById('gallerySubtitle').textContent =
        `${p.total.toLocaleString()} photo${p.total === 1 ? '' : 's'} matching current view.`;
      renderGallery();
      UI.renderPagination(paginationEl, p, (nextPage) => {
        currentPage = nextPage;
        selectedIds.clear();
        updateBulkBar();
        loadPhotos();
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  function renderGallery() {
    if (!photos.length) {
      gridContainer.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <div class="empty-state-icon">${UI.icon('image')}</div>
            <h3>No photos found</h3>
            <p>Upload photos into your folders or adjust your search and date filters.</p>
            <a href="/upload" class="btn btn-primary btn-sm">${UI.icon('upload')} Upload Photos</a>
          </div>
        </div>
      `;
      return;
    }

    const activeSel = selectionMode || selectedIds.size > 0;
    gridContainer.innerHTML = `
      <div class="photo-grid ${activeSel ? 'selection-mode' : ''}">
        ${photos.map((p, idx) => `
          <article class="photo-card ${selectedIds.has(p.photo_id) ? 'selected' : ''}">
            <div class="photo-thumb-wrap" data-lb-idx="${idx}">
              <button type="button" class="photo-select-check" data-select="${p.photo_id}" aria-label="Select photo">${UI.icon('check')}</button>
              <div class="photo-hover-actions">
                <a href="${p.download_url}" class="photo-action-dot" title="Download" data-stop>${UI.icon('download')}</a>
                <button type="button" class="photo-action-dot" data-rename="${p.photo_id}" title="Rename">${UI.icon('edit')}</button>
                <button type="button" class="photo-action-dot" data-move="${p.photo_id}" title="Move">${UI.icon('move')}</button>
                <button type="button" class="photo-action-dot danger" data-del="${p.photo_id}" title="Delete">${UI.icon('trash')}</button>
              </div>
              <img src="${p.thumb_url}" alt="${UI.escapeHtml(p.photo_name)}" loading="lazy">
            </div>
            <div class="photo-info">
              <div class="photo-name" title="${UI.escapeHtml(p.photo_name)}">${UI.escapeHtml(p.photo_name)}</div>
              <div class="photo-sub">
                <span>${UI.escapeHtml(p.folder_name)}</span>
                <span>${UI.formatBytes(p.file_size)}</span>
              </div>
            </div>
          </article>
        `).join('')}
      </div>
    `;

    gridContainer.querySelectorAll('[data-stop]').forEach((a) => a.addEventListener('click', (e) => e.stopPropagation()));
    gridContainer.querySelectorAll('[data-select]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.select, 10);
        if (selectedIds.has(id)) selectedIds.delete(id);
        else selectedIds.add(id);
        renderGallery();
        updateBulkBar();
      });
    });
    gridContainer.querySelectorAll('[data-lb-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        if (selectionMode) {
          const id = photos[parseInt(el.dataset.lbIdx, 10)].photo_id;
          if (selectedIds.has(id)) selectedIds.delete(id);
          else selectedIds.add(id);
          renderGallery();
          updateBulkBar();
          return;
        }
        UI.openLightbox([...photos], parseInt(el.dataset.lbIdx, 10), {
          onChange: () => { loadPhotos(); UI.refreshSidebarStorage(); },
        });
      });
    });
    gridContainer.querySelectorAll('[data-rename]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.rename, 10);
        const photo = photos.find((x) => x.photo_id === id);
        if (!photo) return;
        const nextName = await UI.promptModal({
          title: 'Rename Photo',
          label: 'Photo Name',
          initialValue: photo.photo_name,
          submitText: 'Rename',
        });
        if (!nextName || nextName === photo.photo_name) return;
        try {
          await API.put(`/api/photos/${id}`, { photo_name: nextName });
          UI.toast('Photo renamed.', 'success');
          loadPhotos();
        } catch (err) {
          UI.toast(err.message, 'error');
        }
      });
    });
    gridContainer.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.move, 10);
        const photo = photos.find((x) => x.photo_id === id);
        UI.movePhotosModal([id], () => loadPhotos(), photo ? photo.folder_id : null);
      });
    });
    gridContainer.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.del, 10);
        const ok = await UI.confirmDialog({
          title: 'Delete Photo',
          message: 'Permanently delete this photo? This action cannot be undone.',
          confirmText: 'Delete Permanently',
        });
        if (!ok) return;
        try {
          await API.del(`/api/photos/${id}`);
          UI.toast('Photo deleted.', 'success');
          selectedIds.delete(id);
          updateBulkBar();
          loadPhotos();
          UI.refreshSidebarStorage();
        } catch (err) {
          UI.toast(err.message, 'error');
        }
      });
    });
  }

  function updateBulkBar() {
    const bar = document.getElementById('galleryBulkBar');
    bar.hidden = selectedIds.size === 0;
    document.getElementById('gallerySelectedCount').textContent = `${selectedIds.size} selected`;
  }

  // Events
  const reloadFromFirst = () => {
    currentPage = 1;
    selectedIds.clear();
    updateBulkBar();
    loadPhotos();
  };

  searchInput.addEventListener('input', UI.debounce(reloadFromFirst, 260));
  folderFilter.addEventListener('change', reloadFromFirst);
  typeFilter.addEventListener('change', reloadFromFirst);
  dateFromInput.addEventListener('change', reloadFromFirst);
  dateToInput.addEventListener('change', reloadFromFirst);
  sortSelect.addEventListener('change', reloadFromFirst);

  document.getElementById('galleryResetFiltersBtn').addEventListener('click', () => {
    searchInput.value = '';
    folderFilter.value = '';
    typeFilter.value = '';
    dateFromInput.value = '';
    dateToInput.value = '';
    sortSelect.value = 'newest';
    reloadFromFirst();
  });

  selectModeBtn.addEventListener('click', () => {
    selectionMode = !selectionMode;
    selectModeBtn.textContent = selectionMode ? 'Done Selecting' : 'Select Photos';
    selectModeBtn.className = selectionMode ? 'btn btn-soft' : 'btn btn-secondary';
    if (!selectionMode) {
      selectedIds.clear();
      updateBulkBar();
    }
    renderGallery();
  });

  document.getElementById('gallerySelectAllBtn').addEventListener('click', () => {
    photos.forEach((p) => selectedIds.add(p.photo_id));
    renderGallery();
    updateBulkBar();
  });
  document.getElementById('galleryClearSelectBtn').addEventListener('click', () => {
    selectedIds.clear();
    renderGallery();
    updateBulkBar();
  });
  document.getElementById('galleryBulkMoveBtn').addEventListener('click', () => {
    if (!selectedIds.size) return;
    UI.movePhotosModal([...selectedIds], () => {
      selectedIds.clear();
      updateBulkBar();
      loadPhotos();
      loadFolderFilter();
    });
  });
  document.getElementById('galleryBulkDownloadBtn').addEventListener('click', async () => {
    if (!selectedIds.size) return;
    try {
      UI.toast('Preparing ZIP download...', 'info');
      await API.downloadBlob('/api/photos/bulk-download', { body: { photo_ids: [...selectedIds] } }, 'luminavault_photos.zip');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  });
  document.getElementById('galleryBulkDeleteBtn').addEventListener('click', async () => {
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
      selectedIds.clear();
      updateBulkBar();
      loadPhotos();
      loadFolderFilter();
      UI.refreshSidebarStorage();
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  });

  await loadFolderFilter();
  await loadPhotos();
})();
