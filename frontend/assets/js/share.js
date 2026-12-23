/* LuminaVault — Public Read-Only Share Viewer */
(() => {
  const UI = window.LuminaUI;
  UI.hydrateIcons(document);

  const parts = window.location.pathname.split('/').filter(Boolean);
  const rawToken = parts[parts.length - 1] || '';

  const errCard = document.getElementById('shareErrorCard');
  const errMsg = document.getElementById('shareErrorMessage');
  const lockCard = document.getElementById('shareLockCard');
  const content = document.getElementById('shareContent');
  const grid = document.getElementById('shareGrid');
  const paginationEl = document.getElementById('sharePagination');

  let currentPage = 1;
  let shareData = null;

  function openReadOnlyLightbox(photos, startIndex) {
    let idx = startIndex;
    let zoom = 1;
    const el = document.createElement('div');
    el.className = 'lightbox';
    el.innerHTML = `
      <div class="lightbox-stage">
        <button type="button" class="lightbox-close-btn" data-close>${UI.icon('x')}</button>
        <button type="button" class="lightbox-nav-btn prev" data-prev>${UI.icon('chevronLeft')}</button>
        <img id="sLbImg" src="" alt="">
        <button type="button" class="lightbox-nav-btn next" data-next>${UI.icon('chevronRight')}</button>
        <div class="lightbox-zoom-controls">
          <button type="button" data-zoom="-0.25">&minus;</button>
          <button type="button" id="sLbZoom">100%</button>
          <button type="button" data-zoom="0.25">+</button>
          <button type="button" data-reset>Reset</button>
        </div>
      </div>
      <aside class="lightbox-sidebar">
        <div>
          <span class="badge badge-primary" id="sLbCounter">1 / 1</span>
          <h3 id="sLbTitle" style="margin-top:10px;"></h3>
          <div class="lightbox-meta-list" id="sLbMeta"></div>
        </div>
        <div class="lightbox-actions" id="sLbActions"></div>
      </aside>
    `;

    const img = el.querySelector('#sLbImg');
    const zoomLbl = el.querySelector('#sLbZoom');
    const prev = el.querySelector('[data-prev]');
    const next = el.querySelector('[data-next]');

    const renderZoom = () => {
      img.style.transform = `scale(${zoom})`;
      zoomLbl.textContent = `${Math.round(zoom * 100)}%`;
    };

    const render = () => {
      const p = photos[idx];
      zoom = 1;
      renderZoom();
      img.src = p.file_url;
      img.alt = p.photo_name;
      el.querySelector('#sLbCounter').textContent = `${idx + 1} / ${photos.length}`;
      el.querySelector('#sLbTitle').textContent = p.photo_name;
      el.querySelector('#sLbMeta').innerHTML = `
        <div class="lightbox-meta-row"><span>Format</span><strong>${UI.escapeHtml((p.mime_type || '').replace('image/', '').toUpperCase())}</strong></div>
        <div class="lightbox-meta-row"><span>Dimensions</span><strong>${p.width && p.height ? `${p.width} × ${p.height} px` : '—'}</strong></div>
        <div class="lightbox-meta-row"><span>File Size</span><strong>${UI.formatBytes(p.file_size)}</strong></div>
        <div class="lightbox-meta-row"><span>Uploaded</span><strong>${UI.formatDate(p.uploaded_at)}</strong></div>
      `;
      el.querySelector('#sLbActions').innerHTML = p.download_url
        ? `<a class="btn btn-primary btn-sm" href="${p.download_url}" download>${UI.icon('download')} Download Original</a>`
        : `<span class="badge badge-neutral" style="justify-content:center;padding:8px;">View Only</span>`;
      prev.style.display = photos.length > 1 ? 'grid' : 'none';
      next.style.display = photos.length > 1 ? 'grid' : 'none';
    };

    const close = () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      el.remove();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft' && photos.length > 1) { idx = (idx - 1 + photos.length) % photos.length; render(); }
      else if (e.key === 'ArrowRight' && photos.length > 1) { idx = (idx + 1) % photos.length; render(); }
    };

    el.querySelector('[data-close]').addEventListener('click', close);
    prev.addEventListener('click', () => { idx = (idx - 1 + photos.length) % photos.length; render(); });
    next.addEventListener('click', () => { idx = (idx + 1) % photos.length; render(); });
    el.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
      zoom = Math.max(0.5, Math.min(4, zoom + parseFloat(b.dataset.zoom)));
      renderZoom();
    }));
    el.querySelector('[data-reset]').addEventListener('click', () => { zoom = 1; renderZoom(); });

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(el);
    render();
  }

  async function loadShare(page = 1, countView = 1) {
    currentPage = page;
    errCard.hidden = true;
    lockCard.hidden = true;
    content.hidden = true;

    try {
      const res = await fetch(`/api/share/${encodeURIComponent(rawToken)}?page=${page}&page_size=24&count_view=${countView}`, {
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) {
        errMsg.textContent = data.error || 'This share link is unavailable.';
        errCard.hidden = false;
        return;
      }

      if (data.locked) {
        document.getElementById('lockTitle').textContent = data.title || 'Protected Share';
        lockCard.hidden = false;
        return;
      }

      shareData = data;
      content.hidden = false;
      document.title = `${data.title} — LuminaVault`;
      document.getElementById('shareTitle').textContent = data.title;
      const expText = data.expires_at ? ` · Link expires ${UI.formatDate(data.expires_at)}` : '';
      document.getElementById('shareSubtitle').textContent =
        `Shared by ${data.shared_by} · ${data.pagination.total} photo${data.pagination.total === 1 ? '' : 's'}${expText}`;
      document.getElementById('shareAccessBadge').textContent =
        data.allow_download ? 'View & Download' : 'View Only';

      if (!data.photos.length) {
        grid.innerHTML = `<div class="card"><div class="empty-state"><h3>No photos in this shared folder</h3></div></div>`;
        paginationEl.innerHTML = '';
        return;
      }

      grid.innerHTML = `
        <div class="photo-grid">
          ${data.photos.map((p, idx) => `
            <article class="photo-card">
              <div class="photo-thumb-wrap" data-lb="${idx}">
                ${p.download_url ? `<div class="photo-hover-actions"><a class="photo-action-dot" href="${p.download_url}" data-stop title="Download">${UI.icon('download')}</a></div>` : ''}
                <img src="${p.thumb_url}" alt="${UI.escapeHtml(p.photo_name)}" loading="lazy">
              </div>
              <div class="photo-info">
                <div class="photo-name" title="${UI.escapeHtml(p.photo_name)}">${UI.escapeHtml(p.photo_name)}</div>
                <div class="photo-sub">
                  <span>${UI.formatDate(p.uploaded_at)}</span>
                  <span>${UI.formatBytes(p.file_size)}</span>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      `;

      grid.querySelectorAll('[data-stop]').forEach((a) => a.addEventListener('click', (e) => e.stopPropagation()));
      grid.querySelectorAll('[data-lb]').forEach((el) => {
        el.addEventListener('click', () => openReadOnlyLightbox(shareData.photos, parseInt(el.dataset.lb, 10)));
      });

      UI.renderPagination(paginationEl, data.pagination, (p) => loadShare(p, 0));
    } catch (_err) {
      errMsg.textContent = 'Unable to load this shared link right now.';
      errCard.hidden = false;
    }
  }

  document.getElementById('unlockForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('unlockAlert');
    const btn = document.getElementById('unlockBtn');
    alertBox.hidden = true;
    btn.disabled = true;
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(rawToken)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ passcode: document.getElementById('sharePasscodeInput').value }),
      });
      const data = await res.json();
      if (!res.ok) {
        alertBox.textContent = data.error || 'Incorrect passcode.';
        alertBox.hidden = false;
        return;
      }
      await loadShare(1, 1);
    } finally {
      btn.disabled = false;
    }
  });

  loadShare(1, 1);
})();
