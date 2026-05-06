const { pool } = require('../config/db');

const checkProjectMembership = async (projectId, userId) => {
  const [rows] = await pool.query(
    'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, userId]
  );
  return rows.length ? rows[0] : null;
};

// Create task
const createTask = async (req, res) => {
  const { project_id, title, description, assigned_to, priority, due_date } = req.body;
  if (!project_id || !title) return res.status(400).json({ error: 'Project ID and title are required' });

  try {
    const membership = await checkProjectMembership(project_id, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Not a project member' });

    // Only admins can assign tasks to others
    const finalAssignedTo = assigned_to || null;
    if (finalAssignedTo && membership.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can assign tasks to others' });
    }

    const [result] = await pool.query(
      'INSERT INTO tasks (title, description, project_id, assigned_to, created_by, priority, due_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [title, description || '', project_id, finalAssignedTo, req.user.id, priority || 'medium', due_date || null]
    );
    res.status(201).json({ id: result.insertId, title, project_id, status: 'todo' });
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

// Get tasks for a project
const getProjectTasks = async (req, res) => {
  const { projectId } = req.params;
  const { status, priority, assigned_to } = req.query;

  try {
    const membership = await checkProjectMembership(projectId, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Access denied' });

    let query = `
      SELECT t.*, 
        u1.name AS assigned_to_name, u1.email AS assigned_to_email,
        u2.name AS created_by_name
      FROM tasks t
      LEFT JOIN users u1 ON u1.id = t.assigned_to
      LEFT JOIN users u2 ON u2.id = t.created_by
      WHERE t.project_id = ?
    `;
    const params = [projectId];

    if (status) { query += ' AND t.status = ?'; params.push(status); }
    if (priority) { query += ' AND t.priority = ?'; params.push(priority); }
    if (assigned_to) { query += ' AND t.assigned_to = ?'; params.push(assigned_to); }

    query += ' ORDER BY t.created_at DESC';

    const [tasks] = await pool.query(query, params);
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

// Get single task
const getTask = async (req, res) => {
  const { id } = req.params;
  try {
    const [tasks] = await pool.query(`
      SELECT t.*, u1.name AS assigned_to_name, u2.name AS created_by_name
      FROM tasks t
      LEFT JOIN users u1 ON u1.id = t.assigned_to
      LEFT JOIN users u2 ON u2.id = t.created_by
      WHERE t.id = ?
    `, [id]);
    if (!tasks.length) return res.status(404).json({ error: 'Task not found' });

    const membership = await checkProjectMembership(tasks[0].project_id, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Access denied' });

    res.json(tasks[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

// Update task
const updateTask = async (req, res) => {
  const { id } = req.params;
  const { title, description, assigned_to, status, priority, due_date } = req.body;

  try {
    const [tasks] = await pool.query('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!tasks.length) return res.status(404).json({ error: 'Task not found' });

    const membership = await checkProjectMembership(tasks[0].project_id, req.user.id);
    if (!membership) return res.status(403).json({ error: 'Access denied' });

    // Members can only update status of tasks assigned to them
    if (membership.role !== 'admin' && tasks[0].assigned_to !== req.user.id) {
      return res.status(403).json({ error: 'You can only update tasks assigned to you' });
    }

    const updates = {
      title: title || tasks[0].title,
      description: description !== undefined ? description : tasks[0].description,
      assigned_to: membership.role === 'admin' ? (assigned_to !== undefined ? assigned_to : tasks[0].assigned_to) : tasks[0].assigned_to,
      status: status || tasks[0].status,
      priority: priority || tasks[0].priority,
      due_date: due_date !== undefined ? due_date : tasks[0].due_date
    };

    await pool.query(
      'UPDATE tasks SET title=?, description=?, assigned_to=?, status=?, priority=?, due_date=? WHERE id=?',
      [updates.title, updates.description, updates.assigned_to, updates.status, updates.priority, updates.due_date, id]
    );
    res.json({ message: 'Task updated', ...updates });
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

// Delete task (admin only)
const deleteTask = async (req, res) => {
  const { id } = req.params;
  try {
    const [tasks] = await pool.query('SELECT * FROM tasks WHERE id = ?', [id]);
    if (!tasks.length) return res.status(404).json({ error: 'Task not found' });

    const membership = await checkProjectMembership(tasks[0].project_id, req.user.id);
    if (!membership || membership.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required to delete tasks' });
    }

    await pool.query('DELETE FROM tasks WHERE id = ?', [id]);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

// Dashboard - get stats for current user
const getDashboard = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    const [myTasks] = await pool.query(`
      SELECT t.*, p.name AS project_name, u.name AS assigned_to_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      LEFT JOIN users u ON u.id = t.assigned_to
      WHERE t.assigned_to = ?
      ORDER BY t.due_date ASC, t.priority DESC
    `, [req.user.id]);

    const [overdue] = await pool.query(`
      SELECT t.*, p.name AS project_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
      WHERE t.due_date < ? AND t.status != 'done'
      ORDER BY t.due_date ASC
    `, [req.user.id, today]);

    const [statusStats] = await pool.query(`
      SELECT t.status, COUNT(*) AS count
      FROM tasks t
      JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
      GROUP BY t.status
    `, [req.user.id]);

    const [projectCount] = await pool.query(
      'SELECT COUNT(*) AS count FROM project_members WHERE user_id = ?',
      [req.user.id]
    );

    const [recentActivity] = await pool.query(`
      SELECT t.id, t.title, t.status, t.updated_at, p.name AS project_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      JOIN project_members pm ON pm.project_id = t.project_id AND pm.user_id = ?
      ORDER BY t.updated_at DESC
      LIMIT 10
    `, [req.user.id]);

    res.json({
      my_tasks: myTasks,
      overdue_tasks: overdue,
      status_stats: statusStats,
      project_count: projectCount[0].count,
      recent_activity: recentActivity
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

module.exports = { createTask, getProjectTasks, getTask, updateTask, deleteTask, getDashboard };
