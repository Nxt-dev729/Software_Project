const express = require('express');
const { getFeedback, submitFeedback, deleteFeedback } = require('../controllers/feedbackController');

const router = express.Router();

router.get('/', getFeedback);
router.post('/', submitFeedback);
router.delete('/:id', deleteFeedback);

module.exports = router;
