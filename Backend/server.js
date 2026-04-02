const app = require('./app');
const config = require('./utils/env');

const server = app.listen(config.PORT, () => {
  console.log(`IRHLMS server running on http://localhost:${config.PORT}`);
});

module.exports = server;
