const passport = require('passport');
const { AppError, sendOk } = require('../utils/response');
const { normalizeEmail, createPasswordHash, verifyPassword } = require('../utils/auth');
const {
  DEFAULT_PROFILE,
  getUserByEmail,
  sanitizeUser,
  createUser,
  updateUser,
  writeUserDataKey
} = require('../utils/userStore');
const config = require('../utils/env');

function wantsHtml(req) {
  const accept = String(req.headers.accept || '').toLowerCase();
  return accept.includes('text/html') && !accept.includes('application/json');
}

function redirectWithError(res, path, message) {
  return res.redirect(`${path}?error=${encodeURIComponent(message)}`);
}

function buildProfile(body = {}, fallback = {}) {
  return {
    fullName: String(body.fullName ?? fallback.fullName ?? '').trim(),
    studentId: String(body.studentId ?? fallback.studentId ?? '').trim(),
    program: String(body.program ?? fallback.program ?? '').trim(),
    institute: String(body.institute ?? fallback.institute ?? '').trim(),
    recoveryWeek: String(body.recoveryWeek ?? fallback.recoveryWeek ?? DEFAULT_PROFILE.recoveryWeek).trim() || DEFAULT_PROFILE.recoveryWeek
  };
}

// Store user info in express-session (no JWT, no custom tokens)
function loginSession(req, user) {
  const safeUser = sanitizeUser(user);
  req.session.user = safeUser;
  return safeUser;
}

function ensureEmailPasswordInput(body = {}) {
  const email = normalizeEmail(body.email || body.username);
  const password = String(body.password || '');

  if (!email) {
    throw new AppError('Email is required.');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('Please provide a valid email address.');
  }

  if (!password) {
    throw new AppError('Password is required.');
  }

  return { email, password };
}

function resolveUserIdentifier(input = {}) {
  const email = normalizeEmail(input.email || input.username || input.identifier);

  if (!email) {
    throw new AppError('Email is required.');
  }

  return email;
}

function clearSensitiveAuthFields(req) {
  if (!req?.body || typeof req.body !== 'object') {
    return;
  }

  delete req.body.password;
  delete req.body.confirmPassword;
}

function checkUser(req, res, next) {
  try {
    const email = resolveUserIdentifier({
      email: req.query.email,
      username: req.query.username,
      identifier: req.query.identifier
    });
    const user = getUserByEmail(email);

    sendOk(res, {
      exists: Boolean(user),
      signupRequired: !user,
      user: user ? sanitizeUser(user) : null
    });
  } catch (error) {
    next(error);
  }
}

function signup(req, res, next) {
  try {
    const { email, password } = ensureEmailPasswordInput(req.body);
    const passwordConfirm = String(req.body.confirmPassword || '');
    const profileInput = buildProfile(req.body);

    if (password.length < 8) {
      throw new AppError('Password must be at least 8 characters long.');
    }

    if (password !== passwordConfirm) {
      throw new AppError('Passwords do not match.');
    }

    const existingUser = getUserByEmail(email);
    let user = null;

    if (existingUser?.passwordHash) {
      throw new AppError('An account with this email already exists.', 409);
    }

    if (existingUser) {
      user = updateUser(existingUser.id, (currentUser) => ({
        passwordHash: createPasswordHash(password),
        profile: {
          ...currentUser.profile,
          ...profileInput,
          fullName: profileInput.fullName || currentUser.profile?.fullName || currentUser.email
        },
        lastLoginAt: new Date().toISOString()
      }));
      writeUserDataKey(existingUser.id, 'profile', {
        ...existingUser.profile,
        ...profileInput,
        fullName: profileInput.fullName || existingUser.profile?.fullName || existingUser.email
      });
    } else {
      user = createUser({
        email,
        passwordHash: createPasswordHash(password),
        profile: {
          ...profileInput,
          fullName: profileInput.fullName || email
        }
      });
    }

    const safeUser = loginSession(req, user);
    clearSensitiveAuthFields(req);

    if (wantsHtml(req)) {
      return res.redirect('/');
    }

    sendOk(res, {
      message: 'Signup successful.',
      user: safeUser
    }, 201);
  } catch (error) {
    clearSensitiveAuthFields(req);
    if (wantsHtml(req)) {
      return redirectWithError(res, '/signup', error.message || 'Signup failed.');
    }
    next(error);
  }
}

function login(req, res, next) {
  try {
    const { email, password } = ensureEmailPasswordInput(req.body);
    const user = getUserByEmail(email);

    if (!user) {
      throw new AppError('Signup required. Please create an account first.', 404);
    }

    if (!user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      throw new AppError('Invalid email or password.', 401);
    }

    const updatedUser = updateUser(user.id, () => ({
      lastLoginAt: new Date().toISOString()
    }));

    const safeUser = loginSession(req, updatedUser || user);
    clearSensitiveAuthFields(req);

    if (wantsHtml(req)) {
      return res.redirect('/');
    }

    sendOk(res, {
      message: 'Login successful.',
      user: safeUser
    });
  } catch (error) {
    clearSensitiveAuthFields(req);
    if (wantsHtml(req)) {
      return redirectWithError(res, '/login', error.message || 'Login failed.');
    }
    next(error);
  }
}

function getSession(req, res) {
  const user = req.session?.user || null;
  sendOk(res, {
    authenticated: Boolean(user),
    user
  });
}

function logout(req, res) {
  req.session.destroy(() => {
    if (wantsHtml(req)) {
      return res.redirect('/login');
    }
    sendOk(res, { message: 'Logged out successfully.' });
  });
}

function googleAuthStart(req, res, next) {
  if (!config.GOOGLE_CLIENT_ID || !config.GOOGLE_CLIENT_SECRET) {
    return next(new AppError('Google login is not configured on the server.', 503));
  }

  return passport.authenticate('google', { scope: ['email', 'profile'] })(req, res, next);
}

function googleAuthCallback(req, res, next) {
  if (!config.GOOGLE_CLIENT_ID || !config.GOOGLE_CLIENT_SECRET) {
    return next(new AppError('Google login is not configured on the server.', 503));
  }

  return passport.authenticate('google', { session: false }, (error, profile) => {
    if (error) {
      return next(error);
    }

    if (!profile?.email) {
      return next(new AppError('Google account email was not provided.', 400));
    }

    const email = normalizeEmail(profile.email);
    const fullName = String(profile.displayName || profile.given_name || email).trim();
    const existingUser = getUserByEmail(email);

    const user = existingUser
      ? updateUser(existingUser.id, (currentUser) => ({
          googleId: currentUser.googleId || profile.id,
          profile: {
            ...currentUser.profile,
            fullName: currentUser.profile?.fullName || fullName
          },
          lastLoginAt: new Date().toISOString()
        }))
      : createUser({
          email,
          googleId: profile.id,
          profile: {
            ...DEFAULT_PROFILE,
            fullName
          }
        });

    if (existingUser) {
      writeUserDataKey(existingUser.id, 'profile', {
        ...existingUser.profile,
        fullName: existingUser.profile?.fullName || fullName
      });
    }

    loginSession(req, user);
    return res.redirect('/');
  })(req, res, next);
}

module.exports = {
  checkUser,
  signup,
  login,
  getSession,
  logout,
  googleAuthStart,
  googleAuthCallback
};
