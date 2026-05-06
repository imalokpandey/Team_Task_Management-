const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const {
  createProject, getProjects, getProject, updateProject,
  deleteProject, addMember, removeMember, getAllUsers
} = require('../controllers/projectController');

router.get('/users', auth, getAllUsers);
router.post('/', auth, createProject);
router.get('/', auth, getProjects);
router.get('/:id', auth, getProject);
router.put('/:id', auth, updateProject);
router.delete('/:id', auth, deleteProject);
router.post('/:id/members', auth, addMember);
router.delete('/:id/members/:userId', auth, removeMember);

module.exports = router;
