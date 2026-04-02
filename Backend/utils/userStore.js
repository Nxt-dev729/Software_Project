const fs = require('fs');
const path = require('path');
const config = require('./env');
const { normalizeEmail } = require('./auth');
const { readGlobalJson, writeGlobalJson, ensureProfileDir, getGlobalFilePath } = require('./dataStore');

const DEFAULT_PROFILE = {
  fullName: '',
  studentId: '',
  program: '',
  institute: '',
  recoveryWeek: 'Week 1'
};

const DEFAULT_NOTIFICATIONS = {
  physioReminders: true,
  habitReminders: true,
  streakAlerts: true
};

const USER_DATA_TEMPLATE_KEYS = ['habits', 'physio', 'recovery', 'learning', 'medical', 'therapy', 'feedback'];
const USER_DATA_FALLBACKS = {
  habits: {
    habits: {
      medical: [],
      physical: [],
      mental: [],
      academic: [],
      other: []
    },
    heatmap: {
      weeks: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
      columns: [],
      data: [[], [], [], []]
    }
  },
  physio: {
    exercises: [],
    weeklyLog: { mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0, sun: 0 },
    weekHistory: [],
    activeWeek: ''
  },
  recovery: {
    milestones: [],
    metrics: []
  },
  learning: {
    courses: [],
    assignments: [],
    assignmentActivity: [],
    studyLog: []
  },
  medical: {
    medicalRecords: [],
    medicalInfo: {
      records: [],
      updatedAt: ''
    }
  },
  therapy: {
    completedTotal: 0,
    sessions: [],
    doctors: []
  },
  feedback: {
    rating: 0,
    category: 'general',
    type: 'positive',
    anonymous: false,
    submissions: []
  }
};

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function nowIso() {
  return new Date().toISOString();
}

function listProfileFolders() {
  if (!fs.existsSync(config.DATA_DIR)) {
    fs.mkdirSync(config.DATA_DIR, { recursive: true });
  }

  return fs.readdirSync(config.DATA_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^profile\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => Number(left.replace('profile', '')) - Number(right.replace('profile', '')));
}

function getProfileFilePath(profileFolder, name) {
  return path.join(ensureProfileDir(profileFolder), `${name}.json`);
}

