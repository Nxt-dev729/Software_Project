const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.get('/check-user', authController.checkUser);
router.get('/session', authController.getSession);
router.post('/logout', authController.logout);
router.get('/google', authController.googleAuthStart);
router.get('/google/callback', authController.googleAuthCallback);

module.exports = router;
