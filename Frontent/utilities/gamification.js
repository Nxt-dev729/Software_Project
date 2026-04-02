const CATEGORY_KEYS = ['medical', 'physical', 'mental', 'academic', 'other'];

export const BADGE_DEFS = [
  { id: 'first_login', key: 'loginCount', title: 'First Steps', short: 'FS', desc: 'Logged in for the first time', pts: 50, target: 1 },
  { id: 'streak_7', key: 'bestStreak', title: 'Week Warrior', short: 'WW', desc: 'Reach a 7-day habit streak', pts: 100, target: 7 },
  { id: 'streak_21', key: 'bestStreak', title: '21-Day Legend', short: '21', desc: 'Reach a 21-day habit streak', pts: 200, target: 21 },
  { id: 'streak_30', key: 'bestStreak', title: '30-Day Champion', short: '30', desc: 'Reach a 30-day habit streak', pts: 300, target: 30 },
  { id: 'physio_10', key: 'physioSessions', title: 'Physio Pro', short: 'P10', desc: 'Complete 10 physio sessions', pts: 150, target: 10 },
  { id: 'physio_50', key: 'physioSessions', title: 'Recovery Master', short: 'P50', desc: 'Complete 50 physio sessions', pts: 500, target: 50 },
  { id: 'course_add', key: 'coursesCount', title: 'Scholar', short: 'SC', desc: 'Add your first course', pts: 75, target: 1 },
  { id: 'record_upload', key: 'recordsCount', title: 'Organized', short: 'OR', desc: 'Upload your first medical record', pts: 50, target: 1 },
  { id: 'record_keeper', key: 'recordsCount', title: 'Record Keeper', short: 'RK', desc: 'Store 5 medical records', pts: 120, target: 5 },
  { id: 'feedback_first', key: 'feedbackCount', title: 'Voice Matters', short: 'FB', desc: 'Submit your first feedback', pts: 60, target: 1 }
];

function flattenHabits(habits = {}) {
  return CATEGORY_KEYS.flatMap((key) => (Array.isArray(habits[key]) ? habits[key] : []));
}

export function getGamificationMetrics(store) {
  const habits = flattenHabits(store?.get?.('habits') || {});
  const physio = store?.get?.('physio') || {};
  const courses = Array.isArray(store?.get?.('courses')) ? store.get('courses') : [];
  const medicalRecords = Array.isArray(store?.get?.('medicalRecords')) ? store.get('medicalRecords') : [];
  const feedbackSubmissions = Array.isArray(store?.get?.('feedback')?.submissions) ? store.get('feedback').submissions : [];

  return {
    loginCount: 1,
    bestStreak: habits.reduce((max, habit) => Math.max(max, Number(habit?.streak) || 0), 0),
    physioSessions: Object.values(physio.weeklyLog || {}).reduce((sum, value) => sum + (Number(value) || 0), 0),
    coursesCount: courses.length,
    recordsCount: medicalRecords.length,
    feedbackCount: feedbackSubmissions.length,
    habitPoints: habits.reduce((sum, habit) => sum + (Number(habit?.points) || 0), 0)
  };
}

export function buildGamificationState(store) {
  const metrics = getGamificationMetrics(store);
  const badges = BADGE_DEFS.map((def) => {
    const current = Number(metrics[def.key]) || 0;
    const unlocked = current >= def.target;

    return {
      ...def,
      current,
      unlocked,
      progressPct: Math.min(100, Math.round((current / def.target) * 100))
    };
  });

  const achievementPoints = badges
    .filter((badge) => badge.unlocked)
    .reduce((sum, badge) => sum + badge.pts, 0);
  const habitPoints = metrics.habitPoints;
  const totalPoints = habitPoints + achievementPoints;
  const unlockedCount = badges.filter((badge) => badge.unlocked).length;
  const lockedCount = badges.length - unlockedCount;
  const nextBadge = badges
    .filter((badge) => !badge.unlocked)
    .sort((a, b) => (a.target - a.current) - (b.target - b.current))[0] || null;
  const level = Math.floor(totalPoints / 200) + 1;
  const levelProgress = totalPoints % 200;
  const levelProgressPct = Math.min(100, (levelProgress / 200) * 100);
  const pointsToNextLevel = 200 - levelProgress || 200;

  return {
    metrics,
    badges,
    totalPoints,
    habitPoints,
    achievementPoints,
    unlockedCount,
    lockedCount,
    nextBadge,
    level,
    levelProgressPct,
    pointsToNextLevel
  };
}
