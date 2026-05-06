const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { createTask, getProjectTasks, getTask, updateTask, deleteTask, getDashboard } = require('../controllers/taskController');

router.get('/dashboard', auth, getDashboard);
router.post('/', auth, createTask);
router.get('/project/:projectId', auth, getProjectTasks);
router.get('/:id', auth, getTask);
router.put('/:id', auth, updateTask);
router.delete('/:id', auth, deleteTask);

module.exports = router;
