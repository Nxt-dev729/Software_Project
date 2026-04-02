import { Toast } from '../../utilities/toast.js';
import { api } from '../../services/api.js';
import { Modal } from '../../components/modal/modal.js';

const WEEK_DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABELS = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun'
};

export class PhysioPage {
  static _bound = false;
  static _pickerBound = false;
  static _subscribed = false;
  static _store = null;
  static _weeklyChart = null;
  static _timeState = { hour: '07', minute: '00', meridiem: 'AM' };

  static init(store) {
    this._store = store;
    this._renderAll();
    this._initTimePicker();

    if (!this._bound) {
      this._bindUi();
      this._bound = true;
    }

    if (!this._subscribed) {
      store.subscribe('physio', () => this._renderAll());
      this._subscribed = true;
    }
  }

  static _state() {
    return this._store?.get('physio') || { exercises: [], weeklyLog: {}, weekHistory: [], activeWeek: '' };
  }

  static _bindUi() {
    const list = document.getElementById('ex-list');

    list?.addEventListener('click', (event) => {
      const deleteBtn = event.target.closest('[data-ex-delete]');
      if (deleteBtn) {
        const exerciseId = deleteBtn.getAttribute('data-ex-delete');
        const exercise = (this._state().exercises || []).find((item) => item.id === exerciseId);

        if (!exerciseId || !exercise) {
          Toast.error('Exercise not found.');
          return;
        }

        Modal.open({
          title: 'Delete Exercise',
          body: `Do you want to delete "${exercise.name}"?`,
          confirmLabel: 'Delete',
          onConfirm: async () => {
            try {
              const payload = await api.physio.deleteExercise(exerciseId);
              this._store?.set('physio', payload.physio);
              Toast.success('Exercise deleted.');
            } catch (error) {
              Toast.error(error.message || 'Unable to delete exercise.');
            }
          }
        });
        return;
      }

      if (event.target.closest('.ex-complete-check')) return;
      const item = event.target.closest('.ex-item[data-ex-id]');
      if (!item) return;
      this._toggleExercise(item.dataset.exId);
    });

    list?.addEventListener('change', (event) => {
      const checkbox = event.target.closest('.ex-complete-check[data-ex-toggle]');
      if (!checkbox) return;
      this._toggleExercise(checkbox.dataset.exToggle, checkbox.checked);
    });

    list?.addEventListener('keydown', (event) => {
      const item = event.target.closest('.ex-item[data-ex-id]');
      if (!item) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      this._toggleExercise(item.dataset.exId);
    });

    document.getElementById('add-ex-btn')?.addEventListener('click', () => {
      this._addExercise();
    });

    ['ex-name-inp', 'ex-time-inp', 'ex-desc-inp'].forEach((id) => {
      document.getElementById(id)?.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        if (id === 'ex-desc-inp' && event.shiftKey) return;
        event.preventDefault();
        this._addExercise();
      });
    });
  }

  static _renderAll() {
    this._renderExercises();
    this._renderWeeklyVisuals();
    this._renderStats();
  }

  static _renderExercises() {
    const state = this._state();
    const host = document.getElementById('ex-list');
    if (!host) return;

    host.innerHTML = '';
    if (!state.exercises?.length) {
      host.innerHTML = '<div style="font-size:13px;color:var(--txt3);padding:8px 2px">No exercises in plan yet. Add one below.</div>';
      return;
    }

    state.exercises.forEach((exercise) => {
      const item = document.createElement('div');
      item.className = `ex-item${exercise.done ? ' done' : ''}`;
      item.dataset.exId = exercise.id;
      item.tabIndex = 0;
      item.setAttribute('role', 'checkbox');
      item.setAttribute('aria-checked', exercise.done ? 'true' : 'false');

      item.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;justify-content:space-between">
          <div style="display:flex;align-items:center;gap:12px;min-width:0">
            <div class="ex-check has-input">
              <input
                type="checkbox"
                class="ex-complete-check"
                data-ex-toggle="${exercise.id}"
                aria-label="Mark ${exercise.name} as completed"
                ${exercise.done ? 'checked' : ''}
              />
            </div>
            <div>
              <div class="ex-name">${exercise.name}</div>
              <div class="ex-meta">${exercise.time || '-'} | ${exercise.details || '-'}</div>
            </div>
          </div>
          <button class="ex-delete-btn" type="button" data-ex-delete="${exercise.id}" aria-label="Delete exercise">Delete</button>
        </div>
      `;

      host.appendChild(item);
    });
  }

  static _renderWeeklyVisuals() {
    const state = this._state();
    const totalExercises = Math.max(state.exercises?.length || 0, 1);

    WEEK_DAY_KEYS.forEach((dayKey) => {
      const count = Number(state.weeklyLog?.[dayKey]) || 0;
      const percent = Math.min(100, Math.round((count / totalExercises) * 100));

      const bar = document.querySelector(`.day-progress[data-day="${dayKey}"]`);
      if (bar) bar.style.width = `${percent}%`;

      const value = document.querySelector(`[data-day-value="${dayKey}"]`);
      if (value) value.textContent = String(count);
    });

    this._renderWeeklyChart(state);
  }

  static _renderWeeklyChart(state) {
    const canvas = document.getElementById('ex-weekly-chart');
    if (!canvas || !window.Chart) return;

    const data = WEEK_DAY_KEYS.map((dayKey) => Number(state.weeklyLog?.[dayKey]) || 0);
    const labels = WEEK_DAY_KEYS.map((dayKey) => DAY_LABELS[dayKey]);
    const rootStyles = getComputedStyle(document.documentElement);
    const color = rootStyles.getPropertyValue('--emerald').trim() || '#34a853';

    if (this._weeklyChart) {
      this._weeklyChart.data.labels = labels;
      this._weeklyChart.data.datasets[0].data = data;
      this._weeklyChart.update();
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this._weeklyChart = new window.Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: `${color}CC`,
            borderColor: color,
            borderWidth: 1,
            borderRadius: 6,
            maxBarThickness: 28
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0, stepSize: 1 } },
          x: { grid: { display: false } }
        }
      }
    });
  }

  static _renderStats() {
    const state = this._state();
    const total = state.exercises?.length || 0;
    const completed = (state.exercises || []).filter((exercise) => exercise.done).length;
    const pending = Math.max(total - completed, 0);
    const weekTotal = Object.values(state.weeklyLog || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
    const recentSamples = [...(state.weekHistory || []).slice(-3), weekTotal];
    const average = recentSamples.length
      ? (recentSamples.reduce((sum, value) => sum + value, 0) / recentSamples.length).toFixed(1)
      : '0.0';
    const completionRate = total ? Math.round((completed / total) * 100) : 0;

    const summary = document.getElementById('physio-summary-text');
    if (summary) summary.textContent = `Today's exercise plan | ${total} sessions scheduled`;
    const completedEl = document.getElementById('physio-meta-completed');
    const pendingEl = document.getElementById('physio-meta-pending');
    const totalEl = document.getElementById('physio-meta-total');
    const weekEl = document.getElementById('ex-stat-week');
    const monthEl = document.getElementById('ex-stat-month');
    const rateEl = document.getElementById('ex-stat-rate');
    if (completedEl) completedEl.textContent = String(completed);
    if (pendingEl) pendingEl.textContent = String(pending);
    if (totalEl) totalEl.textContent = String(total);
    if (weekEl) weekEl.textContent = String(weekTotal);
    if (monthEl) monthEl.textContent = average;
    if (rateEl) rateEl.textContent = `${completionRate}%`;
  }

  static _toggleExercise(exerciseId, forcedDone = null) {
    if (!exerciseId) return;
    const current = (this._state().exercises || []).find((exercise) => exercise.id === exerciseId);
    if (!current) return;

    const done = forcedDone === null ? !current.done : Boolean(forcedDone);
    api.physio.toggleExercise(exerciseId, done)
      .then((payload) => {
        this._store?.set('physio', payload.physio);
      })
      .catch((error) => {
        Toast.error(error.message || 'Unable to update exercise.');
      });
  }

  static _addExercise() {
    const nameInput = document.getElementById('ex-name-inp');
    const timeInput = document.getElementById('ex-time-inp');
    const descInput = document.getElementById('ex-desc-inp');

    const name = nameInput?.value.trim() || '';
    const rawTime = timeInput?.value.trim() || '';
    const details = descInput?.value.trim() || '';

    if (!name) {
      Toast.warning('Please enter an exercise name.');
      return;
    }

    let time = '';
    if (rawTime) {
      const parsed = this._parseTime(rawTime);
      if (!parsed) {
        Toast.warning('Use time format hh:mm AM/PM.');
        return;
      }
      time = this._formatTime(parsed);
      this._setTimeState(parsed);
    }

    api.physio.createExercise({ name, time, details })
      .then((payload) => {
        this._store?.set('physio', payload.physio);
        if (nameInput) nameInput.value = '';
        if (timeInput) timeInput.value = '';
        if (descInput) descInput.value = '';
        this._syncDisplay();
        Toast.success('Exercise added to plan.');
      })
      .catch((error) => {
        Toast.error(error.message || 'Unable to add exercise.');
      });
  }

  static _initTimePicker() {
    const picker = document.getElementById('ex-time-picker');
    const input = document.getElementById('ex-time-inp');
    const trigger = document.getElementById('ex-time-trigger');
    const panel = document.getElementById('ex-time-panel');
    const hourCol = document.getElementById('ex-hour-col');
    const minCol = document.getElementById('ex-min-col');
    const merCol = document.getElementById('ex-mer-col');
    if (!picker || !input || !trigger || !panel || !hourCol || !minCol || !merCol) return;

    if (!hourCol.childElementCount) {
      hourCol.innerHTML = Array.from({ length: 12 }, (_, index) => {
        const value = String(index + 1).padStart(2, '0');
        return `<button type="button" class="time-picker-item" data-time-part="hour" data-time-value="${value}">${value}</button>`;
      }).join('');
    }

    if (!minCol.childElementCount) {
      minCol.innerHTML = Array.from({ length: 60 }, (_, index) => {
        const value = String(index).padStart(2, '0');
        return `<button type="button" class="time-picker-item" data-time-part="minute" data-time-value="${value}">${value}</button>`;
      }).join('');
    }

    if (!merCol.childElementCount) {
      merCol.innerHTML = ['AM', 'PM']
        .map((value) => `<button type="button" class="time-picker-item" data-time-part="meridiem" data-time-value="${value}">${value}</button>`)
        .join('');
    }

    if (this._pickerBound) return;

    const closePanel = () => {
      panel.classList.remove('open');
      panel.setAttribute('aria-hidden', 'true');
      trigger.setAttribute('aria-expanded', 'false');
    };

    const openPanel = () => {
      panel.classList.add('open');
      panel.setAttribute('aria-hidden', 'false');
      trigger.setAttribute('aria-expanded', 'true');
    };

    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      panel.classList.contains('open') ? closePanel() : openPanel();
    });

    panel.addEventListener('click', (event) => {
      const button = event.target.closest('[data-time-part]');
      if (!button) return;
      const part = button.getAttribute('data-time-part');
      const value = button.getAttribute('data-time-value');
      this._timeState[part] = value;
      this._syncDisplay();
      input.value = this._formatTime(this._timeState);
    });

    input.addEventListener('blur', () => {
      const raw = input.value.trim();
      if (!raw) return;
      const parsed = this._parseTime(raw);
      if (!parsed) {
        Toast.warning('Use time format hh:mm AM/PM.');
        input.value = this._formatTime(this._timeState);
        return;
      }
      this._setTimeState(parsed);
      input.value = this._formatTime(parsed);
    });

    document.addEventListener('click', (event) => {
      if (!picker.contains(event.target)) {
        closePanel();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closePanel();
    });

    this._pickerBound = true;
    this._syncDisplay();
  }

  static _setTimeState(parsed) {
    this._timeState = {
      hour: parsed.hour,
      minute: parsed.minute,
      meridiem: parsed.meridiem
    };
    this._syncDisplay();
  }

  static _syncDisplay() {
    const display = document.getElementById('ex-time-display');
    const input = document.getElementById('ex-time-inp');
    const value = this._formatTime(this._timeState);
    if (display) display.textContent = value;
    document.querySelectorAll('#ex-time-panel [data-time-part]').forEach((button) => {
      const part = button.getAttribute('data-time-part');
      const entryValue = button.getAttribute('data-time-value');
      button.classList.toggle('active', this._timeState[part] === entryValue);
    });
    if (input && !input.value.trim()) {
      input.placeholder = 'hh:mm AM/PM';
    }
  }

  static _formatTime(time) {
    return `${time.hour}:${time.minute} ${time.meridiem}`;
  }

  static _parseTime(raw) {
    const match = raw.match(/^\s*(\d{1,2})(?:\s*:\s*(\d{1,2}))?\s*([AaPp][Mm])?\s*$/);
    if (!match) return null;
    let hour = Number(match[1]);
    const minute = match[2] === undefined ? 0 : Number(match[2]);
    let meridiem = match[3] ? match[3].toUpperCase() : '';
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || minute < 0 || minute > 59) return null;
    if (meridiem) {
      if (hour < 1 || hour > 12) return null;
    } else {
      if (hour < 0 || hour > 23) return null;
      meridiem = hour >= 12 ? 'PM' : 'AM';
      hour = hour % 12;
      if (hour === 0) hour = 12;
    }
    return {
      hour: String(hour).padStart(2, '0'),
      minute: String(minute).padStart(2, '0'),
      meridiem
    };
  }
}
