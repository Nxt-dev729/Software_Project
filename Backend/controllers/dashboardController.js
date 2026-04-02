const { readAppData } = require('../utils/dataStore');
const { sendOk } = require('../utils/response');
const { calculateDashboard } = require('../utils/analytics');

function getDashboard(_req, res) {
  sendOk(res, {
    dashboard: calculateDashboard(readAppData())
  });
}

module.exports = {
  getDashboard
};
