const express = require('express');
const router = express.Router();
const passport = require('passport');

const userController = require('../controllers/userController');

router.get('/', userController.loadLogin);
router.get('/login', userController.loadLogin);
router.get('/login.html', userController.loadLogin);
router.post('/login', userController.loginUser);
router.get('/signup', userController.loadSignup);
router.get('/signup.html', userController.loadSignup);
router.post('/signup', userController.signupUser);

// Auth 
router.get('/auth/google', passport.authenticate('google', { scope:
    ['email', 'profile']
}));

// Auth Callback
router.get('/auth/google/callback',
    passport.authenticate('google', {
        successRedirect: '/success',
        failureRedirect: '/failure'
}));

// Success
router.get('/success', userController.successGoogleLogin);

// failure
router.get('/failure', userController.failureGoogleLogin);
router.get('/logout', userController.logoutUser);

module.exports = router;
