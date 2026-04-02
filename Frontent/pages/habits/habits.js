import { Toast } from '../../utilities/toast.js';
import { HabitHeatmap } from '../../components/habit-heatmap/habit-heatmap.js';
import { api } from '../../services/api.js';
import { Modal } from '../../components/modal/modal.js';
import { getLocalDateKey, getLocalMonthLabel } from '../../scripts/helpers/dom.js';

const CATEGORY_ORDER = ['medical', 'physical', 'mental', 'academic', 'other'];
const CATEGORY_LABELS = {
  medical: 'Medical',
  physical: 'Physical',
  mental: 'Mental',
  academic: 'Academic',
  other: 'Other'
};

export class HabitsPage {
  static _store = null;
  static _sidebar = null;
  static _bound = false;
  static _subscribed = false;
  static _calendarSyncBound = false;
  static _activeFilter = 'all';
  static _midnightTimer = null;
  static _syncInFlight = false;

  static init(store, sidebar) {
    this._store = store;
    this._sidebar = sidebar;
    this._renderAll();

    if (!this._bound) {
      this._bindHabitClicks();
      this._bindAdd();
      this._bound = true;
    }

    if (!this._calendarSyncBound) {
      this._bindCalendarSync();
      this._calendarSyncBound = true;
    }

    if (!this._subscribed) {
      store.subscribe('habits', () => this._renderAll());
      store.subscribe('habitHeatmap', () => {
        this._renderHeatmap();
        this._scheduleCalendarRefresh();
      });
      this._subscribed = true;
    }

    this._scheduleCalendarRefresh();
    this._refreshIfCalendarChanged();
  }

  static _renderAll() {
    this._renderTodayHabits();
    this._updateCounts();
    this._renderHeatmap();
  }

  static _renderTodayHabits() {
    const habits = this._store.get('habits');
    const host = document.getElementById('habits-today-list');
    if (!habits || !host) {
      return;
    }

    const allHabits = this._flattenHabits(habits);
    const filteredHabits = this._activeFilter === 'all'
      ? allHabits
      : allHabits.filter((habit) => habit.filterCat === this._activeFilter);

    host.innerHTML = filteredHabits.length
      ? filteredHabits.map((habit) => `
          <div
            class="hab-item ${habit.completed ? 'done' : ''}"
            data-habit-id="${this._escape(habit.id)}"
            role="checkbox"
            aria-checked="${habit.completed ? 'true' : 'false'}"
          >
            <div class="hab-check">${habit.completed ? '&#10003;' : ''}</div>
            <div class="hab-txt">
              <div class="hab-name">${this._escape(habit.title || 'Untitled Habit')}</div>
              <div class="hab-meta-line">
                <span class="hab-cat-pill">${this._escape(this._categoryLabel(habit.filterCat))}</span>
                <span class="hab-points">
                  <img class="hab-fire-inline" src="assets/svg/fire.svg" alt="" aria-hidden="true"/>
                  <span>${habit.points}</span>
                </span>
              </div>
            </div>
            <button class="hab-delete-btn" type="button" data-habit-delete="${this._escape(habit.id)}" aria-label="Delete habit">Delete</button>
          </div>
        `).join('')
      : '<div class="hab-empty">No habits in this category.</div>';

    this._renderFilterState();
  }

  static _bindHabitClicks() {
    document.getElementById('page-habits')?.addEventListener('click', (event) => {
      const filterBtn = event.target.closest('[data-habit-filter]');
      if (filterBtn) {
        this._activeFilter = filterBtn.dataset.habitFilter || 'all';
        this._renderTodayHabits();
        return;
      }

      const deleteBtn = event.target.closest('[data-habit-delete]');
      if (deleteBtn) {
        const habitId = deleteBtn.getAttribute('data-habit-delete');
        const habit = this._findHabit(habitId);
        if (!habitId || !habit) {
          Toast.error('Habit not found.');
          return;
        }

        Modal.open({
          title: 'Delete Habit',
          body: `Do you want to delete "${habit.title}"?`,
          confirmLabel: 'Delete',
          onConfirm: async () => {
            try {
              const payload = await api.habits.delete(habitId);
              this._store.set('habits', payload.habits);
              this._store.set('habitHeatmap', payload.habitHeatmap);
              Toast.success('Habit deleted.');
            } catch (error) {
              Toast.error(error.message || 'Unable to delete habit.');
            }
          }
        });
        return;
      }

      const item = event.target.closest('.hab-item');
      if (!item) {
        return;
      }

      const habitId = item.dataset.habitId;
      if (!habitId) {
        return;
      }

      api.habits.toggle(habitId)
        .then((payload) => {
          this._store.set('habits', payload.habits);
          this._store.set('habitHeatmap', payload.habitHeatmap);
        })
        .catch((error) => {
          Toast.error(error.message || 'Unable to update habit.');
        });
    });
  }

