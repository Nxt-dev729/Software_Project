import { api } from '';
import { Toast } from '';

function removeAuthQueryParam() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('auth')) {
    return;
  }

  url.searchParams.delete('auth');
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
}

export class AuthManager {
  constructor({ store, onAuthenticated, onLoggedOut } = {}) {
    this.store = store;
    this.onAuthenticated = onAuthenticated || (async () => {});
    this.onLoggedOut = onLoggedOut || (() => {});
    this.authShell = document.getElementById('auth-shell');
    this.appShell = document.getElementById('app-shell');
    this.feedbackEl = document.getElementById('auth-feedback');
    this._bound = false;
  }

  async init() {
    this._bind();

    const authFlag = new URLSearchParams(window.location.search).get('auth');
    if (authFlag === 'success') {
      this._setFeedback('Google login completed. Restoring your session...', 'success');
      removeAuthQueryParam();
    } else {
      this._setFeedback('Checking your session...');
    }

    try {
      const payload = await api.auth.session();
      if (payload.authenticated && payload.user) {
        await this._handleAuthenticated(payload.user);
      } else {
        this.showAuth('Login to continue.');
      }
    } catch (_error) {
      this.showAuth('Login to continue.');
    }
  }

  _bind() {
    if (this._bound) {
      return;
    }

    document.querySelectorAll('[data-auth-tab]').forEach((button) => {
      button.addEventListener('click', () => this.setMode(button.dataset.authTab));
    });

    document.getElementById('auth-login-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = document.getElementById('auth-login-email')?.value.trim() || '';
      const password = document.getElementById('auth-login-password')?.value || '';

      try {
        this._setFeedback('Signing you in...');
        const payload = await api.auth.login({ email, password });
        Toast.success('Login successful.');
        await this._handleAuthenticated(payload.user);
      } catch (error) {
        this.showAuth(error.message || 'Unable to login.', 'error');
      }
    });

    document.getElementById('auth-signup-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const payload = {
        fullName: document.getElementById('auth-signup-name')?.value.trim() || '',
        email: document.getElementById('auth-signup-email')?.value.trim() || '',
        password: document.getElementById('auth-signup-password')?.value || '',
        confirmPassword: document.getElementById('auth-signup-confirm-password')?.value || '',
        studentId: document.getElementById('auth-signup-student-id')?.value.trim() || '',
        recoveryWeek: document.getElementById('auth-signup-recovery-week')?.value.trim() || '',
        program: document.getElementById('auth-signup-program')?.value.trim() || '',
        institute: document.getElementById('auth-signup-institute')?.value.trim() || ''
      };

      try {
        this._setFeedback('Creating your account...');
        const response = await api.auth.signup(payload);
        Toast.success('Account created successfully.');
        await this._handleAuthenticated(response.user);
      } catch (error) {
        this.showAuth(error.message || 'Unable to create account.', 'error');
      }
    });

    document.getElementById('auth-google-btn')?.addEventListener('click', () => {
      window.location.href = api.auth.googleUrl();
    });

    document.getElementById('logout-btn')?.addEventListener('click', async () => {
      await this.logout();
    });

    this._bound = true;
  }

  setMode(mode = 'login') {
    const nextMode = mode === 'signup' ? 'signup' : 'login';
    document.querySelectorAll('[data-auth-tab]').forEach((button) => {
      const isActive = button.dataset.authTab === nextMode;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    document.getElementById('auth-login-form')?.classList.toggle('active', nextMode === 'login');
    document.getElementById('auth-signup-form')?.classList.toggle('active', nextMode === 'signup');
  }

  _setFeedback(message, tone = '') {
    if (!this.feedbackEl) {
      return;
    }

    this.feedbackEl.textContent = message;
    this.feedbackEl.classList.remove('error', 'success');
    if (tone) {
      this.feedbackEl.classList.add(tone);
    }
  }

  async _handleAuthenticated(user) {
    this.store?.set('auth', {
      authenticated: true,
      user,
      loading: false
    });

    this.showApp();
    this._setFeedback('Signed in.', 'success');
    await this.onAuthenticated(user);
  }

  showAuth(message = 'Login to continue.', tone = '') {
    this.store?.set('auth', {
      authenticated: false,
      user: null,
      loading: false
    });

    if (this.authShell) this.authShell.style.display = '';
    if (this.appShell) this.appShell.style.display = 'none';
    this._setFeedback(message, tone);
  }

  showApp() {
    if (this.authShell) this.authShell.style.display = 'none';
    if (this.appShell) this.appShell.style.display = '';
  }

  async logout(reason = 'You have been signed out.') {
    try {
      await api.auth.logout();
    } catch (_error) {
      // Ignore logout transport errors and clear the local session UI anyway.
    }

    this.onLoggedOut();
    this.showAuth(reason);
    this.setMode('login');
    Toast.info(reason);
  }
}
