import { buildNotificationFeed } from '../../utilities/notification-feed.js';

export class NotificationPanel {
  constructor() {
    this.panel = document.getElementById('notif-panel');
    this.trigger = document.getElementById('notif-trigger');
    this.list = document.getElementById('notif-list');
    this.title = document.querySelector('.np-title');
    this.clearButton = document.getElementById('notif-clear');
    this._bound = false;
    this._subscribed = false;
    this._store = null;
    this._dismissedIds = new Set();
  }

  init(store = this._store) {
    this._store = store || this._store;
    if (!this.panel || this._bound) return;

    this.trigger?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.toggle();
    });

    this.clearButton?.addEventListener('click', () => {
      this._currentFeed().forEach((item) => this._dismissedIds.add(item.id));
      this.render();
    });

    document.addEventListener('click', (event) => {
      if (!this.panel || !this.trigger) return;
      if (!this.panel.contains(event.target) && !this.trigger.contains(event.target)) {
        this.close();
      }
    });

    this._bound = true;
    this._bindStore();
    this.render();
  }

  open() {
    if (!this.panel) return;
    this.panel.classList.add('open');
    this.panel.setAttribute('aria-hidden', 'false');
    this.trigger?.setAttribute('aria-expanded', 'true');
  }

  close() {
    if (!this.panel) return;
    this.panel.classList.remove('open');
    this.panel.setAttribute('aria-hidden', 'true');
    this.trigger?.setAttribute('aria-expanded', 'false');
  }

  toggle() {
    if (!this.panel) return;
    this.panel.classList.contains('open') ? this.close() : this.open();
  }

  onNavigate() {
    this.close();
  }

  _bindStore() {
    if (this._subscribed || !this._store?.subscribe) {
      return;
    }

    [
      'auth',
      'profile',
      'notifications',
      'habits',
      'habitHeatmap',
      'physio',
      'recovery',
      'courses',
      'assignments',
      'assignmentActivity',
      'studyLog',
      'therapy',
      'medicalRecords',
      'medicalInfo',
      'feedback'
    ].forEach((key) => {
      this._store.subscribe(key, () => this.render());
    });

    this._subscribed = true;
  }

  _currentFeed() {
    const feed = buildNotificationFeed(this._store);
    const visibleIds = new Set(feed.map((item) => item.id));
    this._dismissedIds = new Set([...this._dismissedIds].filter((id) => visibleIds.has(id)));
    return feed.filter((item) => !this._dismissedIds.has(item.id));
  }

  render() {
    if (!this.list) {
      return;
    }

    const items = this._currentFeed();
    if (this.title) {
      this.title.textContent = `Notifications${items.length ? ` (${items.length})` : ''}`;
    }

    if (this.clearButton) {
      this.clearButton.style.visibility = items.length ? 'visible' : 'hidden';
    }

    if (this.trigger) {
      if (items.length) {
        this.trigger.setAttribute('data-count', String(items.length));
        this.trigger.setAttribute('aria-label', `Notifications (${items.length})`);
      } else {
        this.trigger.removeAttribute('data-count');
        this.trigger.setAttribute('aria-label', 'Notifications');
      }
    }

    if (!items.length) {
      this.list.innerHTML = '<li class="np-empty">No notifications</li>';
      return;
    }

    this.list.innerHTML = items
      .map((item) => `
        <li class="np-item">
          <div class="np-ico ${item.iconClass || 'ic-blue'}">${item.icon || 'i'}</div>
          <div>
            <div class="np-msg">${this._escape(item.message)}</div>
            <div class="np-time">${this._escape(item.timeLabel)}</div>
          </div>
        </li>
      `)
      .join('');
  }

  _escape(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
