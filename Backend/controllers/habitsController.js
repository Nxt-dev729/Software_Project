const { readJson, writeJson } = require('../utils/dataStore');
const { AppError, sendOk } = require('../utils/response');
const { CATEGORY_ORDER, syncHeatmap } = require('../utils/habitsState');
const { getLocalDateKey } = require('../utils/dateTime');

function getHabits(_req, res) {
  const habitsState = syncHeatmap(readJson('habits'));
  sendOk(res, {
    habits: habitsState.habits,
    habitHeatmap: habitsState.heatmap
  });
}

function createHabit(req, res, next) {
  try {
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const category = CATEGORY_ORDER.includes(req.body.category) ? req.body.category : 'other';

    if (!title) {
      throw new AppError('Habit title is required.');
    }

    const habitsState = syncHeatmap(readJson('habits'));
    const habit = {
      id: `habit-${Date.now()}`,
      title,
      description,
      completed: false,
      streak: 0,
      points: 0,
      category,
      completionDates: [],
      historyMigrated: true
    };

    habitsState.habits[category] = Array.isArray(habitsState.habits[category]) ? habitsState.habits[category] : [];
    habitsState.habits[category].push(habit);

    writeJson('habits', syncHeatmap(habitsState));
    sendOk(res, { habit, habits: habitsState.habits, habitHeatmap: habitsState.heatmap }, 201);
  } catch (error) {
    next(error);
  }
}

function toggleHabit(req, res, next) {
  try {
    const habitsState = syncHeatmap(readJson('habits'));
    let updatedHabit = null;
    const todayKey = getLocalDateKey();

    for (const category of Object.keys(habitsState.habits)) {
      habitsState.habits[category] = (habitsState.habits[category] || []).map((habit) => {
        if (habit.id !== req.params.id) {
          return habit;
        }

        const completionDates = new Set(Array.isArray(habit.completionDates) ? habit.completionDates : []);
        const completed = !completionDates.has(todayKey);

        if (completed) {
          completionDates.add(todayKey);
        } else {
          completionDates.delete(todayKey);
        }

        updatedHabit = {
          ...habit,
          completed,
          completionDates: Array.from(completionDates).sort(),
          streak: completed ? (Number(habit.streak) || 0) + 1 : Math.max((Number(habit.streak) || 1) - 1, 0),
          points: completed ? (Number(habit.points) || 0) + 1 : Math.max((Number(habit.points) || 1) - 1, 0)
        };
        return updatedHabit;
      });
    }

    if (!updatedHabit) {
      throw new AppError('Habit not found.', 404);
    }

    writeJson('habits', syncHeatmap(habitsState));
    sendOk(res, { habit: updatedHabit, habits: habitsState.habits, habitHeatmap: habitsState.heatmap });
  } catch (error) {
    next(error);
  }
}

function deleteHabit(req, res, next) {
  try {
    const habitsState = syncHeatmap(readJson('habits'));
    let deletedHabit = null;

    for (const category of Object.keys(habitsState.habits || {})) {
      const current = Array.isArray(habitsState.habits[category]) ? habitsState.habits[category] : [];
      const nextItems = current.filter((habit) => {
        const keep = String(habit.id) !== String(req.params.id);
        if (!keep) {
          deletedHabit = habit;
        }
        return keep;
      });
      habitsState.habits[category] = nextItems;
    }

    if (!deletedHabit) {
      throw new AppError('Habit not found.', 404);
    }

    writeJson('habits', syncHeatmap(habitsState));
    sendOk(res, { habit: deletedHabit, habits: habitsState.habits, habitHeatmap: habitsState.heatmap });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getHabits,
  createHabit,
  toggleHabit,
  deleteHabit
};
