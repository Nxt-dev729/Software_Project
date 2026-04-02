const { readJson, writeJson } = require('../utils/dataStore');
const { AppError, sendOk } = require('../utils/response');
const { getLocalTimestamp } = require('../utils/dateTime');

function getBodyField(body, key, fallback = '') {
  if (Object.prototype.hasOwnProperty.call(body || {}, key)) {
    return String(body[key] || '').trim();
  }

  return String(fallback || '').trim();
}

function isGoogleDriveLink(value) {
  try {
    const url = new URL(String(value || '').trim());
    return ['drive.google.com', 'docs.google.com'].includes(url.hostname);
  } catch (_error) {
    return false;
  }
}

function buildMedicalInfoPayload(body, existingRecord = {}) {
  const diagnosis = getBodyField(body, 'diagnosis', existingRecord.diagnosis);
  const medications = getBodyField(body, 'medications', existingRecord.medications);
  const allergies = getBodyField(body, 'allergies', existingRecord.allergies);
  const googleDriveLink = getBodyField(body, 'googleDriveLink', existingRecord.googleDriveLink);

  if (!diagnosis || !medications || !allergies || !googleDriveLink) {
    throw new AppError('Diagnosis, medications, allergies, and Google Drive link are required.');
  }

  if (!isGoogleDriveLink(googleDriveLink)) {
    throw new AppError('Please provide a valid Google Drive link.');
  }

  return {
    diagnosis,
    medications,
    allergies,
    googleDriveLink
  };
}

function getMedical(_req, res) {
  const medical = readJson('medical');
  sendOk(res, medical);
}

function isMedicalRecordLink(value) {
  try {
    const url = new URL(String(value || '').trim());
    return ['drive.google.com', 'docs.google.com'].includes(url.hostname);
  } catch (_error) {
    return false;
  }
}

function buildMedicalRecordPayload(body, existingRecord = {}) {
  const name = getBodyField(body, 'name', existingRecord.name);
  const type = getBodyField(body, 'type', existingRecord.type || 'file').toLowerCase();
  const date = getBodyField(body, 'date', existingRecord.date);
  const googleDriveLink = getBodyField(body, 'googleDriveLink', existingRecord.googleDriveLink);

  if (!name) {
    throw new AppError('Record name is required.');
  }

  if (!googleDriveLink) {
    throw new AppError('Google Drive link is required.');
  }

  if (!isMedicalRecordLink(googleDriveLink)) {
    throw new AppError('Please provide a valid Google Drive link.');
  }

  return {
    name,
    type,
    date,
    googleDriveLink
  };
}

function createRecord(req, res, next) {
  try {
    const medical = readJson('medical');
    const timestamp = getLocalTimestamp();
    const payload = buildMedicalRecordPayload(req.body);
    const record = {
      id: `record-${Date.now()}`,
      ...payload,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    medical.medicalRecords = [...(medical.medicalRecords || []), record];
    writeJson('medical', medical);
    sendOk(res, { record, medicalRecords: medical.medicalRecords }, 201);
  } catch (error) {
    next(error);
  }
}

function updateRecord(req, res, next) {
  try {
    const medical = readJson('medical');
    let updatedRecord = null;

    medical.medicalRecords = (medical.medicalRecords || []).map((record) => {
      if (String(record.id) !== String(req.params.id)) {
        return record;
      }

      const payload = buildMedicalRecordPayload(req.body, record);
      updatedRecord = {
        ...record,
        ...payload,
        updatedAt: getLocalTimestamp()
      };
      return updatedRecord;
    });

    if (!updatedRecord) {
      throw new AppError('Medical record not found.', 404);
    }

    writeJson('medical', medical);
    sendOk(res, { record: updatedRecord, medicalRecords: medical.medicalRecords });
  } catch (error) {
    next(error);
  }
}

function deleteRecord(req, res, next) {
  try {
    const medical = readJson('medical');
    const nextRecords = (medical.medicalRecords || []).filter((record) => String(record.id) !== String(req.params.id));

    if (nextRecords.length === (medical.medicalRecords || []).length) {
      throw new AppError('Medical record not found.', 404);
    }

    medical.medicalRecords = nextRecords;
    writeJson('medical', medical);
    sendOk(res, { medicalRecords: medical.medicalRecords });
  } catch (error) {
    next(error);
  }
}

function createMedicalInfo(req, res, next) {
  try {
    const medical = readJson('medical');
    medical.medicalInfo = medical.medicalInfo || { records: [], updatedAt: '' };
    const timestamp = getLocalTimestamp();
    const payload = buildMedicalInfoPayload(req.body);
    const infoRecord = {
      id: `medical-${Date.now()}`,
      ...payload,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    medical.medicalInfo.records = [infoRecord, ...(medical.medicalInfo.records || [])];
    medical.medicalInfo.updatedAt = infoRecord.updatedAt;
    writeJson('medical', medical);

    sendOk(res, { medicalInfo: medical.medicalInfo }, 201);
  } catch (error) {
    next(error);
  }
}

function updateMedicalInfo(req, res, next) {
  try {
    const medical = readJson('medical');
    medical.medicalInfo = medical.medicalInfo || { records: [], updatedAt: '' };
    let updatedRecord = null;

    medical.medicalInfo.records = (medical.medicalInfo.records || []).map((record) => {
      if (String(record.id) !== String(req.params.id)) {
        return record;
      }

      const payload = buildMedicalInfoPayload(req.body, record);
      updatedRecord = {
        ...record,
        ...payload,
        updatedAt: getLocalTimestamp()
      };
      return updatedRecord;
    });

    if (!updatedRecord) {
      throw new AppError('Medical info record not found.', 404);
    }

    medical.medicalInfo.updatedAt = updatedRecord.updatedAt;
    writeJson('medical', medical);
    sendOk(res, { medicalInfo: medical.medicalInfo });
  } catch (error) {
    next(error);
  }
}

function deleteMedicalInfo(req, res, next) {
  try {
    const medical = readJson('medical');
    medical.medicalInfo = medical.medicalInfo || { records: [], updatedAt: '' };
    const nextRecords = (medical.medicalInfo.records || []).filter((record) => String(record.id) !== String(req.params.id));

    if (nextRecords.length === (medical.medicalInfo.records || []).length) {
      throw new AppError('Medical info record not found.', 404);
    }

    medical.medicalInfo.records = nextRecords;
    medical.medicalInfo.updatedAt = nextRecords[0]?.updatedAt || nextRecords[0]?.createdAt || '';
    writeJson('medical', medical);
    sendOk(res, { medicalInfo: medical.medicalInfo });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getMedical,
  createRecord,
  updateRecord,
  deleteRecord,
  createMedicalInfo,
  updateMedicalInfo,
  deleteMedicalInfo
};
