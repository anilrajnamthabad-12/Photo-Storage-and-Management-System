/* LuminaVault — Customer Profile View & Edit */
(async () => {
  const UI = window.LuminaUI;
  const API = window.LuminaAPI;

  const user = await UI.initShell('profile');
  if (!user) return;

  let profile = user;
  const alertBox = document.getElementById('profileAlert');
  const avatarPreview = document.getElementById('profileAvatarPreview');
  const removeAvatarBtn = document.getElementById('removeAvatarBtn');
  const avatarInput = document.getElementById('avatarFileInput');

  function showAlert(msg, type = 'success') {
    alertBox.className = `alert alert-${type}`;
    alertBox.textContent = msg;
    alertBox.hidden = !msg;
  }

  function renderProfile(p) {
    profile = p;
    document.getElementById('profFullName').value = p.full_name || '';
    document.getElementById('profUsername').value = p.username || '';
    document.getElementById('profEmail').value = p.email || '';
    document.getElementById('profPhone').value = p.phone_number || '';
    document.getElementById('profAddress').value = p.address || '';
    document.getElementById('profCreatedAt').value = UI.formatDate(p.created_at, true);
    document.getElementById('profUserId').value = `CUST-${String(p.user_id).padStart(5, '0')}`;

    document.getElementById('profileCardName').textContent = p.full_name;
    document.getElementById('profileCardUsername').textContent = `@${p.username}`;
    document.getElementById('profileCardJoined').textContent = `Joined ${UI.formatDate(p.created_at)}`;

    if (p.avatar_url) {
      avatarPreview.innerHTML = `<img src="${p.avatar_url}?v=${Date.now()}" alt="${UI.escapeHtml(p.full_name)}">`;
      removeAvatarBtn.hidden = false;
    } else {
      avatarPreview.textContent = UI.initials(p.full_name || p.username);
      removeAvatarBtn.hidden = true;
    }
    UI.updateShellUser(p);
  }

  async function loadProfile() {
    try {
      const res = await API.get('/api/profile');
      renderProfile(res.profile);
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert('');
    const btn = document.getElementById('saveProfileBtn');
    const payload = {
      full_name: document.getElementById('profFullName').value.trim(),
      username: document.getElementById('profUsername').value.trim(),
      email: document.getElementById('profEmail').value.trim(),
      phone_number: document.getElementById('profPhone').value.trim(),
      address: document.getElementById('profAddress').value.trim(),
    };
    btn.disabled = true;
    btn.textContent = 'Saving...';
    try {
      const res = await API.put('/api/profile', payload);
      renderProfile(res.profile);
      showAlert(res.message, 'success');
      UI.toast(res.message, 'success');
    } catch (err) {
      showAlert(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Profile Changes';
    }
  });

  document.getElementById('resetProfileBtn').addEventListener('click', () => {
    renderProfile(profile);
    showAlert('');
  });

  document.getElementById('uploadAvatarBtn').addEventListener('click', () => avatarInput.click());
  avatarInput.addEventListener('change', async () => {
    const file = avatarInput.files[0];
    avatarInput.value = '';
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const res = await API.post('/api/profile/avatar', fd);
      renderProfile(res.profile);
      UI.toast('Profile picture updated.', 'success');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  });

  removeAvatarBtn.addEventListener('click', async () => {
    const ok = await UI.confirmDialog({
      title: 'Remove Profile Picture',
      message: 'Are you sure you want to remove your profile picture?',
      confirmText: 'Remove',
    });
    if (!ok) return;
    try {
      const res = await API.del('/api/profile/avatar');
      renderProfile(res.profile);
      UI.toast('Profile picture removed.', 'success');
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  });

  await loadProfile();
})();
