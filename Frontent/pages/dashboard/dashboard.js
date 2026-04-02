import { DonutChart } from '../../components/chart/chart.js';
import { buildGamificationState } from '../../utilities/gamification.js';
import { formatDate, formatDateTime } from '../../scripts/helpers/dom.js';

const GRADE_POINTS = { 'A+': 10, A: 9, 'B+': 8, B: 7, 'C+': 6, C: 5, D: 4, F: 0, NA: 0 };
const METRIC_COLOR_MAP = {
  teal: 'var(--teal)',
  emerald: 'var(--emerald)',
  gold: 'var(--gold)',
  violet: 'var(--violet)',
  rose: 'var(--rose)'
};

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function parseClockLabel(timeLabel = '') {
  const match = String(timeLabel || '').trim().match(/^(\d{1,2}):(\d{2})\s*([AP]M)$/i);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3].toUpperCase();

  if (meridiem === 'PM' && hour !== 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;

  return {
    sortValue: hour * 60 + minute,
    display: `${String(match[1]).padStart(2, '0')}:${match[2]}`,
    meridiem
  };
}

function parseIsoDate(dateValue = '') {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  return {
    sortValue: date.getTime(),
    display: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  };
}

function createLocalDateTime(dateValue = '', timeValue = '') {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const parsedTime = parseClockLabel(timeValue);
  if (parsedTime) {
    const withTime = new Date(date);
    const [hours, minutes] = parsedTime.display.split(':').map(Number);
    withTime.setHours(hours, minutes, 0, 0);
    return withTime;
  }

  date.setHours(0, 0, 0, 0);
  return date;
}

function parseMonthDayLabel(dateLabel = '', timeLabel = '') {
  const dateMatch = String(dateLabel).match(/([A-Za-z]{3})\s+(\d{1,2})/);
  if (!dateMatch) {
    return null;
  }

  const monthIndex = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    .findIndex((month) => month.toLowerCase() === dateMatch[1].toLowerCase());
  if (monthIndex < 0) {
    return null;
  }

  const now = new Date();
  const value = new Date(now.getFullYear(), monthIndex, Number(dateMatch[2]), 0, 0, 0, 0);
  const parsedTime = parseClockLabel(timeLabel);
  if (parsedTime) {
    const [hours, minutes] = parsedTime.display.split(':').map(Number);
    value.setHours(hours, minutes, 0, 0);
  }

  return value;
}

function buildScheduleMeta(value, fallbackDate = '', fallbackTime = '') {
  if (!value || Number.isNaN(value.getTime?.())) {
    return {
      sortValue: Number.MAX_SAFE_INTEGER,
      dateText: fallbackDate || formatDate(new Date()),
      timeText: fallbackTime || '--:--'
    };
  }

  return {
    sortValue: value.getTime(),
    dateText: value.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
    timeText: value.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
  };
}

export class DashboardPage {
  static _subscribed = false;

  static init(store) {
    this._render(store);

    if (this._subscribed) {
      return;
    }

    ['profile', 'habits', 'physio', 'recovery', 'courses', 'assignments', 'therapy', 'medicalRecords', 'feedback'].forEach((key) => {
      store.subscribe(key, () => this._render(store));
    });

    this._subscribed = true;
  }

  static _render(store) {
    const profile = store.get('profile') || {};
    const habits = this._safeHabits(store.get('habits'));
    const physio = store.get('physio') || {};
    const recovery = store.get('recovery') || { milestones: [], metrics: [] };
    const courses = Array.isArray(store.get('courses')) ? store.get('courses') : [];
    const assignments = Array.isArray(store.get('assignments')) ? store.get('assignments') : [];
    const therapy = store.get('therapy') || { sessions: [], completedTotal: 0 };
    const allHabits = this._flattenHabits(habits);
    const doneToday = allHabits.filter((habit) => habit.completed).length;
    const gamification = buildGamificationState(store);
    const recoverySummary = this._recoverySummary(recovery);
    const learningSummary = this._learningSummary(courses);
    const sessionSummary = this._sessionSummary(physio, therapy);

    DonutChart.update('dash-donut', doneToday, allHabits.length);

    this._renderHeader(profile, gamification, recoverySummary, courses);
    this._renderStats(recoverySummary, gamification, learningSummary, sessionSummary, allHabits, doneToday);
    this._updateLegend(habits);
    this._renderSchedule(physio, assignments, therapy);
    this._renderMilestones(recovery.milestones || []);
    this._renderMetricProgress(recovery.metrics || []);
  }

