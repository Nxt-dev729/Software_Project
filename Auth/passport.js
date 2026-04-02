const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth2').Strategy;

const host = process.env.HOST || 'localhost';
const port = Number(process.env.PORT || 5000);
const protocol = process.env.ENABLE_HTTPS === 'false' ? 'http' : 'https';
const baseUrl = process.env.BASE_URL || `${protocol}://${host}:${port}`;
const callbackURL =
    process.env.GOOGLE_CALLBACK_URL ||
    `${baseUrl}`;

passport.serializeUser((user, done) => {
    done(null, user);
});

passport.deserializeUser((user, done) => {
    done(null, user);
});

passport.use(new GoogleStrategy({
    clientID: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    callbackURL,
    passReqToCallback: true
},
(request, accessToken, refreshToken, profile, done) => {
    return done(null, profile);
}
));
