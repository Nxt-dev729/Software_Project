import { createLocalTimestamp, formatDateTime } from '../scripts/helpers/dom.js';

function sortByNewest(items = []) {
  return [...items].sort((left, right) => right.sortValue - left.sortValue);
}

function sortBySoonest(items = []) {
  return [...items].sort((left, right) => left.sortValue - right.sortValue);
}

function toTimestamp(value, fallback = '') {
  if (!value) {
    return fallback;
  }

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return value;
  }

  return fallback;
}

function toSortValue(value, fallback = 0) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.getTime();
}

function buildItem({ id, icon, iconClass, message, at }) {
  const timestamp = toTimestamp(at, createLocalTimestamp());
  return {
    id,
    icon,
    iconClass,
    message,
    at: timestamp,
    timeLabel: formatDateTime(timestamp),
    sortValue: toSortValue(timestamp, 0)
  };
}

function guessSessionTimestamp(dateLabel = '', timeLabel = '') {
  const dateMatch = String(dateLabel).match(/([A-Za-z]{3})\s+(\d{1,2})/);
  const timeMatch = String(timeLabel).match(/(\d{1,2}):(\d{2})\s*([AP]M)/i);
  if (!dateMatch || !timeMatch) {
    return '';
  }

  const monthIndex = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    .findIndex((month) => month.toLowerCase() === dateMatch[1].toLowerCase());
  if (monthIndex < 0) {
    return '';
  }

  const now = new Date();
  let hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const meridiem = timeMatch[3].toUpperCase();

  if (meridiem === 'PM' && hour !== 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;

  const localDate = new Date(now.getFullYear(), monthIndex, Number(dateMatch[2]), hour, minute, 0);
  return `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(2, '0')}-${String(localDate.getDate()).padStart(2, '0')}T${String(localDate.getHours()).padStart(2, '0')}:${String(localDate.getMinutes()).padStart(2, '0')}:00`;
}

export function buildNotificationFeed(store) {
  const auth = store?.get?.('auth') || {};
  const profile = store?.get?.('profile') || {};
  const preferences = store?.get?.('notifications') || {};
  const habits = store?.get?.('habits') || {};
  const habitHeatmap = store?.get?.('habitHeatmap') || {};
  const physio = store?.get?.('physio') || {};
  const recovery = store?.get?.('recovery') || {};
  const courses = Array.isArray(store?.get?.('courses')) ? store.get('courses') : [];
  const assignments = Array.isArray(store?.get?.('assignments')) ? store.get('assignments') : [];
  const assignmentActivity = Array.isArray(store?.get?.('assignmentActivity')) ? store.get('assignmentActivity') : [];
  const studyLog = Array.isArray(store?.get?.('studyLog')) ? store.get('studyLog') : [];
  const therapy = store?.get?.('therapy') || {};
  const medicalRecords = Array.isArray(store?.get?.('medicalRecords')) ? store.get('medicalRecords') : [];
  const feedback = store?.get?.('feedback') || {};
  const flatHabits = Object.values(habits).filter(Array.isArray).flat();
  const doneHabits = flatHabits.filter((habit) => Boolean(habit?.completed)).length;
  const pendingHabits = Math.max(flatHabits.length - doneHabits, 0);
  const pendingExercises = (Array.isArray(physio.exercises) ? physio.exercises : []).filter((exercise) => !exercise.done);
  const pendingAssignments = assignments.filter((assignment) => !assignment.completed);
  const nearestAssignment = sortBySoonest(pendingAssignments.map((assignment) => ({
    assignment,
    sortValue: toSortValue(`${assignment.dueDate || ''}T23:59:00`, Number.MAX_SAFE_INTEGER)
  })))[0]?.assignment || null;
  const nextSession = (Array.isArray(therapy.sessions) ? therapy.sessions : []).find((session) => String(session.status || '').toLowerCase() !== 'completed') || null;
  const inProgressMilestone = (Array.isArray(recovery.milestones) ? recovery.milestones : []).find((milestone) => String(milestone.status || '').toLowerCase() === 'in progress') || null;
  const latestFeedback = Array.isArray(feedback.submissions) ? feedback.submissions.at(-1) : null;
  const items = [];

  if (auth?.user || profile?.fullName) {
    const displayName = profile.fullName || auth.user?.profile?.fullName || auth.user?.email || 'your profile';
    items.push(buildItem({
      id: 'profile-sync',
      icon: '👤',
      iconClass: 'ic-blue',
      message: `Profile synced for ${displayName}${profile.studentId ? ` | ${profile.studentId}` : ''}`,
      at: profile?._meta?.updatedAtLocal || auth.user?.updatedAt || auth.user?.lastLoginAt
    }));
  }

  if (preferences?._meta?.updatedAtLocal) {
    items.push(buildItem({
      id: 'notification-settings',
      icon: '🔔',
      iconClass: 'ic-gold',
      message: `Notification settings synced | Habits ${preferences.habitReminders ? 'on' : 'off'}, Physio ${preferences.physioReminders ? 'on' : 'off'}, Streak alerts ${preferences.streakAlerts ? 'on' : 'off'}`,
      at: preferences._meta.updatedAtLocal
    }));
  }

  if (flatHabits.length && preferences.habitReminders !== false) {
    items.push(buildItem({
      id: 'habit-progress',
      icon: '✅',
      iconClass: pendingHabits ? 'ic-amber' : 'ic-green',
      message: pendingHabits
        ? `${pendingHabits} habits still pending today | ${doneHabits}/${flatHabits.length} completed`
        : `All habits completed today | ${doneHabits}/${flatHabits.length} done`,
      at: habitHeatmap?.meta?.generatedAt || profile?._meta?.updatedAtLocal || auth.user?.lastLoginAt
    }));
  }

  if (pendingExercises.length && preferences.physioReminders !== false) {
    items.push(buildItem({
      id: 'physio-pending',
      icon: '🏃',
      iconClass: 'ic-teal',
      message: `${pendingExercises.length} physiotherapy session${pendingExercises.length === 1 ? '' : 's'} pending today`,
      at: physio?._meta?.updatedAtLocal || profile?._meta?.updatedAtLocal || auth.user?.lastLoginAt
    }));
  }

  if (nearestAssignment) {
    items.push(buildItem({
      id: `assignment-due-${nearestAssignment.id}`,
      icon: '📚',
      iconClass: 'ic-violet',
      message: `Pending assignment: ${nearestAssignment.title} | Due ${nearestAssignment.dueDate || 'soon'}`,
      at: `${nearestAssignment.dueDate || ''}T23:59:00`
    }));
  }

  assignmentActivity
    .slice(-3)
    .reverse()
    .forEach((entry) => {
      items.push(buildItem({
        id: `assignment-activity-${entry.id}`,
        icon: '📝',
        iconClass: 'ic-violet',
        message: entry.message || 'Assignment activity updated',
        at: entry.at
      }));
    });

  studyLog
    .slice(-2)
    .reverse()
    .forEach((entry) => {
      items.push(buildItem({
        id: `study-log-${entry.id}`,
        icon: '⏱',
        iconClass: 'ic-blue',
        message: `Study session logged: ${entry.label || 'Focus session'}`,
        at: entry.at
      }));
    });

  if (nextSession) {
    items.push(buildItem({
      id: `therapy-${nextSession.id}`,
      icon: '🫀',
      iconClass: 'ic-rose',
      message: `Upcoming session: ${nextSession.title || 'Therapy'} with ${nextSession.doctor || 'doctor'} | ${nextSession.dateLabel || ''} ${nextSession.timeLabel || ''}`.trim(),
      at: guessSessionTimestamp(nextSession.dateLabel, nextSession.timeLabel) || therapy?._meta?.updatedAtLocal || auth.user?.lastLoginAt
    }));
  }

  if (inProgressMilestone) {
    items.push(buildItem({
      id: `recovery-${inProgressMilestone.id}`,
      icon: '💪',
      iconClass: 'ic-green',
      message: `Recovery milestone in progress: ${inProgressMilestone.title}`,
      at: recovery?._meta?.updatedAtLocal || auth.user?.lastLoginAt
    }));
  }

  if (medicalRecords.length) {
    items.push(buildItem({
      id: 'medical-records',
      icon: '🗂',
      iconClass: 'ic-gold',
      message: `${medicalRecords.length} medical record${medicalRecords.length === 1 ? '' : 's'} available in your profile`,
      at: store?.get?.('medicalInfo')?.updatedAt || auth.user?.lastLoginAt
    }));
  }

  if (latestFeedback) {
    items.push(buildItem({
      id: `feedback-${latestFeedback.id || 'latest'}`,
      icon: '💬',
      iconClass: 'ic-teal',
      message: `Feedback submitted${latestFeedback.category ? ` | ${latestFeedback.category}` : ''}`,
      at: latestFeedback.at || feedback?._meta?.updatedAtLocal
    }));
  } else if (courses.length || flatHabits.length) {
    items.push(buildItem({
      id: 'feedback-reminder',
      icon: '✨',
      iconClass: 'ic-amber',
      message: 'Share feedback anytime from the Feedback page to help improve your workspace',
      at: auth.user?.lastLoginAt || createLocalTimestamp()
    }));
  }

  return sortByNewest(items)
    .filter((item, index, collection) => collection.findIndex((candidate) => candidate.id === item.id) === index)
    .slice(0, 8);
}
