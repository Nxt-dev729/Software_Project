const express = require('express');
const { getAchievements } = require('../controllers/achievementsController');

const router = express.Router();

router.get('/', getAchievements);

module.exports = router;
