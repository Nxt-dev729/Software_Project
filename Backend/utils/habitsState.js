const CATEGORY_ORDER = ['medical', 'physical', 'mental', 'academic', 'other'];
const {
  formatLocalDate,
  getLocalDateKey,
  getLocalMonthLabel,
  getLocalTimestamp
} = require('./dateTime');

function flattenHabits(habits) {
  return CATEGORY_ORDER.flatMap((category) => habits[category] || []);
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function formatDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function startOfWeek(date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  const dayOffset = (value.getDay() + 6) % 7;
  value.setDate(value.getDate() - dayOffset);
  return value;
}

function addDays(date, days) {
  const value = new Date(date);
  value.setDate(value.getDate() + days);
  return value;
}

function parseDateKey(dateKey) {
  const [year, month, day] = String(dateKey).split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function startOfWeekFromKey(dateKey) {
  const value = parseDateKey(dateKey);
  value.setHours(0, 0, 0, 0);
  const dayOffset = (value.getDay() + 6) % 7;
  value.setDate(value.getDate() - dayOffset);
  return value;
}

function getWeekRanges(count) {
  const total = Math.max(Number(count) || 4, 1);
  const todayKey = getLocalDateKey();
  const currentWeekStart = startOfWeekFromKey(todayKey);
  const ranges = [];

  for (let index = 0; index < total; index += 1) {
    const start = addDays(currentWeekStart, -index * 7);
    const keys = Array.from({ length: 7 }, (_unused, dayIndex) => formatDateKey(addDays(start, dayIndex)));
    ranges.push({ keys });
  }

  return ranges;
}

function normalizeLegacyLevel(value) {
  const parsed = Math.max(0, Math.min(7, Number(value) || 0));
  if (parsed === 1) {
    return 7;
  }
  return parsed;
}

function mergeLegacyHistory(completionDates, legacyValues, weekRanges) {
  const nextDates = new Set(completionDates);

  legacyValues.forEach((value, index) => {
    const range = weekRanges[index];
    if (!range) {
      return;
    }

    const desiredCount = normalizeLegacyLevel(value);
    const existingKeys = range.keys.filter((key) => nextDates.has(key));

    if (existingKeys.length >= desiredCount) {
      return;
    }

    const missing = desiredCount - existingKeys.length;
    range.keys.slice(Math.max(0, 7 - missing)).forEach((key) => nextDates.add(key));
  });

  return Array.from(nextDates).sort();
}

function syncHeatmap(habitsState) {
  const weeks = Array.isArray(habitsState?.heatmap?.weeks) && habitsState.heatmap.weeks.length
    ? habitsState.heatmap.weeks
    : ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'];
  const weekRanges = getWeekRanges(weeks.length);
  const oldColumns = Array.isArray(habitsState?.heatmap?.columns) ? habitsState.heatmap.columns : [];
  const oldData = Array.isArray(habitsState?.heatmap?.data) ? habitsState.heatmap.data : [];
  const now = new Date();
  const todayKey = getLocalDateKey(now);

  for (const category of Object.keys(habitsState.habits || {})) {
    habitsState.habits[category] = (habitsState.habits[category] || []).map((habit) => {
      const columnIndex = oldColumns.indexOf(habit.title);
      const legacyValues = habit.historyMigrated
        ? []
        : weekRanges.map((_range, rowIndex) => {
            const row = Array.isArray(oldData[rowIndex]) ? oldData[rowIndex] : [];
            return columnIndex >= 0 ? row[columnIndex] : 0;
          });

      const completionDates = mergeLegacyHistory(
        Array.isArray(habit.completionDates) ? habit.completionDates.filter(Boolean) : [],
        legacyValues,
        weekRanges
      );

      return {
        ...habit,
        completionDates,
        completed: completionDates.includes(todayKey),
        historyMigrated: true
      };
    });
  }

  const flatHabits = flattenHabits(habitsState.habits);
  const columns = flatHabits.map((habit) => habit.title);
  const data = weekRanges.map((range) =>
    flatHabits.map((habit) => {
      const completionDates = Array.isArray(habit.completionDates) ? habit.completionDates : [];
      return range.keys.reduce((sum, key) => sum + (completionDates.includes(key) ? 1 : 0), 0);
    })
  );

  habitsState.heatmap = {
    weeks,
    columns,
    data,
    meta: {
      todayKey,
      generatedAt: getLocalTimestamp(now),
      syncedDateLabel: formatLocalDate(now, {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }),
      syncedTimeLabel: formatLocalDate(now, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      }),
      monthLabel: getLocalMonthLabel(now),
      rangeStart: weekRanges.at(-1)?.keys?.[0] || todayKey,
      rangeEnd: weekRanges[0]?.keys?.at(-1) || todayKey
    }
  };

  return habitsState;
}

module.exports = {
  CATEGORY_ORDER,
  flattenHabits,
  formatDateKey,
  syncHeatmap
};