  static _bindAdd() {
    document.getElementById('add-hab-btn')?.addEventListener('click', () => {
      const input = document.getElementById('new-hab-inp');
      const category = document.getElementById('new-hab-cat')?.value || 'mental';
      const title = input?.value.trim();

      if (!title) {
        Toast.warning('Enter a habit name.');
        return;
      }

      api.habits.create({ title, category })
        .then((payload) => {
          this._store.set('habits', payload.habits);
          this._store.set('habitHeatmap', payload.habitHeatmap);
          if (input) {
            input.value = '';
          }
          Toast.success('Habit added.');
        })
        .catch((error) => {
          Toast.error(error.message || 'Unable to add habit.');
        });
    });
  }

  static _updateCounts() {
    const habits = this._store.get('habits');
    if (!habits) {
      return;
    }

    const all = this._flattenHabits(habits);
    const done = all.filter((habit) => habit.completed).length;
    const percent = all.length ? Math.round((done / all.length) * 100) : 0;

    const pctEl = document.getElementById('hab-page-pct-badge');
    if (pctEl) {
      pctEl.textContent = `${percent}%`;
    }

    this._sidebar?.updateHabitBadge(done);
  }

  static _renderHeatmap() {
    const model = this._store.get('habitHeatmap');
    if (!model) {
      return;
    }

    HabitHeatmap.render('habit-heatmap', {
      title: 'Habit Consistency - Last 4 Weeks',
      subtitle: 'Each cell shows weekly consistency from 0 to 7 completed days',
      weeks: Array.isArray(model.weeks) ? model.weeks : ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
      columns: Array.isArray(model.columns) ? model.columns : [],
      data: Array.isArray(model.data) ? model.data : [],
      meta: model.meta || null
    });
  }

  static _renderFilterState() {
    document.querySelectorAll('#habit-filter-row .habit-filter-btn').forEach((button) => {
      const isActive = (button.dataset.habitFilter || 'all') === this._activeFilter;
      button.classList.toggle('active', isActive);
    });
  }

  static _flattenHabits(habits) {
    const todayKey = this._currentDateKey();

    return this._categoryKeys(habits).flatMap((cat) => {
      const list = Array.isArray(habits[cat]) ? habits[cat] : [];
      const filterCat = this._normalizeCategory(cat);
      return list.map((habit) => ({
        ...habit,
        completed: this._isCompletedToday(habit, todayKey),
        filterCat,
        points: this._parsePoints(habit?.points)
      }));
    });
  }

  static _categoryKeys(habits) {
    const keys = Object.keys(habits || {});
    const known = CATEGORY_ORDER.filter((cat) => keys.includes(cat));
    const extra = keys.filter((cat) => !CATEGORY_ORDER.includes(cat));
    return [...known, ...extra];
  }

  static _categoryLabel(cat) {
    return CATEGORY_LABELS[cat] || `${cat.charAt(0).toUpperCase()}${cat.slice(1)}`;
  }

  static _normalizeCategory(cat) {
    return CATEGORY_ORDER.includes(cat) ? cat : 'other';
  }

  static _parsePoints(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0;
  }

  static _findHabit(habitId) {
    const habits = this._store?.get('habits') || {};
    return this._flattenHabits(habits).find((habit) => String(habit.id) === String(habitId)) || null;
  }

  static _isCompletedToday(habit, todayKey = this._currentDateKey()) {
    const completionDates = Array.isArray(habit?.completionDates) ? habit.completionDates : [];
    return completionDates.includes(todayKey);
  }

  static _bindCalendarSync() {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this._refreshIfCalendarChanged();
      }
    });

    window.addEventListener('focus', () => {
      this._refreshIfCalendarChanged();
    });
  }

  static _heatmapMeta() {
    return this._store?.get('habitHeatmap')?.meta || {};
  }

  static _currentDateKey() {
    return getLocalDateKey();
  }

  static _currentMonthLabel() {
    return getLocalMonthLabel();
  }

  static _scheduleCalendarRefresh() {
    if (this._midnightTimer) {
      clearTimeout(this._midnightTimer);
    }

    const now = new Date();
    const next = new Date(now);
    next.setHours(24, 0, 2, 0);
    const delay = Math.max(next.getTime() - now.getTime(), 1000);

    this._midnightTimer = window.setTimeout(() => {
      this._refreshHabitCalendarMetrics()
        .finally(() => this._scheduleCalendarRefresh());
    }, delay);
  }

  static _refreshIfCalendarChanged() {
    const meta = this._heatmapMeta();
    const dateChanged = meta.todayKey !== this._currentDateKey();
    const monthChanged = meta.monthLabel !== this._currentMonthLabel();

    if (dateChanged || monthChanged) {
      this._refreshHabitCalendarMetrics();
    }
  }

  static _refreshHabitCalendarMetrics() {
    if (this._syncInFlight) {
      return Promise.resolve();
    }

    this._syncInFlight = true;
    return api.habits.get()
      .then((payload) => {
        this._store?.set('habits', payload.habits);
        this._store?.set('habitHeatmap', payload.habitHeatmap);
      })
      .catch((_error) => {
        // Keep silent for automatic sync retries. The next focus/day rollover can recover.
      })
      .finally(() => {
        this._syncInFlight = false;
      });
  }

  static _escape(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
