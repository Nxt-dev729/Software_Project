const express = require('express');
const {
  getMedical,
  createRecord,
  updateRecord,
  deleteRecord,
  createMedicalInfo,
  updateMedicalInfo,
  deleteMedicalInfo
} = require('../controllers/medicalController');

const router = express.Router();

router.get('/', getMedical);
router.post('/records', createRecord);
router.patch('/records/:id', updateRecord);
router.put('/records/:id', updateRecord);
router.post('/records/:id/update', updateRecord);
router.delete('/records/:id', deleteRecord);
router.post('/records/:id/delete', deleteRecord);
router.post('/info', createMedicalInfo);
router.patch('/info/:id', updateMedicalInfo);
router.delete('/info/:id', deleteMedicalInfo);

module.exports = router;
