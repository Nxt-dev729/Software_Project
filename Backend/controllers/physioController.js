const { readJson, writeJson } = require('../utils/dataStore');
const { AppError, sendOk } = require('../utils/response');
const { getLocalWeekdayKey } = require('../utils/dateTime');

function getPhysio(_req, res) {
  sendOk(res, {
    physio: readJson('physio')
  });
}

function addExercise(req, res, next) {
  try {
    const name = String(req.body.name || '').trim();
    const time = String(req.body.time || '').trim();
    const details = String(req.body.details || '').trim();

    if (!name) {
      throw new AppError('Exercise name is required.');
    }

    const physio = readJson('physio');
    const exercise = {
      id: `ex-${Date.now()}`,
      name,
      time,
      details,
      done: false
    };

    physio.exercises = [...(physio.exercises || []), exercise];
    writeJson('physio', physio);

    sendOk(res, { exercise, physio }, 201);
  } catch (error) {
    next(error);
  }
}

function toggleExercise(req, res, next) {
  try {
    const physio = readJson('physio');
    const todayKey = getLocalWeekdayKey();
    let updatedExercise = null;

    physio.exercises = (physio.exercises || []).map((exercise) => {
      if (exercise.id !== req.params.id) {
        return exercise;
      }

      const done = req.body.done !== undefined ? Boolean(req.body.done) : !exercise.done;
      updatedExercise = { ...exercise, done };
      return updatedExercise;
    });

    if (!updatedExercise) {
      throw new AppError('Exercise not found.', 404);
    }

    const completedToday = (physio.exercises || []).filter((exercise) => exercise.done).length;
    physio.weeklyLog = {
      ...(physio.weeklyLog || {}),
      [todayKey]: completedToday
    };

    writeJson('physio', physio);
    sendOk(res, { exercise: updatedExercise, physio });
  } catch (error) {
    next(error);
  }
}

function deleteExercise(req, res, next) {
  try {
    const physio = readJson('physio');
    const todayKey = getLocalWeekdayKey();
    const existingExercise = (physio.exercises || []).find((exercise) => String(exercise.id) === String(req.params.id));

    if (!existingExercise) {
      throw new AppError('Exercise not found.', 404);
    }

    physio.exercises = (physio.exercises || []).filter((exercise) => String(exercise.id) !== String(req.params.id));

    const completedToday = (physio.exercises || []).filter((exercise) => exercise.done).length;
    physio.weeklyLog = {
      ...(physio.weeklyLog || {}),
      [todayKey]: completedToday
    };

    writeJson('physio', physio);
    sendOk(res, { exercise: existingExercise, physio });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getPhysio,
  addExercise,
  toggleExercise,
  deleteExercise
};
