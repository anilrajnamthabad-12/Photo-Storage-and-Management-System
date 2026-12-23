/* LuminaVault — Multi-Photo Upload with Previews, Custom Names & Real-Time Progress */
(async () => {
  const UI = window.LuminaUI;
  const API = window.LuminaAPI;

  const user = await UI.initShell('upload');
  if (!user) return;

  const folderSelect = document.getElementById('uploadFolderSelect');
  const noFoldersNotice = document.getElementById('noFoldersNotice');
  const dropzone = document.getElementById('uploadDropzone');
  const fileInput = document.getElementById('uploadFileInput');
  const queueSection = document.getElementById('uploadQueueSection');
  const queueGrid = document.getElementById('uploadQueueGrid');
  const queueSummary = document.getElementById('uploadQueueSummary');
  const overallBar = document.getElementById('uploadOverallBar');
  const progressLabel = document.getElementById('uploadProgressLabel');
  const progressPercent = document.getElementById('uploadProgressPercent');
  const progressFill = document.getElementById('uploadProgressFill');
  const startUploadBtn = document.getElementById('startUploadBtn');
  const clearQueueBtn = document.getElementById('clearQueueBtn');
  const resultsSection = document.getElementById('uploadResultsSection');
  const newFolderBtn = document.getElementById('uploadNewFolderBtn');

  newFolderBtn.innerHTML = `${UI.icon('folderPlus')} Create Folder`;
  const ALLOWED_EXT = new Set(['jpg', 'jpeg', 'png', 'webp']);
  const MAX_SIZE_BYTES = 25 * 1024 * 1024;

  /** @type {Array<{id:number, file:File, previewUrl:string, customName:string}>} */
  let queue = [];
  let seq = 1;
  let uploading = false;

  const preferredFolderId = new URLSearchParams(window.location.search).get('folder_id');

  async function loadFolders(selectId = null) {
    try {
      const res = await API.get('/api/folders?sort=name_asc');
      const folders = res.folders || [];
      if (!folders.length) {
        folderSelect.innerHTML = '<option value="">No folders available</option>';
        noFoldersNotice.hidden = false;
        return;
      }
      noFoldersNotice.hidden = true;
      folderSelect.innerHTML = folders
        .map((f) => `<option value="${f.folder_id}">${UI.escapeHtml(f.folder_name)} (${f.photo_count} photos)</option>`)
        .join('');
      const target = selectId || preferredFolderId;
      if (target && folders.some((f) => String(f.folder_id) === String(target))) {
        folderSelect.value = String(target);
      }
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []);
    let rejected = 0;
    for (const file of incoming) {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (!ALLOWED_EXT.has(ext)) {
        UI.toast(`Skipped "${file.name}": only JPG, JPEG, PNG, and WEBP are supported.`, 'warning');
        rejected++;
        continue;
      }
      if (file.size > MAX_SIZE_BYTES) {
        UI.toast(`Skipped "${file.name}": exceeds 25 MB limit.`, 'warning');
        rejected++;
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      const customName = file.name.replace(/\.[^.]+$/, '');
      queue.push({ id: seq++, file, previewUrl, customName });
    }
    if (incoming.length && rejected === 0) {
      resultsSection.hidden = true;
    }
    renderQueue();
  }

  function clearQueue() {
    queue.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    queue = [];
    renderQueue();
  }

  function renderQueue() {
    queueSection.hidden = queue.length === 0;
    if (!queue.length) {
      queueGrid.innerHTML = '';
      return;
    }
    const totalBytes = queue.reduce((sum, x) => sum + x.file.size, 0);
    queueSummary.textContent = `${queue.length} photo${queue.length === 1 ? '' : 's'} ready (${UI.formatBytes(totalBytes)})`;

    queueGrid.innerHTML = queue.map((item) => `
      <div class="upload-item" data-item-id="${item.id}">
        <div class="upload-item-preview">
          <img src="${item.previewUrl}" alt="${UI.escapeHtml(item.customName)}">
          <button type="button" class="upload-item-remove" data-remove="${item.id}" title="Remove">${UI.icon('x')}</button>
        </div>
        <div class="upload-item-body">
          <input type="text" class="input" data-name="${item.id}" value="${UI.escapeHtml(item.customName)}" maxlength="200" placeholder="Display name">
          <div class="upload-item-meta">
            <span>${UI.escapeHtml((item.file.name.split('.').pop() || '').toUpperCase())}</span>
            <span>${UI.formatBytes(item.file.size)}</span>
          </div>
        </div>
      </div>
    `).join('');

    queueGrid.querySelectorAll('[data-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (uploading) return;
        const id = parseInt(btn.dataset.remove, 10);
        const target = queue.find((x) => x.id === id);
        if (target) URL.revokeObjectURL(target.previewUrl);
        queue = queue.filter((x) => x.id !== id);
        renderQueue();
      });
    });

    queueGrid.querySelectorAll('[data-name]').forEach((input) => {
      input.addEventListener('input', () => {
        const id = parseInt(input.dataset.name, 10);
        const target = queue.find((x) => x.id === id);
        if (target) target.customName = input.value;
      });
    });
  }

  async function startUpload() {
    if (uploading || !queue.length) return;
    const folderId = folderSelect.value;
    if (!folderId) {
      UI.toast('Please create or select a destination folder first.', 'warning');
      return;
    }

    uploading = true;
    startUploadBtn.disabled = true;
    clearQueueBtn.disabled = true;
    overallBar.hidden = false;
    resultsSection.hidden = true;
    progressFill.style.width = '0%';
    progressPercent.textContent = '0%';

    // Upload in batches of 10 so even hundreds of photos upload smoothly with live progress
    const BATCH_SIZE = 10;
    const totalFiles = queue.length;
    let processedCount = 0;
    let allUploaded = [];
    let allErrors = [];

    try {
      for (let i = 0; i < totalFiles; i += BATCH_SIZE) {
        const chunk = queue.slice(i, i + BATCH_SIZE);
        const fd = new FormData();
        fd.append('folder_id', folderId);
        chunk.forEach((item) => {
          fd.append('photos', item.file, item.file.name);
          fd.append('custom_names', (item.customName || '').trim());
        });

        progressLabel.textContent = `Uploading batch ${Math.floor(i / BATCH_SIZE) + 1} of ${Math.ceil(totalFiles / BATCH_SIZE)}...`;
        const res = await API.uploadWithProgress('/api/photos/upload', fd, (pct) => {
          const overall = Math.min(100, Math.round(((processedCount + (chunk.length * pct) / 100) / totalFiles) * 100));
          progressFill.style.width = `${overall}%`;
          progressPercent.textContent = `${overall}%`;
        });
        processedCount += chunk.length;
        allUploaded = allUploaded.concat(res.uploaded || []);
        allErrors = allErrors.concat(res.errors || []);
      }

      progressFill.style.width = '100%';
      progressPercent.textContent = '100%';
      progressLabel.textContent = 'Upload complete!';

      resultsSection.hidden = false;
      resultsSection.innerHTML = `
        <div class="alert ${allErrors.length ? 'alert-info' : 'alert-success'}">
          <strong>${allUploaded.length} photo(s) stored permanently.</strong>
          ${allErrors.length ? ` ${allErrors.length} file(s) failed validation.` : ''}
          <div style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap;">
            <a href="/folders?id=${encodeURIComponent(folderId)}" class="btn btn-primary btn-sm">Open Folder</a>
            <a href="/gallery?folder_id=${encodeURIComponent(folderId)}" class="btn btn-secondary btn-sm">View in Gallery</a>
          </div>
        </div>
        ${allErrors.length ? `
          <div class="alert alert-error">
            ${allErrors.map((e) => `<div>&bull; <strong>${UI.escapeHtml(e.filename)}:</strong> ${UI.escapeHtml(e.error)}</div>`).join('')}
          </div>
        ` : ''}
      `;

      UI.toast(`${allUploaded.length} photo(s) uploaded successfully!`, 'success');
      clearQueue();
      await loadFolders(folderId);
      UI.refreshSidebarStorage();
    } catch (err) {
      UI.toast(err.message, 'error');
      progressLabel.textContent = 'Upload failed.';
    } finally {
      uploading = false;
      startUploadBtn.disabled = false;
      clearQueueBtn.disabled = false;
    }
  }

  // Events
  newFolderBtn.addEventListener('click', () => {
    UI.createFolderModal((folder) => loadFolders(folder.folder_id));
  });
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener('change', () => {
    addFiles(fileInput.files);
    fileInput.value = '';
  });
  ['dragenter', 'dragover'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
  });
  ['dragleave', 'drop'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); });
  });
  dropzone.addEventListener('drop', (e) => {
    addFiles(e.dataTransfer.files);
  });

  clearQueueBtn.addEventListener('click', clearQueue);
  startUploadBtn.addEventListener('click', startUpload);

  await loadFolders();
})();
