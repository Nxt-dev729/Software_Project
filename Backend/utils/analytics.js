function flattenHabits(habits = {}) {
  return Object.values(habits)
    .filter(Array.isArray)
    .flat();
}

function calculateHabitSummary(habits = {}) {
  const allHabits = flattenHabits(habits);
  const doneToday = allHabits.filter((habit) => Boolean(habit.completed)).length;
  const total = allHabits.length;

  return {
    total,
    doneToday,
    completionPct: total ? Math.round((doneToday / total) * 100) : 0,
    bestStreak: allHabits.reduce((max, habit) => Math.max(max, Number(habit.streak) || 0), 0)
  };
}

function buildAchievementBadges(data) {
  const habits = flattenHabits(data.habitsState.habits);
  const feedbackCount = (data.feedback.submissions || []).length;
  const recordCount = (data.medical.medicalRecords || []).length;
  const courseCount = (data.learning.courses || []).length;
  const physioSessions = Object.values(data.physio.weeklyLog || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const bestStreak = habits.reduce((max, habit) => Math.max(max, Number(habit.streak) || 0), 0);

  return [
    { id: 'first_login', title: 'First Steps', short: 'FS', desc: 'Logged in for the first time', pts: 50, unlocked: true, current: 1, target: 1 },
    { id: 'streak_7', title: 'Week Warrior', short: 'WW', desc: 'Reach a 7-day habit streak', pts: 100, unlocked: bestStreak >= 7, current: bestStreak, target: 7 },
    { id: 'streak_21', title: '21-Day Legend', short: '21', desc: 'Reach a 21-day habit streak', pts: 200, unlocked: bestStreak >= 21, current: bestStreak, target: 21 },
    { id: 'streak_30', title: '30-Day Champion', short: '30', desc: 'Reach a 30-day habit streak', pts: 300, unlocked: bestStreak >= 30, current: bestStreak, target: 30 },
    { id: 'physio_10', title: 'Physio Pro', short: 'P10', desc: 'Complete 10 physio sessions', pts: 150, unlocked: physioSessions >= 10, current: physioSessions, target: 10 },
    { id: 'physio_50', title: 'Recovery Master', short: 'P50', desc: 'Complete 50 physio sessions', pts: 500, unlocked: physioSessions >= 50, current: physioSessions, target: 50 },
    { id: 'course_add', title: 'Scholar', short: 'SC', desc: 'Add your first course', pts: 75, unlocked: courseCount >= 1, current: courseCount, target: 1 },
    { id: 'record_upload', title: 'Organized', short: 'OR', desc: 'Upload your first medical record', pts: 50, unlocked: recordCount >= 1, current: recordCount, target: 1 },
    { id: 'record_keeper', title: 'Record Keeper', short: 'RK', desc: 'Store 5 medical records', pts: 120, unlocked: recordCount >= 5, current: recordCount, target: 5 },
    { id: 'feedback_first', title: 'Voice Matters', short: 'FB', desc: 'Submit your first feedback', pts: 60, unlocked: feedbackCount >= 1, current: feedbackCount, target: 1 }
  ].map((badge) => ({
    ...badge,
    progressPct: Math.min(100, Math.round((badge.current / badge.target) * 100))
  }));
}

function calculatePointsSummary(data) {
  const habits = flattenHabits(data.habitsState.habits);
  const badges = buildAchievementBadges(data);
  const habitPoints = habits.reduce((sum, habit) => sum + (Number(habit.points) || 0), 0);
  const achievementPoints = badges.filter((badge) => badge.unlocked).reduce((sum, badge) => sum + badge.pts, 0);
  const totalPoints = habitPoints + achievementPoints;

  return {
    habitPoints,
    achievementPoints,
    totalPoints,
    level: Math.floor(totalPoints / 200) + 1
  };
}

function calculateDashboard(data) {
  const habitSummary = calculateHabitSummary(data.habitsState.habits);
  const points = calculatePointsSummary(data);
  const weeklyLogValues = Object.values(data.physio.weeklyLog || {}).map((value) => Number(value) || 0);
  const recoveryMetrics = Array.isArray(data.recovery?.metrics) ? data.recovery.metrics : [];
  const recoveryMilestones = Array.isArray(data.recovery?.milestones) ? data.recovery.milestones : [];
  const physioCompleted = (data.physio.exercises || []).filter((exercise) => exercise.done).length;
  const courses = data.learning.courses || [];
  const assignments = data.learning.assignments || [];
  const activeCourses = courses.filter((course) => course.status !== 'Completed').length;
  const totalCredits = courses.reduce((sum, course) => sum + (Number(course.credits) || 0), 0);
  const pendingAssignments = assignments.filter((assignment) => !assignment.completed).length;
  const gradePoints = { 'A+': 10, A: 9, 'B+': 8, B: 7, 'C+': 6, C: 5, D: 4, F: 0, NA: 0 };
  const gradedCourses = courses.filter((course) =>
    String(course.status || '').toLowerCase() === 'completed' &&
    String(course.grade || 'NA').toUpperCase() !== 'NA'
  );
  const avgGpa = gradedCourses.length
    ? (
        gradedCourses.reduce((sum, course) => sum + (gradePoints[String(course.grade || 'NA').toUpperCase()] ?? 0), 0) /
        gradedCourses.length
      ).toFixed(1)
    : '0.0';
  const therapySessions = data.therapy.sessions || [];

  return {
    user: data.profile,
    recovery: {
      weeklyData: weeklyLogValues,
      overallPct: recoveryMetrics.length
        ? Math.round(recoveryMetrics.reduce((sum, metric) => sum + (Number(metric.value) || 0), 0) / recoveryMetrics.length)
        : 0,
      completedMilestones: recoveryMilestones.filter((item) => String(item.status || '').toLowerCase() === 'completed').length,
      totalMilestones: recoveryMilestones.length
    },
    habits: habitSummary,
    physio: {
      total: (data.physio.exercises || []).length,
      completed: physioCompleted,
      pending: Math.max((data.physio.exercises || []).length - physioCompleted, 0),
      weekTotal: weeklyLogValues.reduce((sum, value) => sum + value, 0)
    },
    learning: {
      activeCourses,
      totalCredits,
      pendingAssignments,
      avgGpa
    },
    points,
    therapy: {
      upcomingSessions: therapySessions.filter((session) => session.status !== 'Completed').length,
      completedTotal: Number(data.therapy.completedTotal) || therapySessions.filter((session) => session.status === 'Completed').length
    },
    feedback: {
      total: (data.feedback.submissions || []).length
    }
  };
}

function calculateAchievements(data) {
  const badges = buildAchievementBadges(data);
  const pointsSummary = calculatePointsSummary(data);
  const unlockedCount = badges.filter((badge) => badge.unlocked).length;
  const lockedCount = badges.length - unlockedCount;

  return {
    points: pointsSummary.totalPoints,
    habitPoints: pointsSummary.habitPoints,
    achievementPoints: pointsSummary.achievementPoints,
    level: pointsSummary.level,
    unlockedCount,
    lockedCount,
    badges
  };
}

module.exports = {
  flattenHabits,
  calculateHabitSummary,
  calculatePointsSummary,
  calculateDashboard,
  calculateAchievements
};
