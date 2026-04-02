const express = require('express');
const path = require('path');
const session = require('express-session');
const passport = require('./passport');
const config = require('./utils/env');
const routes = require('./routes');
const corsMiddleware = require('./middleware/cors');
const { attachUser } = require('./middleware/auth');
const { runWithRequestContext } = require('./utils/requestContext');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
const frontendDir = path.resolve(__dirname, '..', 'frontent');
const authDir = path.resolve(__dirname, '..', 'auth');

// ── Core middleware ──────────────────────────────────────────────────────────
app.use(corsMiddleware);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Session + Passport ───────────────────────────────────────────────────────
app.use(session({
  secret: config.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: config.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: config.SESSION_TTL_MS
  }
}));

app.use(passport.initialize());
app.use(passport.session());

// ── Attach user from custom token-based sessions ─────────────────────────────
app.use(attachUser);
app.use((req, _res, next) => runWithRequestContext({ user: req.user || null }, next));

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ success: true, status: 'ok' });
});

// ── Auth static assets (served from auth folder WITHOUT changing it) ─────────
// The auth HTML references style.css, script.js, and svg/ relative to page root
// These MUST be served before express.static(frontendDir) to take priority
app.get('/style.css', (_req, res) => {
  res.sendFile(path.join(authDir, 'style.css'));
});

app.get('/script.js', (_req, res) => {
  res.sendFile(path.join(authDir, 'script.js'));
});

app.use('/svg', express.static(path.join(authDir, 'svg')));

// ── Auth pages (login / signup) ──────────────────────────────────────────────
app.get('/login', (_req, res) => {
  res.sendFile(path.join(authDir, 'login.html'));
});

app.get('/login.html', (_req, res) => {
  res.redirect('/login');
});

app.get('/signup', (_req, res) => {
  res.sendFile(path.join(authDir, 'signup.html'));
});

app.get('/signup.html', (_req, res) => {
  res.redirect('/signup');
});

// ── Top-level auth routes (so auth folder HTML forms work without changes) ───
// Auth folder forms POST to /login, /signup and link to /auth/google
const authController = require('./controllers/authController');
app.post('/login', authController.login);
app.post('/signup', authController.signup);
app.get('/auth/google', (req, res, next) => {
  authController.googleAuthStart(req, res, next);
});
app.get('/auth/google/callback', (req, res, next) => {
  authController.googleAuthCallback(req, res, next);
});

// Success / failure routes for Google OAuth (auth folder redirects here)
app.get('/success', (req, res) => {
  if (req.user) {
    return res.redirect('/');
  }
  res.redirect('/login');
});

app.get('/failure', (_req, res) => {
  res.redirect('/login?error=Authentication+failed');
});

// Logout
app.get('/logout', (req, res) => {
  authController.logout(req, res);
});

// ── API routes ───────────────────────────────────────────────────────────────
app.use('/api', routes);

// ── Auth guard for frontend pages ────────────────────────────────────────────
// Redirect unauthenticated browser requests to /login
// Allow static assets (css, js, images, fonts, svg) through for the login page
const publicPaths = /^\/(api|health|login|signup|auth|logout|success|failure|svg|style\.css|script\.js)/;
const staticAssetExts = /\.(css|js|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot|webp|map)$/i;

app.use((req, res, next) => {
  // Skip non-GET requests (API calls)
  if (req.method !== 'GET') return next();
  // Skip public paths
  if (publicPaths.test(req.path)) return next();
  // Skip static asset requests (needed for frontend CSS/JS/images)
  if (staticAssetExts.test(req.path)) return next();
  // Allow authenticated users
  if (req.user) return next();
  // Redirect unauthenticated users to login
  return res.redirect('/login');
});

// ── Frontend static files ────────────────────────────────────────────────────
app.use(express.static(frontendDir));

// ── SPA catch-all (for authenticated users) ──────────────────────────────────
app.get(/^\/(?!api|health|login|signup|auth|logout|success|failure|svg|style\.css|script\.js).*/, (req, res) => {
  if (!req.user) {
    return res.redirect('/login');
  }
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
