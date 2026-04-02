import { buildGamificationState } from '../../utilities/gamification.js';

export class AchievementsPage {
  static _store = null;
  static _bound = false;
  static _subscribed = false;
  static _unsubscribers = [];
  static _filter = 'all';

  static init(store) {
    this._store = store;
    this._refresh();
    this._bindStoreSubscriptions();

    if (!this._bound) {
      this._bindFilters();
      this._bound = true;
    }
  }

  static _buildState() {
    return buildGamificationState(this._store);
  }

  static _refresh() {
    const state = this._buildState();
    this._renderLevel(state);
    this._renderSummary(state);
    this._renderBadges(state.badges);
    this._syncFilterButtons();
  }

  static _renderLevel(state) {
    const levelEl = document.getElementById('ach-level');
    const ptsEl = document.getElementById('ach-pts');
    const barEl = document.getElementById('ach-bar');
    const capEl = document.getElementById('ach-cap');

    if (levelEl) levelEl.textContent = `Level ${state.level}`;
    if (ptsEl) ptsEl.textContent = `${state.totalPoints} total points`;
    if (barEl) barEl.style.width = `${state.levelProgressPct}%`;
    if (capEl) capEl.textContent = `${state.pointsToNextLevel} pts to Level ${state.level + 1}`;
  }

  static _renderSummary(state) {
    const unlockedEl = document.getElementById('ach-unlocked-count');
    const habitPtsEl = document.getElementById('ach-habit-points');
    const badgePtsEl = document.getElementById('ach-badge-points');
    const nextEl = document.getElementById('ach-next-badge');

    if (unlockedEl) unlockedEl.textContent = String(state.unlockedCount);
    if (habitPtsEl) habitPtsEl.textContent = String(state.habitPoints);
    if (badgePtsEl) badgePtsEl.textContent = String(state.achievementPoints);

    if (nextEl) {
      nextEl.textContent = state.nextBadge
        ? `${state.nextBadge.title} (${Math.max(0, state.nextBadge.target - state.nextBadge.current)} to go)`
        : 'All unlocked';
    }
  }

  static _renderBadges(allBadges) {
    const wrap = document.getElementById('badges-wrap');
    if (!wrap) {
      return;
    }

    const filtered = allBadges.filter((badge) => {
      if (this._filter === 'unlocked') return badge.unlocked;
      if (this._filter === 'locked') return !badge.unlocked;
      return true;
    });

    if (!filtered.length) {
      wrap.innerHTML = '<div class="ach-empty">No badges in this filter yet.</div>';
      return;
    }

    wrap.innerHTML = filtered
      .map((badge) => {
        const progressText = badge.unlocked ? 'Unlocked' : `${badge.current}/${badge.target} completed`;
        const badgeClass = badge.unlocked ? 'unlocked' : 'locked';
        const badgePillClass = badge.unlocked ? 'badge badge-gold' : 'badge';

        return `
          <article class="ach-badge-card ${badgeClass}">
            <div class="ach-badge-icon">${badge.short}</div>
            <div style="flex:1;min-width:0">
              <div class="ach-badge-title">${badge.title}</div>
              <div class="ach-badge-desc">${badge.desc}</div>
              <div class="ach-badge-foot">
                <span class="${badgePillClass}">+${badge.pts}</span>
                <span class="ach-progress-note">${progressText}</span>
              </div>
              ${
                badge.unlocked
                  ? ''
                  : `<div class="prog-bg" style="margin-top:8px;height:6px"><div class="prog-fill" style="width:${badge.progressPct}%;background:linear-gradient(90deg,var(--gold),var(--gold-lt));height:100%"></div></div>`
              }
            </div>
          </article>
        `;
      })
      .join('');
  }

  static _bindFilters() {
    document.querySelectorAll('[data-ach-filter]').forEach((button) => {
      button.addEventListener('click', () => {
        this._filter = button.dataset.achFilter || 'all';
        this._renderBadges(this._buildState().badges);
        this._syncFilterButtons();
      });
    });
  }

  static _bindStoreSubscriptions() {
    if (this._subscribed || !this._store?.subscribe) {
      return;
    }

    const keys = ['habits', 'physio', 'courses', 'medicalRecords', 'feedback'];
    this._unsubscribers = keys.map((key) => this._store.subscribe(key, () => this._refresh()));
    this._subscribed = true;
  }

  static _syncFilterButtons() {
    document.querySelectorAll('[data-ach-filter]').forEach((button) => {
      const active = button.dataset.achFilter === this._filter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
}
