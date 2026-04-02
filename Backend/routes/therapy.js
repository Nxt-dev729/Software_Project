const express = require('express');
const {
  getTherapy,
  createDoctor,
  bookDoctor,
  confirmSession,
  updateSessionNotes,
  rescheduleSession,
  deleteSession
} = require('../controllers/therapyController');

const router = express.Router();

router.get('/', getTherapy);
router.post('/doctors', createDoctor);
router.post('/doctors/:id/book', bookDoctor);
router.patch('/sessions/:id/confirm', confirmSession);
router.patch('/sessions/:id/notes', updateSessionNotes);
router.patch('/sessions/:id/reschedule', rescheduleSession);
router.delete('/sessions/:id', deleteSession);

module.exports = router;
