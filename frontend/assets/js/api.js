/* LuminaVault — API Client with CSRF & Session Handling */
window.LuminaAPI = (() => {
  let csrfToken = null;
  let currentUser = null;

  function setSession(user, token) {
    currentUser = user || null;
    if (token) csrfToken = token;
  }

  function getUser() {
    return currentUser;
  }

  function getCsrfToken() {
    return csrfToken;
  }

  async function request(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');

    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body !== undefined && typeof options.body !== 'string') {
      headers.set('Content-Type', 'application/json');
      options.body = JSON.stringify(options.body);
    }

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }

    const res = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'same-origin',
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : null;

    if (res.status === 401 && !options.skipAuthRedirect) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      throw new Error('Authentication required.');
    }

    if (!res.ok) {
      const message = (data && data.error) || `Request failed (${res.status}).`;
      const err = new Error(message);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  function uploadWithProgress(url, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.withCredentials = true;
      xhr.setRequestHeader('Accept', 'application/json');
      if (csrfToken) {
        xhr.setRequestHeader('X-CSRF-Token', csrfToken);
      }

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable && typeof onProgress === 'function') {
          const percent = Math.round((event.loaded / event.total) * 100);
          onProgress(percent, event.loaded, event.total);
        }
      });

      xhr.addEventListener('load', () => {
        let data = null;
        try {
          data = JSON.parse(xhr.responseText || '{}');
        } catch (_e) {
          data = null;
        }
        if (xhr.status === 401) {
          window.location.href = '/login';
          return reject(new Error('Authentication required.'));
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          const err = new Error((data && data.error) || `Upload failed (${xhr.status}).`);
          err.status = xhr.status;
          err.data = data;
          reject(err);
        }
      });

      xhr.addEventListener('error', () => reject(new Error('Network error during upload.')));
      xhr.addEventListener('abort', () => reject(new Error('Upload cancelled.')));
      xhr.send(formData);
    });
  }

  async function downloadBlob(url, options = {}, fallbackFilename = 'download.zip') {
    const method = (options.method || 'POST').toUpperCase();
    const headers = new Headers(options.headers || {});
    if (options.body && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
      options.body = JSON.stringify(options.body);
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }

    const res = await fetch(url, { ...options, method, headers, credentials: 'same-origin' });
    if (res.status === 401) {
      window.location.href = '/login';
      throw new Error('Authentication required.');
    }
    if (!res.ok) {
      let message = `Download failed (${res.status}).`;
      try {
        const d = await res.json();
        if (d && d.error) message = d.error;
      } catch (_e) {}
      throw new Error(message);
    }

    let filename = fallbackFilename;
    const cd = res.headers.get('content-disposition') || '';
    const match = cd.match(/filename="?([^"]+)"?/i);
    if (match && match[1]) filename = match[1];

    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
  }

  return {
    get: (url, opts) => request(url, { ...opts, method: 'GET' }),
    post: (url, body, opts) => request(url, { ...opts, method: 'POST', body }),
    put: (url, body, opts) => request(url, { ...opts, method: 'PUT', body }),
    del: (url, body, opts) => request(url, { ...opts, method: 'DELETE', body }),
    uploadWithProgress,
    downloadBlob,
    setSession,
    getUser,
    getCsrfToken,
    async ensureAuth() {
      const data = await request('/api/auth/me', { method: 'GET' });
      setSession(data.user, data.csrf_token);
      return data.user;
    },
  };
})();
