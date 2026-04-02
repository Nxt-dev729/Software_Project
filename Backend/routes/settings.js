const express = require('express');
const { getSettings, updateProfile, updateNotifications } = require('../controllers/settingsController');

const router = express.Router();

router.get('/', getSettings);
router.patch('/profile', updateProfile);
router.patch('/notifications', updateNotifications);

module.exports = router;
