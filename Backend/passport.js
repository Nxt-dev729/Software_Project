const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth2');
const config = require('./utils/env');

passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

if (config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET) {
  passport.use('google', new GoogleStrategy({
    clientID: config.GOOGLE_CLIENT_ID,
    clientSecret: config.GOOGLE_CLIENT_SECRET,
    callbackURL: config.GOOGLE_CALLBACK_URL || '/auth/google/callback',
    passReqToCallback: true
  }, (_request, _accessToken, _refreshToken, profile, done) => {
    done(null, profile);
  }));
}

module.exports = passport;

