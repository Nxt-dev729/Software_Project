const { readJson, writeJson, readAppData } = require('./dataStore');
const { readUserDataKey, writeUserDataKey, readCurrentAppData } = require('./userStore');

function hasAuthenticatedUser(req) {
  return Boolean(req?.user?.id);
}

function readScopedJson(req, key) {
  if (hasAuthenticatedUser(req)) {
    return readUserDataKey(req.user.id, key);
  }

  return readJson(key);
}

function writeScopedJson(req, key, value) {
  if (hasAuthenticatedUser(req)) {
    return writeUserDataKey(req.user.id, key, value);
  }

  return writeJson(key, value);
}

function readScopedAppData(req) {
  if (hasAuthenticatedUser(req)) {
    return readCurrentAppData(req.user.id);
  }

  return readAppData();
}

module.exports = {
  hasAuthenticatedUser,
  readScopedJson,
  writeScopedJson,
  readScopedAppData
};