  static _renderHeader(profile, gamification, recoverySummary, courses) {
    const greetingEl = document.getElementById('dashboard-greeting');
    const subtitleEl = document.getElementById('dashboard-subtitle');
    const streakEl = document.getElementById('dashboard-streak-meta');
    const pointsEl = document.getElementById('dashboard-points-total');
    const recoveryEl = document.getElementById('dashboard-recovery-meta');
    const coursesEl = document.getElementById('dashboard-courses-meta');

    if (greetingEl) greetingEl.textContent = `${this._greeting()}, ${this._firstName(profile.fullName || 'there')}`;
    if (subtitleEl) subtitleEl.textContent = `${profile.recoveryWeek || 'Recovery plan'} | ${recoverySummary.completedCount}/${recoverySummary.totalMilestones} milestones complete`;
    if (streakEl) streakEl.textContent = `${gamification.metrics.bestStreak}-day`;
    if (pointsEl) pointsEl.textContent = String(gamification.totalPoints);
    if (recoveryEl) recoveryEl.textContent = `${recoverySummary.overallPct}%`;
    if (coursesEl) coursesEl.textContent = String(courses.filter((course) => String(course.status || '') !== 'Completed').length);
  }

  static _renderStats(recoverySummary, gamification, learningSummary, sessionSummary, allHabits, doneToday) {
    const recoveryVal = document.getElementById('dash-recovery-score');
    const recoverySub = document.getElementById('dash-recovery-sub');
    const streakVal = document.getElementById('dash-streak-val');
    const streakSub = document.getElementById('dash-streak-sub');
    const gpaVal = document.getElementById('dash-gpa-val');
    const gpaSub = document.getElementById('dash-gpa-sub');
    const sessionsVal = document.getElementById('dash-sessions-val');
    const sessionsSub = document.getElementById('dash-sessions-sub');

    if (recoveryVal) recoveryVal.textContent = String(recoverySummary.overallPct);
    if (recoverySub) recoverySub.textContent = `${recoverySummary.completedCount}/${recoverySummary.totalMilestones} milestones complete`;
    if (streakVal) streakVal.textContent = String(gamification.metrics.bestStreak);
    if (streakSub) streakSub.textContent = `${doneToday}/${allHabits.length} habits done today`;
    if (gpaVal) gpaVal.textContent = learningSummary.avgGpa;
    if (gpaSub) gpaSub.textContent = `${learningSummary.gradedCourses} graded courses`;
    if (sessionsVal) sessionsVal.textContent = String(sessionSummary.total);
    if (sessionsSub) sessionsSub.textContent = 'Physio + therapy logged';
  }

