/* LuminaVault — Owner Shared Links Management Page */
(async () => {
  const UI = window.LuminaUI;
  const API = window.LuminaAPI;

  const user = await UI.initShell('shares');
  if (!user) return;

  const container = document.getElementById('sharesListContainer');
  document.getElementById('sharesGoFoldersBtn').innerHTML = `${UI.icon('share')} Share a Folder`;

  async function loadShares() {
    try {
      const res = await API.get('/api/shares');
      const shares = res.shares || [];
      if (!shares.length) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">${UI.icon('share')}</div>
            <h3>No shared links yet</h3>
            <p>Open any folder or photo and click <strong>Share</strong> to generate a secure read-only link for someone else.</p>
            <a href="/folders" class="btn btn-primary btn-sm">${UI.icon('folder')} Browse Folders</a>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="folder-list">
          ${shares.map((s) => {
            const badgeClass = s.status === 'active'
              ? 'badge-success'
              : (s.status === 'expired' ? 'badge-warning' : 'badge-danger');
            const openHref = s.resource_type === 'folder'
              ? `/folders?id=${s.folder_id}`
              : `/gallery`;
            return `
              <div class="folder-list-item" style="flex-wrap:wrap;">
                <div class="folder-list-icon">${UI.icon(s.resource_type === 'folder' ? 'folder' : 'image')}</div>
                <div class="folder-list-info">
                  <strong style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    ${UI.escapeHtml(s.title)}
                    <span class="badge ${badgeClass}">${s.status.toUpperCase()}</span>
                    ${s.has_passcode ? `<span class="badge badge-neutral">Passcode</span>` : ''}
                    <span class="badge badge-primary">${s.allow_download ? 'Download On' : 'View Only'}</span>
                  </strong>
                  <span>
                    ${s.resource_type === 'folder' ? 'Folder' : 'Photo'}: ${UI.escapeHtml(s.resource_name)}
                    &middot; ${s.view_count} view${s.view_count === 1 ? '' : 's'}
                    &middot; Expires: ${s.expires_at ? UI.formatDate(s.expires_at) : 'Never'}
                    &middot; Created ${UI.formatDate(s.created_at)}
                  </span>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <a href="${openHref}" class="btn btn-ghost btn-sm">View Source</a>
                  ${s.status === 'active'
                    ? `<button type="button" class="btn btn-secondary btn-sm" data-revoke="${s.share_id}">Revoke</button>`
                    : ''}
                  <button type="button" class="btn btn-danger-ghost btn-sm" data-delete="${s.share_id}">Delete</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      container.querySelectorAll('[data-revoke]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await UI.confirmDialog({
            title: 'Revoke Share Link',
            message: 'Recipients using this link will immediately lose access. Continue?',
            confirmText: 'Revoke Now',
          });
          if (!ok) return;
          try {
            const res = await API.post(`/api/shares/${btn.dataset.revoke}/revoke`, {});
            UI.toast(res.message, 'success');
            loadShares();
          } catch (err) {
            UI.toast(err.message, 'error');
          }
        });
      });

      container.querySelectorAll('[data-delete]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await UI.confirmDialog({
            title: 'Delete Share Record',
            message: 'Remove this share link permanently? (Your original photos will NOT be deleted.)',
            confirmText: 'Delete Link',
          });
          if (!ok) return;
          try {
            const res = await API.del(`/api/shares/${btn.dataset.delete}`);
            UI.toast(res.message, 'success');
            loadShares();
          } catch (err) {
            UI.toast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  await loadShares();
})();
