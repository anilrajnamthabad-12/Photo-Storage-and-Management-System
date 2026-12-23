/* LuminaVault — Settings, Storage Analytics, Password Change & Export */
(async () => {
  const UI = window.LuminaUI;
  const API = window.LuminaAPI;

  const user = await UI.initShell('settings');
  if (!user) return;

  const themeSelect = document.getElementById('themeSelect');
  const pageSizeSelect = document.getElementById('pageSizeSelect');
  const pwAlert = document.getElementById('passwordAlert');

  themeSelect.value = UI.getTheme();
  pageSizeSelect.value = String(UI.getPreferredPageSize());

  themeSelect.addEventListener('change', () => {
    const next = UI.applyTheme(themeSelect.value);
    const topBtn = document.getElementById('themeToggleBtn');
    if (topBtn) topBtn.innerHTML = UI.icon(next === 'dark' ? 'sun' : 'moon');
    UI.toast(`Switched to ${next === 'dark' ? 'Midnight Dark' : 'Executive Light'} theme.`, 'info');
  });

  pageSizeSelect.addEventListener('change', () => {
    UI.setPreferredPageSize(parseInt(pageSizeSelect.value, 10));
    UI.toast(`Gallery pagination set to ${pageSizeSelect.value} photos per page.`, 'success');
  });

  async function loadAnalytics() {
    try {
      const data = await API.get('/api/dashboard/storage-analytics');
      document.getElementById('settingsBackendBadge').textContent = data.system.storage_backend;
      document.getElementById('settingsUsedText').textContent = UI.formatBytes(data.storage_used_bytes);
      document.getElementById('settingsQuotaText').textContent =
        `of ${UI.formatBytes(data.storage_quota_bytes)} (${data.storage_used_percent.toFixed(1)}%)`;
      document.getElementById('settingsStorageFill').style.width =
        `${Math.max(data.storage_used_bytes > 0 ? 1 : 0, data.storage_used_percent)}%`;

      // By type
      const typeBox = document.getElementById('storageByTypeContainer');
      if (!data.by_type.length) {
        typeBox.innerHTML = '<p style="margin:0;color:var(--text-muted);font-size:13px;">No photos stored yet.</p>';
      } else {
        typeBox.innerHTML = data.by_type.map((t) => {
          const pct = data.storage_used_bytes > 0 ? (t.total_size / data.storage_used_bytes) * 100 : 0;
          return `
            <div class="stat-bar-row">
              <div class="stat-bar-label">
                <strong>${UI.escapeHtml(t.label)}</strong>
                <span>${t.photo_count} photo${t.photo_count === 1 ? '' : 's'} &middot; ${UI.formatBytes(t.total_size)} (${pct.toFixed(1)}%)</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.max(2, pct)}%;"></div></div>
            </div>
          `;
        }).join('');
      }

      // By folder
      const folderBox = document.getElementById('storageByFolderContainer');
      if (!data.by_folder.length) {
        folderBox.innerHTML = '<p style="margin:0;color:var(--text-muted);font-size:13px;">No folders created yet.</p>';
      } else {
        const top = data.by_folder.slice(0, 6);
        folderBox.innerHTML = top.map((f) => {
          const pct = data.storage_used_bytes > 0 ? (f.total_size / data.storage_used_bytes) * 100 : 0;
          return `
            <div class="stat-bar-row">
              <div class="stat-bar-label">
                <strong><a href="/folders?id=${f.folder_id}">${UI.escapeHtml(f.folder_name)}</a></strong>
                <span>${f.photo_count} photo${f.photo_count === 1 ? '' : 's'} &middot; ${UI.formatBytes(f.total_size)}</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${f.total_size > 0 ? Math.max(2, pct) : 0}%;"></div></div>
            </div>
          `;
        }).join('');
      }

      // System info
      document.getElementById('systemInfoContainer').innerHTML = `
        <div class="profile-detail-item"><span>Database Engine</span><strong>${UI.escapeHtml(data.system.database_engine)}</strong></div>
        <div class="profile-detail-item"><span>Storage Backend</span><strong>${UI.escapeHtml(data.system.storage_backend)}</strong></div>
        <div class="profile-detail-item"><span>Max Photo Size</span><strong>${UI.formatBytes(data.system.max_file_size_bytes)}</strong></div>
        <div class="profile-detail-item"><span>Allowed Formats</span><strong>${data.system.allowed_formats.map((x) => x.toUpperCase()).join(', ')}</strong></div>
      `;
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  document.getElementById('changePasswordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    pwAlert.hidden = true;
    const btn = document.getElementById('changePasswordBtn');
    const payload = {
      current_password: document.getElementById('currentPassword').value,
      new_password: document.getElementById('newPassword').value,
      confirm_password: document.getElementById('confirmNewPassword').value,
    };
    btn.disabled = true;
    btn.textContent = 'Updating...';
    try {
      const res = await API.post('/api/auth/change-password', payload);
      pwAlert.className = 'alert alert-success';
      pwAlert.textContent = res.message;
      pwAlert.hidden = false;
      document.getElementById('changePasswordForm').reset();
      UI.toast(res.message, 'success');
    } catch (err) {
      pwAlert.className = 'alert alert-error';
      pwAlert.textContent = err.message;
      pwAlert.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Update Password';
    }
  });

  document.getElementById('exportMetadataBtn').addEventListener('click', async () => {
    try {
      const data = await API.get('/api/dashboard/export-metadata');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `luminavault_metadata_${user.username}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      UI.toast('Metadata exported as JSON.', 'success');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  });

  document.getElementById('settingsLogoutBtn').addEventListener('click', async () => {
    const ok = await UI.confirmDialog({
      title: 'Sign Out',
      message: 'End your current session now?',
      confirmText: 'Sign Out',
      danger: false,
    });
    if (!ok) return;
    await API.post('/api/auth/logout', {});
    window.location.href = '/login';
  });

  await loadAnalytics();
})();
