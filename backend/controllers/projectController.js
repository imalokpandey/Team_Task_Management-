const { pool } = require('../config/db');

// Create project (admin only)
const createProject = async (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });

  try {
    const [result] = await pool.query(
      'INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)',
      [name, description || '', req.user.id]
    );
    // Auto-add creator as admin member
    await pool.query(
      'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
      [result.insertId, req.user.id, 'admin']
    );
    res.status(201).json({ id: result.insertId, name, description, owner_id: req.user.id });
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

// Get all projects for current user
const getProjects = async (req, res) => {
  try {
    const [projects] = await pool.query(`
      SELECT p.*, u.name AS owner_name, pm.role AS my_role,
        (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) AS member_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) AS task_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id AND status = 'done') AS done_count
      FROM projects p
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
      JOIN users u ON u.id = p.owner_id
      ORDER BY p.created_at DESC
    `, [req.user.id]);
    res.json(projects);
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

// Get single project details
const getProject = async (req, res) => {
  const { id } = req.params;
  try {
    // Check membership
    const [membership] = await pool.query(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!membership.length) return res.status(403).json({ error: 'Access denied' });

    const [projects] = await pool.query(
      'SELECT p.*, u.name AS owner_name FROM projects p JOIN users u ON u.id = p.owner_id WHERE p.id = ?',
      [id]
    );
    if (!projects.length) return res.status(404).json({ error: 'Project not found' });

    const [members] = await pool.query(`
      SELECT u.id, u.name, u.email, u.role AS global_role, pm.role AS project_role, pm.joined_at
      FROM project_members pm JOIN users u ON u.id = pm.user_id
      WHERE pm.project_id = ?
    `, [id]);

    res.json({ ...projects[0], members, my_role: membership[0].role });
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

// Update project (project admin only)
const updateProject = async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;
  try {
    const [membership] = await pool.query(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!membership.length || membership[0].role !== 'admin') {
      return res.status(403).json({ error: 'Project admin access required' });
    }
    await pool.query('UPDATE projects SET name = ?, description = ? WHERE id = ?', [name, description, id]);
    res.json({ message: 'Project updated' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

// Delete project (project admin only)
const deleteProject = async (req, res) => {
  const { id } = req.params;
  try {
    const [membership] = await pool.query(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!membership.length || membership[0].role !== 'admin') {
      return res.status(403).json({ error: 'Project admin access required' });
    }
    await pool.query('DELETE FROM projects WHERE id = ?', [id]);
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

// Add member to project
const addMember = async (req, res) => {
  const { id } = req.params;
  const { email, role } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  try {
    const [membership] = await pool.query(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!membership.length || membership[0].role !== 'admin') {
      return res.status(403).json({ error: 'Project admin access required' });
    }

    const [users] = await pool.query('SELECT id, name, email FROM users WHERE email = ?', [email]);
    if (!users.length) return res.status(404).json({ error: 'User not found' });

    const memberRole = role === 'admin' ? 'admin' : 'member';
    await pool.query(
      'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE role = ?',
      [id, users[0].id, memberRole, memberRole]
    );
    res.json({ message: 'Member added', user: users[0] });
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

// Remove member from project
const removeMember = async (req, res) => {
  const { id, userId } = req.params;
  try {
    const [membership] = await pool.query(
      'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!membership.length || membership[0].role !== 'admin') {
      return res.status(403).json({ error: 'Project admin access required' });
    }
    await pool.query('DELETE FROM project_members WHERE project_id = ? AND user_id = ?', [id, userId]);
    res.json({ message: 'Member removed' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

// Get all users (for admin to invite)
const getAllUsers = async (req, res) => {
  try {
    const [users] = await pool.query('SELECT id, name, email, role FROM users ORDER BY name');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = { createProject, getProjects, getProject, updateProject, deleteProject, addMember, removeMember, getAllUsers };
