const express = require('express');
const { getPhysio, addExercise, toggleExercise, deleteExercise } = require('../controllers/physioController');

const router = express.Router();

router.get('/', getPhysio);
router.post('/exercises', addExercise);
router.patch('/exercises/:id/toggle', toggleExercise);
router.delete('/exercises/:id', deleteExercise);

module.exports = router;
