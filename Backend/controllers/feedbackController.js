const { readJson, writeJson } = require('../utils/dataStore');
const { AppError, sendOk } = require('../utils/response');
const { formatLocalDate } = require('../utils/dateTime');

function getFeedback(_req, res) {
  sendOk(res, {
    feedback: readJson('feedback')
  });
}

function submitFeedback(req, res, next) {
  try {
    const title = String(req.body.title || '').trim();
    const msg = String(req.body.msg || req.body.message || '').trim();
    const rating = Number(req.body.rating || 0);

    if (!title || !msg) {
      throw new AppError('Title and message are required.');
    }

    if (rating < 1 || rating > 5) {
      throw new AppError('Rating must be between 1 and 5.');
    }

    const feedback = readJson('feedback');
    const submission = {
      id: `feedback-${Date.now()}`,
      title,
      msg,
      rating,
      cat: String(req.body.cat || req.body.category || 'general'),
      type: String(req.body.type || 'positive'),
      anon: Boolean(req.body.anon || req.body.anonymous),
      date: formatLocalDate(new Date(), { day: '2-digit', month: 'short', year: 'numeric' })
    };

    feedback.rating = 0;
    feedback.category = 'general';
    feedback.type = 'positive';
    feedback.anonymous = false;
    feedback.submissions = [submission, ...(feedback.submissions || [])];

    writeJson('feedback', feedback);
    sendOk(res, { submission, feedback }, 201);
  } catch (error) {
    next(error);
  }
}

function deleteFeedback(req, res, next) {
  try {
    const feedback = readJson('feedback');
    const nextSubmissions = (feedback.submissions || []).filter((submission) => String(submission.id) !== String(req.params.id));

    if (nextSubmissions.length === (feedback.submissions || []).length) {
      throw new AppError('Feedback entry not found.', 404);
    }

    feedback.submissions = nextSubmissions;
    writeJson('feedback', feedback);
    sendOk(res, { feedback });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getFeedback,
  submitFeedback,
  deleteFeedback
};
