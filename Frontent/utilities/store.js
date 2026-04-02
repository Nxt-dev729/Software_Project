export class Store {
  constructor(initialState = {}) {
    this._state = structuredClone(initialState);
    this._listeners = {};
  }

  get(key) {
    return this._state[key];
  }

  set(key, value) {
    this._state[key] = value;
    this._emit(key, value);
  }

  update(key, updater) {
    if (typeof updater !== 'function') return;
    this.set(key, updater(structuredClone(this._state[key])));
  }

  subscribe(key, listener) {
    if (!this._listeners[key]) {
      this._listeners[key] = [];
    }
    this._listeners[key].push(listener);
    return () => {
      this._listeners[key] = this._listeners[key].filter((fn) => fn !== listener);
    };
  }

  _emit(key, value) {
    (this._listeners[key] || []).forEach((listener) => listener(value));
  }

  replaceState(nextState = {}) {
    this._state = structuredClone(nextState);
    Object.keys(this._listeners).forEach((key) => this._emit(key, this._state[key]));
  }
}

export const initialState = {
  auth: { authenticated: false, user: null },
  habits: { medical: [], physical: [], mental: [], academic: [], other: [] },
  habitHeatmap: {
    weeks: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
    columns: [],
    data: [[], [], [], []]
  },
  courses: [],
  assignments: [],
  assignmentActivity: [],
  studyLog: [],
  medicalRecords: [],
  medicalInfo: { records: [], updatedAt: '' },
  physio: { exercises: [], weeklyLog: { mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0, sun: 0 }, weekHistory: [], activeWeek: '' },
  recovery: { milestones: [], metrics: [] },
  therapy: { completedTotal: 0, sessions: [], doctors: [] },
  profile: { fullName: '', studentId: '', program: '', institute: '', recoveryWeek: '' },
  notifications: { physioReminders: true, habitReminders: true, streakAlerts: true },
  theme: 'light',
  feedback: { rating: 0, category: 'general', type: 'positive', anonymous: false, submissions: [] }
};

export const store = new Store(initialState);
