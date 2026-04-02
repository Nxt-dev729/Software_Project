const express = require('express');
const { requireAuth } = require('../middleware/auth');
const authRoutes = require('./auth');
const bootstrapRoutes = require('./bootstrap');
const dashboardRoutes = require('./dashboard');
const achievementRoutes = require('./achievements');
const settingsRoutes = require('./settings');
const habitsRoutes = require('./habits');
const physioRoutes = require('./physio');
const learningRoutes = require('./learning');
const medicalRoutes = require('./medical');
const therapyRoutes = require('./therapy');
const feedbackRoutes = require('./feedback');
const recoveryRoutes = require('./recovery');

const router = express.Router();

router.use('/auth', authRoutes);
router.use(requireAuth);
router.use('/bootstrap', bootstrapRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/achievements', achievementRoutes);
router.use('/settings', settingsRoutes);
router.use('/habits', habitsRoutes);
router.use('/physio', physioRoutes);
router.use('/learning', learningRoutes);
router.use('/medical', medicalRoutes);
router.use('/therapy', therapyRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/recovery', recoveryRoutes);

module.exports = router;
