const { readAppData } = require('../utils/dataStore');
const { sendOk } = require('../utils/response');
const { calculateAchievements } = require('../utils/analytics');

function getAchievements(_req, res) {
  sendOk(res, {
    achievements: calculateAchievements(readAppData())
  });
}

module.exports = {
  getAchievements
};
