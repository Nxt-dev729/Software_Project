const express = require('express');
const {
  getRecovery,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  createMetric,
  updateMetric,
  deleteMetric
} = require('../controllers/recoveryController');

const router = express.Router();

router.get('/', getRecovery);
router.post('/milestones', createMilestone);
router.patch('/milestones/:id', updateMilestone);
router.delete('/milestones/:id', deleteMilestone);
router.post('/metrics', createMetric);
router.patch('/metrics/:id', updateMetric);
router.delete('/metrics/:id', deleteMetric);

module.exports = router;
