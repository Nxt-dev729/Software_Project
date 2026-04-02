const { readJson } = require('../utils/dataStore');
const { sendOk } = require('../utils/response');
const { syncHeatmap } = require('../utils/habitsState');

function getBootstrap(req, res) {
  const habitsState = syncHeatmap(readJson('habits'));
  const medical = readJson('medical');
  const learning = readJson('learning');

  sendOk(res, {
    auth: {
      authenticated: Boolean(req.user),
      user: req.user || null
    },
    profile: readJson('profile'),
    notifications: readJson('notifications'),
    habits: habitsState.habits,
    habitHeatmap: habitsState.heatmap,
    physio: readJson('physio'),
    recovery: readJson('recovery'),
    courses: learning.courses,
    assignments: learning.assignments,
    assignmentActivity: learning.assignmentActivity,
    studyLog: learning.studyLog || [],
    medicalRecords: medical.medicalRecords,
    medicalInfo: medical.medicalInfo,
    therapy: readJson('therapy'),
    feedback: readJson('feedback')
  });
}

module.exports = {
  getBootstrap
};
