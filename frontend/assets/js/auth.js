/* LuminaVault — Login, Register, Show/Hide Password, Forgot & Reset Password */
(() => {
  const { icon, toast } = window.LuminaUI;

  // Bind all show/hide password toggle buttons
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.innerHTML = icon('eye');
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-toggle-password'));
      if (!target) return;
      const showing = target.type === 'text';
      target.type = showing ? 'password' : 'text';
      btn.innerHTML = icon(showing ? 'eye' : 'eyeOff');
      btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });
  });

  function showAlert(el, msg, type = 'error') {
    if (!el) return;
    el.className = `alert alert-${type}`;
    el.textContent = msg;
    el.hidden = !msg;
  }

  // ==================== Login Page ====================
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    const loginView = document.getElementById('loginView');
    const forgotView = document.getElementById('forgotView');
    const resetView = document.getElementById('resetView');
    const loginAlert = document.getElementById('loginAlert');
    const forgotAlert = document.getElementById('forgotAlert');
    const resetAlert = document.getElementById('resetAlert');
    const devTokenContainer = document.getElementById('devTokenContainer');

    const switchView = (view) => {
      loginView.hidden = view !== 'login';
      forgotView.hidden = view !== 'forgot';
      resetView.hidden = view !== 'reset';
    };

    const params = new URLSearchParams(window.location.search);
    const urlResetToken = params.get('reset_token');
    if (urlResetToken) {
      document.getElementById('resetToken').value = urlResetToken;
      switchView('reset');
    }

    document.getElementById('openForgotBtn').addEventListener('click', () => switchView('forgot'));
    document.getElementById('backToLoginFromForgot').addEventListener('click', () => switchView('login'));
    document.getElementById('backToLoginFromReset').addEventListener('click', () => switchView('login'));
    document.getElementById('openResetViewBtn').addEventListener('click', () => switchView('reset'));

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAlert(loginAlert, '');
      const username = document.getElementById('loginUsername').value.trim();
      const password = document.getElementById('loginPassword').value;
      const remember = document.getElementById('rememberMe').checked;
      const btn = document.getElementById('loginSubmitBtn');

      if (!username || !password) {
        showAlert(loginAlert, 'Please enter both your username and password.');
        return;
      }

      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Signing in...';
      try {
        const res = await window.LuminaAPI.post(
          '/api/auth/login',
          { username, password, remember },
          { skipAuthRedirect: true }
        );
        window.LuminaAPI.setSession(res.user, res.csrf_token);
        const nextUrl = params.get('next');
        const safeNext = nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') ? nextUrl : '/dashboard';
        window.location.href = safeNext;
      } catch (err) {
        showAlert(loginAlert, err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Sign In';
      }
    });

    // Forgot Password form
    document.getElementById('forgotForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      showAlert(forgotAlert, '');
      devTokenContainer.hidden = true;
      const identifier = document.getElementById('forgotIdentifier').value.trim();
      const btn = document.getElementById('forgotSubmitBtn');
      if (!identifier) {
        showAlert(forgotAlert, 'Please enter your username or email address.');
        return;
      }
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Generating...';
      try {
        const res = await window.LuminaAPI.post(
          '/api/auth/forgot-password',
          { identifier },
          { skipAuthRedirect: true }
        );
        showAlert(forgotAlert, res.message, 'success');
        if (res.dev_reset_token) {
          devTokenContainer.hidden = false;
          devTokenContainer.innerHTML = `
            <div class="alert alert-info" style="margin-bottom:12px;">
              <strong>Local Dev Mode:</strong> ${window.LuminaUI.escapeHtml(res.dev_note || '')}
              <div class="dev-token-box">${window.LuminaUI.escapeHtml(res.dev_reset_token)}</div>
              <button type="button" class="btn btn-soft btn-sm" id="useDevTokenBtn" style="margin-top:10px;">
                Use Token Now
              </button>
            </div>
          `;
          document.getElementById('useDevTokenBtn').addEventListener('click', () => {
            document.getElementById('resetToken').value = res.dev_reset_token;
            switchView('reset');
          });
        }
      } catch (err) {
        showAlert(forgotAlert, err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Request Reset Link';
      }
    });

    // Reset Password form
    document.getElementById('resetForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      showAlert(resetAlert, '');
      const token = document.getElementById('resetToken').value.trim();
      const new_password = document.getElementById('resetNewPassword').value;
      const confirm_password = document.getElementById('resetConfirmPassword').value;
      const btn = document.getElementById('resetSubmitBtn');

      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Updating...';
      try {
        const res = await window.LuminaAPI.post(
          '/api/auth/reset-password',
          { token, new_password, confirm_password },
          { skipAuthRedirect: true }
        );
        toast(res.message, 'success');
        showAlert(loginAlert, res.message, 'success');
        document.getElementById('resetForm').reset();
        switchView('login');
      } catch (err) {
        showAlert(resetAlert, err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Update Password';
      }
    });
  }

  // ==================== Register Page ====================
  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    const alertBox = document.getElementById('registerAlert');
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAlert(alertBox, '');
      const payload = {
        full_name: document.getElementById('regFullName').value.trim(),
        username: document.getElementById('regUsername').value.trim(),
        email: document.getElementById('regEmail').value.trim(),
        phone_number: document.getElementById('regPhone').value.trim(),
        address: document.getElementById('regAddress').value.trim(),
        password: document.getElementById('regPassword').value,
        confirm_password: document.getElementById('regConfirmPassword').value,
      };
      const btn = document.getElementById('registerSubmitBtn');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Creating account...';
      try {
        const res = await window.LuminaAPI.post('/api/auth/register', payload, {
          skipAuthRedirect: true,
        });
        window.LuminaAPI.setSession(res.user, res.csrf_token);
        window.location.href = '/dashboard';
      } catch (err) {
        showAlert(alertBox, err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Create Account & Open Vault';
      }
    });
  }
})();
