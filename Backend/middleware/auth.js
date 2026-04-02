const { AppError } = require('../utils/response');
const { getUserById, sanitizeUser } = require('../utils/userStore');

// Attach user from express-session (no JWT, no custom tokens)
function attachUser(req, _res, next) {
  if (req.session && req.session.user?.id) {
    const freshUser = getUserById(req.session.user.id);
    if (freshUser) {
      req.user = sanitizeUser(freshUser);
      req.session.user = req.user;
    } else {
      delete req.session.user;
      req.user = null;
    }
  }
  next();
}

function requireAuth(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  return next();
}

module.exports = {
  attachUser,
  requireAuth
};
