const express = require('express');
const {
  getLearning,
  createCourse,
  updateCourse,
  deleteCourse,
  createAssignment,
  toggleAssignment,
  deleteAssignment,
  clearAssignmentActivity,
  createStudyLog,
  clearStudyLog
} = require('../controllers/learningController');

const router = express.Router();

router.get('/', getLearning);
router.post('/courses', createCourse);
router.patch('/courses/:id', updateCourse);
router.delete('/courses/:id', deleteCourse);
router.post('/assignments', createAssignment);
router.patch('/assignments/:id/toggle', toggleAssignment);
router.delete('/assignments/:id', deleteAssignment);
router.delete('/assignment-activity', clearAssignmentActivity);
router.post('/study-log', createStudyLog);
router.delete('/study-log', clearStudyLog);

module.exports = router;
