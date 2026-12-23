/* LuminaVault — Dashboard Page */
(async () => {
  const UI = window.LuminaUI;
  const API = window.LuminaAPI;

  const user = await UI.initShell('dashboard');
  if (!user) return;

  const createBtn = document.getElementById('dashCreateFolderBtn');
  const uploadBtn = document.getElementById('dashQuickUploadBtn');
  createBtn.innerHTML = `${UI.icon('folderPlus')} Create Folder`;
  uploadBtn.innerHTML = `${UI.icon('upload')} Quick Upload`;

  createBtn.addEventListener('click', () => {
    UI.createFolderModal(() => loadDashboard());
  });

  async function loadDashboard() {
    try {
      const data = await API.get('/api/dashboard/summary');
      const { user: u, stats, recent_photos, recent_folders } = data;

      UI.updateShellUser(u);
      document.getElementById('welcomeHeading').textContent = `Welcome back, ${u.username}`;
      document.getElementById('statTotalPhotos').textContent = stats.total_photos.toLocaleString();
      document.getElementById('statTotalFolders').textContent = stats.total_folders.toLocaleString();
      document.getElementById('statStorageUsed').textContent = UI.formatBytes(stats.storage_used_bytes);
      document.getElementById('statStorageRemaining').textContent = UI.formatBytes(stats.storage_remaining_bytes);
      document.getElementById('statStorageBar').style.width = `${Math.max(stats.storage_used_bytes > 0 ? 1 : 0, stats.storage_used_percent)}%`;
      document.getElementById('statQuotaLabel').textContent = `${stats.storage_used_percent.toFixed(1)}% used of ${UI.formatBytes(stats.storage_quota_bytes)} quota`;

      // Sidebar storage meter
      const pctEl = document.getElementById('sidebarStoragePct');
      const fillEl = document.getElementById('sidebarStorageFill');
      const metaEl = document.getElementById('sidebarStorageMeta');
      if (pctEl) pctEl.textContent = `${stats.storage_used_percent.toFixed(1)}%`;
      if (fillEl) fillEl.style.width = `${Math.max(stats.storage_used_bytes > 0 ? 1 : 0, stats.storage_used_percent)}%`;
      if (metaEl) metaEl.textContent = `${UI.formatBytes(stats.storage_used_bytes)} of ${UI.formatBytes(stats.storage_quota_bytes)} used`;

      // Recent Photos
      const photosBox = document.getElementById('recentPhotosContainer');
      if (!recent_photos.length) {
        photosBox.innerHTML = `
          <div class="empty-state" style="padding:36px 20px;">
            <div class="empty-state-icon">${UI.icon('image')}</div>
            <h3>No photos uploaded yet</h3>
            <p>Create a folder and upload your first batch of photos to populate your vault.</p>
            <a href="/upload" class="btn btn-primary btn-sm">${UI.icon('upload')} Upload Photos</a>
          </div>
        `;
      } else {
        photosBox.innerHTML = `
          <div class="photo-grid compact">
            ${recent_photos.map((p, idx) => `
              <div class="photo-card" data-photo-idx="${idx}">
                <div class="photo-thumb-wrap">
                  <img src="${p.thumb_url}" alt="${UI.escapeHtml(p.photo_name)}" loading="lazy">
                </div>
                <div class="photo-info">
                  <div class="photo-name" title="${UI.escapeHtml(p.photo_name)}">${UI.escapeHtml(p.photo_name)}</div>
                  <div class="photo-sub">
                    <span>${UI.escapeHtml(p.folder_name)}</span>
                    <span>${UI.formatBytes(p.file_size)}</span>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `;
        photosBox.querySelectorAll('[data-photo-idx]').forEach((card) => {
          card.addEventListener('click', () => {
            const idx = parseInt(card.dataset.photoIdx, 10);
            UI.openLightbox([...recent_photos], idx, { onChange: loadDashboard });
          });
        });
      }

      // Recent Folders
      const foldersBox = document.getElementById('recentFoldersContainer');
      if (!recent_folders.length) {
        foldersBox.innerHTML = `
          <div class="empty-state" style="padding:30px 20px;">
            <div class="empty-state-icon">${UI.icon('folder')}</div>
            <h3>No folders yet</h3>
            <p>Create a folder to organize your photos cleanly by project, event, or client.</p>
            <button type="button" class="btn btn-soft btn-sm" id="emptyCreateFolderBtn">${UI.icon('folderPlus')} Create First Folder</button>
          </div>
        `;
        document.getElementById('emptyCreateFolderBtn').addEventListener('click', () => {
          UI.createFolderModal(() => loadDashboard());
        });
      } else {
        foldersBox.innerHTML = `
          <div class="folder-list">
            ${recent_folders.map((f) => `
              <a href="/folders?id=${f.folder_id}" class="folder-list-item">
                <div class="folder-list-icon">
                  ${f.cover_thumb_url ? `<img src="${f.cover_thumb_url}" alt="" loading="lazy">` : UI.icon('folder')}
                </div>
                <div class="folder-list-info">
                  <strong>${UI.escapeHtml(f.folder_name)}</strong>
                  <span>${f.photo_count} photo${f.photo_count === 1 ? '' : 's'} &middot; ${UI.formatBytes(f.total_size)} &middot; Created ${UI.formatDate(f.created_at)}</span>
                </div>
                <span style="color:var(--text-muted);">${UI.icon('chevronRight')}</span>
              </a>
            `).join('')}
          </div>
        `;
      }

      // Profile Summary
      const avatarHtml = u.avatar_url
        ? `<img src="${u.avatar_url}?v=${Date.now()}" alt="${UI.escapeHtml(u.full_name)}">`
        : UI.initials(u.full_name || u.username);

      document.getElementById('profileSummaryContainer').innerHTML = `
        <div class="profile-summary-row">
          <div class="avatar-circle">${avatarHtml}</div>
          <div style="min-width:0;">
            <strong style="display:block;font-size:15.5px;">${UI.escapeHtml(u.full_name)}</strong>
            <span style="font-size:12.5px;color:var(--text-muted);">@${UI.escapeHtml(u.username)}</span>
          </div>
        </div>
        <div class="profile-summary-details">
          <div class="profile-detail-item"><span>Email</span><strong>${UI.escapeHtml(u.email)}</strong></div>
          <div class="profile-detail-item"><span>Phone</span><strong>${UI.escapeHtml(u.phone_number || 'Not provided')}</strong></div>
          <div class="profile-detail-item"><span>Address</span><strong>${UI.escapeHtml(u.address || 'Not provided')}</strong></div>
          <div class="profile-detail-item"><span>Member Since</span><strong>${UI.formatDate(u.created_at)}</strong></div>
        </div>
      `;
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  await loadDashboard();
})();