function readProfileJson(profileFolder, name) {
  const filePath = getProfileFilePath(profileFolder, name);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing profile data file: ${filePath}`);
  }

  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeProfileJson(profileFolder, name, data) {
  const filePath = getProfileFilePath(profileFolder, name);
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  return data;
}

function readLegacyUsers() {
  try {
    const users = readGlobalJson('users');
    return Array.isArray(users) ? users : [];
  } catch (_error) {
    return [];
  }
}

function writeLegacyUsers(users) {
  return writeGlobalJson('users', Array.isArray(users) ? users : []);
}

function readLegacyUserDataStore() {
  try {
    const store = readGlobalJson('user-data');
    return store && typeof store === 'object' ? store : {};
  } catch (_error) {
    return {};
  }
}

function writeLegacyUserDataStore(store) {
  return writeGlobalJson('user-data', store && typeof store === 'object' ? store : {});
}

function readLegacyRootSeed(name, fallback) {
  try {
    const filePath = getGlobalFilePath(name);
    if (!fs.existsSync(filePath)) {
      return deepClone(fallback);
    }

    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_error) {
    return deepClone(fallback);
  }
}

function getSeedData(name) {
  return readLegacyRootSeed(name, USER_DATA_FALLBACKS[name] || {});
}

function allocateNextProfileFolder() {
  let index = 1;

  while (true) {
    const profileFolder = `profile${index}`;
    const profileDir = path.join(config.DATA_DIR, profileFolder);

    try {
      fs.mkdirSync(profileDir);
      return profileFolder;
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
      index += 1;
    }
  }
}

function ensureProfileDataFiles(profileFolder, profile = {}, notifications = {}, seedData = {}) {
  writeProfileJson(profileFolder, 'profile', {
    ...DEFAULT_PROFILE,
    ...deepClone(profile)
  });

  writeProfileJson(profileFolder, 'notifications', {
    ...DEFAULT_NOTIFICATIONS,
    ...deepClone(notifications)
  });

  USER_DATA_TEMPLATE_KEYS.forEach((key) => {
    const filePath = getProfileFilePath(profileFolder, key);
    if (fs.existsSync(filePath)) {
      return;
    }

    const initialValue = seedData[key] !== undefined ? seedData[key] : getSeedData(key);
    writeProfileJson(profileFolder, key, deepClone(initialValue));
  });
}

function readFolderUserRecord(profileFolder) {
  const record = readProfileJson(profileFolder, 'user');
  const profile = readProfileJson(profileFolder, 'profile');

  ensureProfileDataFiles(profileFolder, profile);

  return {
    ...record,
    profileFolder,
    profile: {
      ...DEFAULT_PROFILE,
      ...(profile || {})
    }
  };
}

function scanUsers() {
  return listProfileFolders().map((profileFolder) => {
    try {
      return readFolderUserRecord(profileFolder);
    } catch (_error) {
      return null;
    }
  }).filter(Boolean);
}

function findFolderUser(predicate) {
  return scanUsers().find(predicate) || null;
}

function buildBaseUserRecord(user = {}, profileFolder) {
  return {
    id: String(user.id || `user-${Date.now()}`),
    email: normalizeEmail(user.email),
    passwordHash: String(user.passwordHash || ''),
    googleId: String(user.googleId || ''),
    authProviders: Array.from(new Set([
      ...(Array.isArray(user.authProviders) ? user.authProviders : []),
      user.passwordHash ? 'password' : null,
      user.googleId ? 'google' : null
    ].filter(Boolean))),
    createdAt: String(user.createdAt || nowIso()),
    updatedAt: String(user.updatedAt || nowIso()),
    lastLoginAt: String(user.lastLoginAt || user.updatedAt || user.createdAt || nowIso()),
    profileFolder
  };
}

function persistFolderUser(baseRecord, profile) {
  writeProfileJson(baseRecord.profileFolder, 'user', {
    id: baseRecord.id,
    email: baseRecord.email,
    passwordHash: baseRecord.passwordHash,
    googleId: baseRecord.googleId,
    authProviders: baseRecord.authProviders,
    createdAt: baseRecord.createdAt,
    updatedAt: baseRecord.updatedAt,
    lastLoginAt: baseRecord.lastLoginAt,
    profileFolder: baseRecord.profileFolder
  });

  writeProfileJson(baseRecord.profileFolder, 'profile', {
    ...DEFAULT_PROFILE,
    ...deepClone(profile)
  });
}

function cleanupLegacyUserData(legacyUserId) {
  if (!legacyUserId) {
    return;
  }

  const nextUsers = readLegacyUsers().filter((user) => String(user.id) !== String(legacyUserId));
  writeLegacyUsers(nextUsers);

  const store = readLegacyUserDataStore();
  if (store[legacyUserId] !== undefined) {
    delete store[legacyUserId];
    writeLegacyUserDataStore(store);
  }
}

function migrateLegacyUser(legacyUser) {
  if (!legacyUser?.email) {
    return null;
  }

  const normalizedEmail = normalizeEmail(legacyUser.email);
  const existingFolderUser = findFolderUser((candidate) => candidate.email === normalizedEmail);
  if (existingFolderUser) {
    cleanupLegacyUserData(legacyUser.id);
    return existingFolderUser;
  }

  const legacyStore = readLegacyUserDataStore();
  const legacyUserData = legacyStore[legacyUser.id] || {};
  const profileFolder = String(legacyUser.profileFolder || '').trim() || allocateNextProfileFolder();
  const timestamp = nowIso();
  const baseRecord = buildBaseUserRecord({
    ...legacyUser,
    updatedAt: legacyUser.updatedAt || timestamp,
    lastLoginAt: legacyUser.lastLoginAt || legacyUser.updatedAt || legacyUser.createdAt || timestamp
  }, profileFolder);
  const profile = {
    ...DEFAULT_PROFILE,
    ...(legacyUser.profile || {}),
    ...(legacyUserData.profile || {})
  };
  const notifications = {
    ...DEFAULT_NOTIFICATIONS,
    ...(legacyUserData.notifications || {})
  };
  const seedData = {};

  USER_DATA_TEMPLATE_KEYS.forEach((key) => {
    seedData[key] = legacyUserData[key] !== undefined ? legacyUserData[key] : getSeedData(key);
  });

  ensureProfileDataFiles(profileFolder, profile, notifications, seedData);
  persistFolderUser(baseRecord, profile);
  writeProfileJson(profileFolder, 'notifications', notifications);
  cleanupLegacyUserData(legacyUser.id);

  return readFolderUserRecord(profileFolder);
}

function getLegacyUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);
  return readLegacyUsers().find((user) => normalizeEmail(user.email) === normalizedEmail) || null;
}

function getLegacyUserById(userId) {
  return readLegacyUsers().find((user) => String(user.id) === String(userId)) || null;
}

function getUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    return null;
  }

  const user = findFolderUser((candidate) => candidate.email === normalizedEmail);
  if (user) {
    return user;
  }

  const legacyUser = getLegacyUserByEmail(normalizedEmail);
  return legacyUser ? migrateLegacyUser(legacyUser) : null;
}

function getUserById(userId) {
  if (!userId) {
    return null;
  }

  const user = findFolderUser((candidate) => String(candidate.id) === String(userId));
  if (user) {
    return user;
  }

  const legacyUser = getLegacyUserById(userId);
  return legacyUser ? migrateLegacyUser(legacyUser) : null;
}

function sanitizeUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    authProviders: Array.isArray(user.authProviders) ? user.authProviders : [],
    googleId: user.googleId || '',
    createdAt: user.createdAt || '',
    updatedAt: user.updatedAt || '',
    lastLoginAt: user.lastLoginAt || '',
    profileFolder: user.profileFolder || '',
    profile: {
      ...DEFAULT_PROFILE,
      ...(user.profile || {})
    }
  };
}

function createUser({
  email,
  passwordHash = '',
  googleId = '',
  profile = {},
  notifications = {}
}) {
  const profileFolder = allocateNextProfileFolder();
  const timestamp = nowIso();
  const baseRecord = buildBaseUserRecord({
    email,
    passwordHash,
    googleId,
    createdAt: timestamp,
    updatedAt: timestamp,
    lastLoginAt: timestamp
  }, profileFolder);
  const nextProfile = {
    ...DEFAULT_PROFILE,
    ...deepClone(profile)
  };
  const nextNotifications = {
    ...DEFAULT_NOTIFICATIONS,
    ...deepClone(notifications)
  };

  ensureProfileDataFiles(profileFolder, nextProfile, nextNotifications, USER_DATA_FALLBACKS);
  persistFolderUser(baseRecord, nextProfile);
  writeProfileJson(profileFolder, 'notifications', nextNotifications);

  return readFolderUserRecord(profileFolder);
}

function updateUser(userId, updater) {
  const currentUser = getUserById(userId);
  if (!currentUser) {
    return null;
  }

  const nextCandidate = {
    ...currentUser,
    ...updater(deepClone(currentUser)),
    updatedAt: nowIso()
  };
  const nextProfile = {
    ...DEFAULT_PROFILE,
    ...(nextCandidate.profile || currentUser.profile || {})
  };
  const nextRecord = buildBaseUserRecord({
    ...currentUser,
    ...nextCandidate,
    email: nextCandidate.email || currentUser.email,
    createdAt: currentUser.createdAt,
    profile: undefined
  }, currentUser.profileFolder);

  persistFolderUser(nextRecord, nextProfile);
  ensureProfileDataFiles(currentUser.profileFolder, nextProfile);
  return readFolderUserRecord(currentUser.profileFolder);
}

function ensureUserData(userId, profile = {}, notifications = {}) {
  const user = getUserById(userId);
  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  ensureProfileDataFiles(user.profileFolder, {
    ...user.profile,
    ...profile
  }, notifications);

  return {
    profile: readProfileJson(user.profileFolder, 'profile'),
    notifications: readProfileJson(user.profileFolder, 'notifications'),
    ...Object.fromEntries(USER_DATA_TEMPLATE_KEYS.map((key) => [key, readProfileJson(user.profileFolder, key)]))
  };
}

function getUserData(userId) {
  return ensureUserData(userId);
}

function readUserDataKey(userId, key) {
  const user = getUserById(userId);
  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  ensureUserData(userId);
  return deepClone(readProfileJson(user.profileFolder, key));
}

function writeUserDataKey(userId, key, value) {
  const user = getUserById(userId);
  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  ensureUserData(userId);
  return deepClone(writeProfileJson(user.profileFolder, key, value));
}

function readCurrentAppData(userId) {
  const userData = ensureUserData(userId);
  return {
    profile: deepClone(userData.profile),
    notifications: deepClone(userData.notifications),
    habitsState: deepClone(userData.habits),
    physio: deepClone(userData.physio),
    recovery: deepClone(userData.recovery),
    learning: deepClone(userData.learning),
    medical: deepClone(userData.medical),
    therapy: deepClone(userData.therapy),
    feedback: deepClone(userData.feedback)
  };
}

module.exports = {
  DEFAULT_PROFILE,
  DEFAULT_NOTIFICATIONS,
  getUserByEmail,
  getUserById,
  sanitizeUser,
  createUser,
  updateUser,
  getUserData,
  readUserDataKey,
  writeUserDataKey,
  readCurrentAppData
};
