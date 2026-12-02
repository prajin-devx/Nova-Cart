/* Shared sign-in / registration page logic. */
document.addEventListener('DOMContentLoaded', async () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const form = loginForm || registerForm;
  if (!form) return;

  const errorBox = document.getElementById('auth-error');
  const submitButton = document.getElementById('auth-submit');
  const switchLink = document.getElementById('switch-link');
  const redirect = safeRedirect(new URLSearchParams(window.location.search).get('redirect'));

  if (switchLink) {
    const target = loginForm ? 'register.html' : 'login.html';
    switchLink.href = `${target}?redirect=${encodeURIComponent(redirect)}`;
  }

  const existingUser = await NC.getUser();
  if (existingUser) {
    window.location.replace(redirect);
    return;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideError();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const nameInput = document.getElementById('name');
    const confirmInput = document.getElementById('confirmPassword');

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let payload;
    let endpoint;

    if (loginForm) {
      endpoint = '/api/auth/login';
      payload = { email, password };
    } else {
      if (password !== confirmInput.value) {
        showError('Those passwords do not match. Please try again.');
        confirmInput.focus();
        return;
      }
      endpoint = '/api/auth/register';
      payload = { name: nameInput.value.trim(), email, password };
    }

    const originalLabel = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = loginForm ? 'Signing in…' : 'Creating account…';

    try {
      await NC.api.post(endpoint, payload);
      await NC.getUser(true);
      window.location.href = redirect;
    } catch (error) {
      submitButton.disabled = false;
      submitButton.textContent = originalLabel;
      showError(error.message);
    }
  });

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add('is-visible');
  }

  function hideError() {
    errorBox.textContent = '';
    errorBox.classList.remove('is-visible');
  }

  function safeRedirect(value) {
    if (!value) return 'index.html';
    try {
      const url = new URL(value, window.location.href);
      if (url.origin !== window.location.origin) return 'index.html';
      if (/\/(login|register)\.html$/i.test(url.pathname)) return 'index.html';
      const file = url.pathname.split('/').filter(Boolean).pop() || 'index.html';
      return `${file}${url.search}${url.hash}`;
    } catch {
      return 'index.html';
    }
  }
});
