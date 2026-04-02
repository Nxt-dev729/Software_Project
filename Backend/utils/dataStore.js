const fs = require('fs');
const path = require('path');
const config = require('./env');
const { getRequestContext } = require('./requestContext');
const { formatLocalDate, getLocalTimestamp } = require('./dateTime');

const SCOPED_KEYS = new Set([
  'profile',
  'notifications',
  'habits',
  'physio',
  'recovery',
  'learning',
  'medical',
  'therapy',
  'feedback'
]);

function ensureDataDir() {
  if (!fs.existsSync(config.DATA_DIR)) {
    fs.mkdirSync(config.DATA_DIR, { recursive: true });
  }
}

function getGlobalFilePath(name) {
  ensureDataDir();
  return path.join(config.DATA_DIR, `${name}.json`);
}

function ensureProfileDir(profileFolder) {
  ensureDataDir();
  if (!profileFolder) {
    return null;
  }

  const profileDir = path.join(config.DATA_DIR, profileFolder);
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
  }

  return profileDir;
}

function getScopedFilePath(name) {
  const context = getRequestContext();
  const profileFolder = context?.user?.profileFolder;

  if (profileFolder && SCOPED_KEYS.has(name)) {
    const profileDir = ensureProfileDir(profileFolder);
    return path.join(profileDir, `${name}.json`);
  }

  return getGlobalFilePath(name);
}

function readFileJson(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing data file: ${filePath}`);
  }

  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function withScopedMeta(name, data) {
  if (!SCOPED_KEYS.has(name) || !data || typeof data !== 'object' || Array.isArray(data)) {
    return data;
  }

  const now = new Date();
  return {
    ...data,
    _meta: {
      ...(data._meta || {}),
      updatedAtLocal: getLocalTimestamp(now),
      updatedDateLabel: formatLocalDate(now, {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }),
      updatedTimeLabel: formatLocalDate(now, {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      })
    }
  };
}

function writeFileJson(filePath, data) {
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  return data;
}

function readJson(name) {
  return readFileJson(getScopedFilePath(name));
}

function writeJson(name, data) {
  return writeFileJson(getScopedFilePath(name), withScopedMeta(name, data));
}

function readGlobalJson(name) {
  return readFileJson(getGlobalFilePath(name));
}

function writeGlobalJson(name, data) {
  return writeFileJson(getGlobalFilePath(name), data);
}

function readAppData() {
  return {
    profile: readJson('profile'),
    notifications: readJson('notifications'),
    habitsState: readJson('habits'),
    physio: readJson('physio'),
    recovery: readJson('recovery'),
    learning: readJson('learning'),
    medical: readJson('medical'),
    therapy: readJson('therapy'),
    feedback: readJson('feedback')
  };
}

module.exports = {
  readJson,
  writeJson,
  readAppData,
  readGlobalJson,
  writeGlobalJson,
  getGlobalFilePath,
  ensureProfileDir
};
