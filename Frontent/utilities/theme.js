const STORAGE_KEYS = {
  theme: 'irhlms-theme',
  contrast: 'irhlms-contrast',
  fontSize: 'irhlms-fontsize'
};

export class ThemeManager {
  constructor() {
    this._root = document.documentElement;
    this._theme = this._read(STORAGE_KEYS.theme, 'light');
    this._contrast = this._read(STORAGE_KEYS.contrast, 'normal');
    this._fontSize = this._read(STORAGE_KEYS.fontSize, 'md');
    this._bound = false;
  }

  init() {
    this._applyAll();
    this._syncControls();
    this._bindControls();
  }

  toggle() {
    this._theme = this._theme === 'light' ? 'dark' : 'light';
    this._write(STORAGE_KEYS.theme, this._theme);
    this._root.setAttribute('data-theme', this._theme);
    this._syncControls();
  }

  setFontSize(size) {
    const allowed = new Set(['sm', 'md', 'lg', 'xl']);
    if (!allowed.has(size)) return;

    this._fontSize = size;
    this._write(STORAGE_KEYS.fontSize, size);
    this._root.setAttribute('data-fontsize', size);
    this._applyScale(size);
    this._syncControls();
  }

  setContrast(high) {
    this._contrast = high ? 'high' : 'normal';
    this._write(STORAGE_KEYS.contrast, this._contrast);
    this._root.setAttribute('data-contrast', this._contrast);
    this._syncControls();
  }

  _applyAll() {
    this._root.setAttribute('data-theme', this._theme);
    this._root.setAttribute('data-contrast', this._contrast);
    this._root.setAttribute('data-fontsize', this._fontSize);
    this._applyScale(this._fontSize);
  }

  _syncControls() {
    const darkToggle = document.getElementById('t-dark');
    const contrastToggle = document.getElementById('t-contrast');

    if (darkToggle) darkToggle.classList.toggle('on', this._theme === 'dark');
    if (contrastToggle) contrastToggle.classList.toggle('on', this._contrast === 'high');

    document.querySelectorAll('[data-size]').forEach((button) => {
      const isActive = button.dataset.size === this._fontSize;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  _bindControls() {
    if (this._bound) return;

    document.getElementById('t-dark')?.addEventListener('click', () => {
      this.toggle();
    });

    document.getElementById('t-contrast')?.addEventListener('click', (event) => {
      const high = !event.currentTarget.classList.contains('on');
      this.setContrast(high);
    });

    document.querySelectorAll('[data-size]').forEach((button) => {
      button.addEventListener('click', () => this.setFontSize(button.dataset.size));
    });

    this._bound = true;
  }

  _applyScale(size) {
    const scaleBySize = {
      sm: 0.94,
      md: 1,
      lg: 1.08,
      xl: 1.16
    };
    const scale = scaleBySize[size] || 1;
    this._root.style.setProperty('--font-zoom', String(scale));
  }

  _read(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value || fallback;
    } catch {
      return fallback;
    }
  }

  _write(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage errors and keep app functional.
    }
  }
}