  static _renderSchedule(physio, assignments, therapy) {
    const listEl = document.getElementById('dashboard-schedule-list');
    const countEl = document.getElementById('dashboard-schedule-count');
    if (!listEl || !countEl) {
      return;
    }

    const items = [
      ...(Array.isArray(physio.exercises) ? physio.exercises : []).map((exercise) => {
        const scheduleDate = createLocalDateTime(new Date(), exercise.time);
        const scheduleMeta = buildScheduleMeta(scheduleDate, formatDate(new Date()), exercise.time || '--:--');
        return {
          type: 'physio',
          sortValue: scheduleMeta.sortValue,
          dateText: scheduleMeta.dateText,
          timeText: scheduleMeta.timeText,
          title: exercise.name || 'Exercise',
          meta: `Physiotherapy | ${exercise.details || 'Planned session'}${exercise.done ? ' | Done' : ''}`
        };
      }),
      ...(Array.isArray(assignments) ? assignments : [])
        .filter((assignment) => !assignment.completed)
        .map((assignment) => {
          const scheduleDate = createLocalDateTime(assignment.dueDate, '11:59 PM');
          const scheduleMeta = buildScheduleMeta(scheduleDate, formatDate(new Date(assignment.dueDate)), '23:59');
          return {
            type: 'learning',
            sortValue: scheduleMeta.sortValue,
            dateText: scheduleMeta.dateText,
            timeText: scheduleMeta.timeText,
            title: assignment.title || 'Assignment',
            meta: `${assignment.courseCode || 'Course'} | Pending assignment`
          };
        }),
      ...(Array.isArray(therapy.sessions) ? therapy.sessions : []).map((session) => {
        const scheduleDate = parseMonthDayLabel(session.dateLabel, session.timeLabel);
        const scheduleMeta = buildScheduleMeta(scheduleDate, session.dateLabel || formatDate(new Date()), session.timeLabel || '--:--');
        return {
          type: 'therapy',
          sortValue: scheduleMeta.sortValue,
          dateText: scheduleMeta.dateText,
          timeText: scheduleMeta.timeText,
          title: `${session.title || 'Therapy'} - ${session.doctor || 'Doctor'}`,
          meta: `Therapy | ${session.durationLabel || 'Scheduled'}`
        };
      })
    ]
      .sort((a, b) => a.sortValue - b.sortValue)
      .slice(0, 8);

    countEl.textContent = `${items.length} activities | ${formatDate(new Date())}`;

    if (!items.length) {
      listEl.innerHTML = '<div style="padding:10px 12px;color:var(--txt3);font-size:12px;text-align:center">No upcoming items yet.</div>';
      return;
    }

    const theme = {
      physio: { bg: 'var(--teal-lt)', border: 'var(--teal)', text: 'var(--teal)' },
      learning: { bg: 'var(--violet-lt)', border: 'var(--violet)', text: 'var(--violet)' },
      therapy: { bg: 'var(--rose-lt)', border: 'var(--rose)', text: 'var(--rose)' }
    };

    listEl.innerHTML = items
      .map((item) => {
        const colors = theme[item.type] || theme.learning;
        return `
          <div style="display:flex;gap:12px;align-items:center;padding:10px 12px;background:${colors.bg};border-radius:10px;border-left:3px solid ${colors.border}">
            <div style="font-size:12px;font-weight:700;color:${colors.text};width:70px;flex-shrink:0">
              ${escapeHtml(item.dateText)}
              <div style="font-weight:400;color:var(--txt3)">${escapeHtml(item.timeText)}</div>
            </div>
            <div>
              <div style="font-size:13px;font-weight:500;color:var(--txt1)">${escapeHtml(item.title)}</div>
              <div style="font-size:11px;color:var(--txt3)">${escapeHtml(item.meta)}</div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  static _renderMilestones(milestones) {
    const host = document.getElementById('dashboard-milestones-list');
    if (!host) {
      return;
    }

    const items = Array.isArray(milestones) ? milestones.slice(0, 6) : [];
    if (!items.length) {
      host.innerHTML = '<div style="color:var(--txt3);font-size:12px;padding:8px 2px">No recovery milestones yet.</div>';
      return;
    }

    host.innerHTML = items
      .map((milestone) => {
        const status = String(milestone.status || '').toLowerCase();
        const dotClass = status === 'completed' ? 'done' : (status === 'in progress' ? 'active' : 'future');
        const dateLabel = milestone.targetDate
          ? new Date(milestone.targetDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
          : '-';
        const meta = status === 'completed'
          ? `${dateLabel} | Done`
          : `Target: ${dateLabel} - ${milestone.status || 'Planned'}`;

        return `
          <div class="milestone-item">
            <div class="milestone-dot ${dotClass}"></div>
            <div class="milestone-txt">${escapeHtml(milestone.title || 'Milestone')}</div>
            <div class="milestone-date">${escapeHtml(meta)}</div>
          </div>
        `;
      })
      .join('');
  }

  static _renderMetricProgress(metrics) {
    const host = document.getElementById('dashboard-recovery-progress');
    if (!host) {
      return;
    }

    const items = Array.isArray(metrics) ? metrics : [];
    if (!items.length) {
      host.innerHTML = '<div style="color:var(--txt3);font-size:12px;padding:8px 2px">No recovery metrics available.</div>';
      return;
    }

    host.innerHTML = items
      .map((metric) => {
        const value = Math.max(0, Math.min(100, Number(metric.value) || 0));
        const color = METRIC_COLOR_MAP[String(metric.color || '').toLowerCase()] || 'var(--teal)';

        return `
          <div>
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--txt2);margin-bottom:5px">
              <span>${escapeHtml(metric.label || 'Metric')}</span>
              <span style="font-weight:600;color:${color}">${value}%</span>
            </div>
            <div class="prog-bg">
              <div class="prog-fill" style="width:${value}%;background:${color}"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  static _recoverySummary(recovery) {
    const milestones = Array.isArray(recovery.milestones) ? recovery.milestones : [];
    const metrics = Array.isArray(recovery.metrics) ? recovery.metrics : [];
    const completedCount = milestones.filter((item) => String(item.status || '').toLowerCase() === 'completed').length;
    const overallPct = metrics.length
      ? Math.round(metrics.reduce((sum, metric) => sum + (Number(metric.value) || 0), 0) / metrics.length)
      : (milestones.length ? Math.round((completedCount / milestones.length) * 100) : 0);

    return {
      overallPct,
      completedCount,
      totalMilestones: milestones.length
    };
  }

  static _learningSummary(courses) {
    const gradedCourses = courses.filter((course) => String(course.status || '').toLowerCase() === 'completed' && String(course.grade || 'NA').toUpperCase() !== 'NA');
    const avgGpa = gradedCourses.length
      ? (
          gradedCourses.reduce((sum, course) => sum + (GRADE_POINTS[String(course.grade || 'NA').toUpperCase()] ?? 0), 0) /
          gradedCourses.length
        ).toFixed(1)
      : '0.0';

    return {
      avgGpa,
      gradedCourses: gradedCourses.length
    };
  }

  static _sessionSummary(physio, therapy) {
    const physioWeekTotal = Object.values(physio.weeklyLog || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
    const therapyCompleted = Number(therapy.completedTotal) || 0;

    return {
      total: physioWeekTotal + therapyCompleted
    };
  }

  static _updateLegend(habits) {
    const legend = document.getElementById('hab-legend');
    if (!legend) {
      return;
    }

    const cats = [
      { key: 'medical', label: 'Medical', color: 'var(--rose)' },
      { key: 'physical', label: 'Physical', color: 'var(--teal)' },
      { key: 'mental', label: 'Mental', color: 'var(--violet)' }
    ];

    legend.innerHTML = cats
      .map((cat) => {
        const group = Array.isArray(habits[cat.key]) ? habits[cat.key] : [];
        const done = group.filter((habit) => habit.completed).length;
        const total = group.length;

        return `<div style="display:flex;align-items:center;gap:8px">
        <div style="width:8px;height:8px;border-radius:50%;background:${cat.color};flex-shrink:0"></div>
        <div style="font-size:12px;color:var(--txt2);flex:1">${cat.label}</div>
        <div style="font-size:12px;font-weight:600;color:var(--txt1)">${done}/${total}</div>
      </div>`;
      })
      .join('');
  }

  static _safeHabits(habits) {
    return {
      medical: Array.isArray(habits?.medical) ? habits.medical : [],
      physical: Array.isArray(habits?.physical) ? habits.physical : [],
      mental: Array.isArray(habits?.mental) ? habits.mental : [],
      academic: Array.isArray(habits?.academic) ? habits.academic : [],
      other: Array.isArray(habits?.other) ? habits.other : []
    };
  }

  static _flattenHabits(habits) {
    return [
      ...habits.medical,
      ...habits.physical,
      ...habits.mental,
      ...habits.academic,
      ...habits.other
    ];
  }

  static _firstName(fullName) {
    return String(fullName || '').trim().split(/\s+/).filter(Boolean)[0] || 'there';
  }

  static _greeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }
}


