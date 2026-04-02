const { readJson, writeJson } = require('../utils/dataStore');
const { AppError, sendOk } = require('../utils/response');
const { updateUser, sanitizeUser } = require('../utils/userStore');

function getSettings(_req, res) {
  sendOk(res, {
    profile: readJson('profile'),
    notifications: readJson('notifications')
  });
}

function updateProfile(req, res, next) {
  try {
    const current = readJson('profile');
    const nextProfileBase = {
      fullName: String(req.body.fullName || current.fullName).trim(),
      studentId: String(req.body.studentId || current.studentId).trim(),
      program: String(req.body.program || current.program).trim(),
      institute: String(req.body.institute || current.institute).trim(),
      recoveryWeek: String(req.body.recoveryWeek || current.recoveryWeek).trim()
    };

    if (!nextProfileBase.fullName || !nextProfileBase.studentId || !nextProfileBase.program || !nextProfileBase.institute) {
      throw new AppError('Full name, student ID, program, and institute are required.');
    }

    const nextProfile = writeJson('profile', nextProfileBase);
    const updatedUser = req.user?.id
      ? updateUser(req.user.id, (currentUser) => ({
          profile: {
            ...currentUser.profile,
            ...nextProfileBase
          }
        }))
      : null;

    if (updatedUser && req.session) {
      req.session.user = sanitizeUser(updatedUser);
      req.user = req.session.user;
    }

    sendOk(res, {
      profile: nextProfile,
      auth: {
        authenticated: Boolean(req.session?.user),
        user: req.session?.user || null
      }
    });
  } catch (error) {
    next(error);
  }
}

function updateNotifications(req, res) {
  const current = readJson('notifications');
  const nextNotifications = writeJson('notifications', {
    physioReminders: req.body.physioReminders !== undefined ? Boolean(req.body.physioReminders) : current.physioReminders,
    habitReminders: req.body.habitReminders !== undefined ? Boolean(req.body.habitReminders) : current.habitReminders,
    streakAlerts: req.body.streakAlerts !== undefined ? Boolean(req.body.streakAlerts) : current.streakAlerts
  });

  sendOk(res, { notifications: nextNotifications });
}

module.exports = {
  getSettings,
  updateProfile,
  updateNotifications
};
