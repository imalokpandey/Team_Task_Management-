/* ═══════════════════════════════════════
   TaskForge — Frontend SPA
   ═══════════════════════════════════════ */

const API = '/api';
let token = localStorage.getItem('token');
let currentUser = JSON.parse(localStorage.getItem('user') || 'null');
let currentProjectId = null;
let currentProjectRole = null;
let editingTaskId = null;
let editingProjectId = null;
let allProjects = [];

/* ─── Utils ─── */
const $ = id => document.getElementById(id);
const qs = sel => document.querySelector(sel);

const api = async (method, path, body) => {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API + path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
};

const showToast = (msg, type = 'success') => {
  const toast = $('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.className = 'toast', 3000);
};

const formatDate = d => {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const isOverdue = due => {
  if (!due) return false;
  return new Date(due) < new Date() && due;
};

const statusBadge = s => {
  const map = { todo: 'badge-todo', in_progress: 'badge-inprog', done: 'badge-done' };
  const label = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };
  return `<span class="badge ${map[s]}">${label[s]}</span>`;
};

const priorityBadge = p => {
  const map = { high: 'badge-high', medium: 'badge-medium', low: 'badge-low' };
  return `<span class="badge ${map[p]}">${p}</span>`;
};

const activityDot = status => {
  const map = { todo: '#555870', in_progress: '#4a9eff', done: '#3ecf8e' };
  return map[status] || '#555870';
};

/* ─── Auth ─── */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    btn.classList.add('active');
    $(`${btn.dataset.tab}-form`).classList.add('active');
  });
});

$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('login-error').textContent = '';
  try {
    const data = await api('POST', '/auth/login', {
      email: $('login-email').value,
      password: $('login-password').value
    });
    token = data.token; currentUser = data.user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(currentUser));
    initApp();
  } catch (err) { $('login-error').textContent = err.message; }
});

$('signup-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('signup-error').textContent = '';
  try {
    const data = await api('POST', '/auth/signup', {
      name: $('signup-name').value,
      email: $('signup-email').value,
      password: $('signup-password').value,
      role: $('signup-role').value
    });
    token = data.token; currentUser = data.user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(currentUser));
    initApp();
  } catch (err) { $('signup-error').textContent = err.message; }
});

$('btn-logout').addEventListener('click', () => {
  token = null; currentUser = null;
  localStorage.removeItem('token'); localStorage.removeItem('user');
  $('main-screen').classList.remove('active');
  $('auth-screen').classList.add('active');
});

/* ─── Init App ─── */
const initApp = async () => {
  $('auth-screen').classList.remove('active');
  $('main-screen').classList.add('active');
  $('user-name-sidebar').textContent = currentUser.name.split(' ')[0];
  $('user-role-sidebar').textContent = currentUser.role;
  $('user-avatar').textContent = currentUser.name[0].toUpperCase();
  showView('dashboard');
  loadSidebarProjects();
};

/* ─── Views ─── */
const showView = view => {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  $(`view-${view}`)?.classList.add('active');
  document.querySelector(`[data-view="${view}"]`)?.classList.add('active');
  $('page-title').textContent = view === 'dashboard' ? 'Dashboard' : view === 'projects' ? 'Projects' : view === 'my-tasks' ? 'My Tasks' : 'Project';
  $('topbar-action-btn').style.display = 'none';

  if (view === 'dashboard') loadDashboard();
  else if (view === 'projects') loadProjects();
  else if (view === 'my-tasks') loadMyTasks();
};

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => { e.preventDefault(); showView(item.dataset.view); });
});

/* ─── Sidebar Projects ─── */
const loadSidebarProjects = async () => {
  try {
    allProjects = await api('GET', '/projects');
    const list = $('sidebar-project-list');
    list.innerHTML = allProjects.map(p => `
      <div class="sidebar-proj-item" data-id="${p.id}">
        <span class="proj-dot"></span>
        <span>${p.name}</span>
      </div>
    `).join('');
    list.querySelectorAll('.sidebar-proj-item').forEach(item => {
      item.addEventListener('click', () => openProject(item.dataset.id));
    });
  } catch {}
};

/* ─── Dashboard ─── */
const loadDashboard = async () => {
  try {
    const data = await api('GET', '/tasks/dashboard');

    const stats = { todo: 0, in_progress: 0, done: 0 };
    data.status_stats.forEach(s => stats[s.status] = s.count);
    $('stat-projects').textContent = data.project_count;
    $('stat-todo').textContent = stats.todo;
    $('stat-inprog').textContent = stats.in_progress;
    $('stat-done').textContent = stats.done;
    $('stat-overdue').textContent = data.overdue_tasks.length;

    $('my-tasks-list').innerHTML = data.my_tasks.length
      ? data.my_tasks.slice(0, 8).map(t => `
          <div class="task-item" onclick="quickEditTask(${t.id})">
            <div class="task-item-title">${t.title}</div>
            <div class="task-item-meta">
              ${statusBadge(t.status)}
              ${priorityBadge(t.priority)}
              ${t.due_date ? `<span class="task-due ${isOverdue(t.due_date) && t.status !== 'done' ? 'overdue' : ''}">${formatDate(t.due_date)}</span>` : ''}
            </div>
          </div>`)
          .join('')
      : '<div class="empty-state">No tasks assigned to you</div>';

    $('overdue-list').innerHTML = data.overdue_tasks.length
      ? data.overdue_tasks.slice(0, 8).map(t => `
          <div class="task-item">
            <div class="task-item-title">${t.title}</div>
            <div class="task-item-meta">
              <span class="badge badge-high">${t.project_name}</span>
              <span class="task-due overdue">Due ${formatDate(t.due_date)}</span>
            </div>
          </div>`)
          .join('')
      : '<div class="empty-state">No overdue tasks ✓</div>';

    $('activity-list').innerHTML = data.recent_activity.length
      ? data.recent_activity.map(a => `
          <div class="activity-item">
            <div class="activity-dot" style="background:${activityDot(a.status)}"></div>
            <div class="activity-text">${a.title} <span style="color:#555870">in</span> ${a.project_name}</div>
            <div class="activity-time">${statusBadge(a.status)}</div>
          </div>`)
          .join('')
      : '<div class="empty-state">No recent activity</div>';
  } catch (err) { console.error(err); }
};

/* ─── Projects ─── */
const loadProjects = async () => {
  try {
    allProjects = await api('GET', '/projects');
    const grid = $('projects-grid');
    grid.innerHTML = allProjects.length
      ? allProjects.map(p => `
          <div class="project-card" onclick="openProject(${p.id})">
            <div class="project-card-role">${p.my_role === 'admin' ? '<span class="badge badge-high">Admin</span>' : ''}</div>
            <div class="project-card-name">${p.name}</div>
            <div class="project-card-desc">${p.description || '<em style="opacity:0.4">No description</em>'}</div>
            <div class="project-card-stats">
              <div class="project-stat"><span>${p.member_count}</span> members</div>
              <div class="project-stat"><span>${p.task_count}</span> tasks</div>
              <div class="project-stat"><span>${p.done_count}</span> done</div>
            </div>
          </div>`)
          .join('')
      : '<div class="empty-state" style="grid-column:1/-1;padding:60px">No projects yet. Create one!</div>';
  } catch (err) { console.error(err); }
};

/* ─── Open Project ─── */
const openProject = async (id) => {
  currentProjectId = id;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  $('view-project-detail').classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  // Activate sidebar tab
  document.querySelectorAll('.sidebar-proj-item').forEach(i => {
    i.classList.toggle('active', i.dataset.id == id);
  });

  try {
    const proj = await api('GET', `/projects/${id}`);
    currentProjectRole = proj.my_role;

    $('page-title').textContent = proj.name;
    $('project-detail-info').innerHTML = `
      <div>
        <div style="font-family:'Space Mono',monospace;font-size:18px;font-weight:700">${proj.name}</div>
        <div style="color:#8b8fa8;font-size:13px;margin-top:4px">${proj.description || ''}</div>
      </div>
    `;

    // Show new task button for admins
    if (currentProjectRole === 'admin') {
      $('topbar-action-btn').style.display = 'flex';
      $('topbar-action-btn').textContent = '+ New Task';
      $('topbar-action-btn').onclick = () => openTaskModal();
      $('add-member-section').style.display = 'block';
    } else {
      $('add-member-section').style.display = 'none';
    }

    renderMembers(proj.members, proj.my_role);
    await loadProjectTasks();

    // Switch to tasks tab
    document.querySelectorAll('.ptab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.ptab-content').forEach(t => t.classList.remove('active'));
    document.querySelector('[data-ptab="tasks"]').classList.add('active');
    $('ptab-tasks').classList.add('active');
  } catch (err) { showToast(err.message, 'error'); }
};

/* ─── Project Tasks (Kanban) ─── */
const loadProjectTasks = async () => {
  const status = $('filter-status').value;
  const priority = $('filter-priority').value;
  let qs = '';
  if (status) qs += `?status=${status}`;
  if (priority) qs += `${qs ? '&' : '?'}priority=${priority}`;

  try {
    const tasks = await api('GET', `/tasks/project/${currentProjectId}${qs}`);

    const groups = { todo: [], in_progress: [], done: [] };
    tasks.forEach(t => groups[t.status]?.push(t));

    Object.entries(groups).forEach(([status, items]) => {
      const colId = status === 'in_progress' ? 'inprog' : status;
      $(`count-${colId}`).textContent = items.length;
      $(`cards-${colId}`).innerHTML = items.length
        ? items.map(t => `
            <div class="kanban-card" onclick="openTaskEdit(${t.id})">
              <div class="kanban-card-title">${t.title}</div>
              <div class="kanban-card-meta">
                ${priorityBadge(t.priority)}
                ${t.assigned_to_name ? `<div class="kanban-card-assignee"><div class="mini-avatar">${t.assigned_to_name[0]}</div>${t.assigned_to_name}</div>` : ''}
                ${t.due_date ? `<div class="kanban-card-due ${isOverdue(t.due_date) && t.status !== 'done' ? 'overdue' : ''}">📅 ${formatDate(t.due_date)}</div>` : ''}
              </div>
            </div>`).join('')
        : '<div style="text-align:center;color:#555870;padding:20px;font-size:12px">Empty</div>';
    });
  } catch (err) { console.error(err); }
};

$('filter-status').addEventListener('change', loadProjectTasks);
$('filter-priority').addEventListener('change', loadProjectTasks);

/* ─── Project Tabs ─── */
document.querySelectorAll('.ptab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.ptab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.ptab-content').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    $(`ptab-${tab.dataset.ptab}`).classList.add('active');
  });
});

/* ─── Members ─── */
const renderMembers = (members, myRole) => {
  $('members-list').innerHTML = members.map(m => `
    <div class="member-item">
      <div class="member-avatar">${m.name[0].toUpperCase()}</div>
      <div class="member-info">
        <div class="member-name">${m.name}</div>
        <div class="member-email">${m.email}</div>
      </div>
      <div class="member-actions">
        <span class="badge ${m.project_role === 'admin' ? 'badge-high' : 'badge-todo'}">${m.project_role}</span>
        ${myRole === 'admin' && m.id !== currentUser.id ? `
          <button class="btn btn-danger btn-sm" onclick="removeMember(${m.id})">Remove</button>
        ` : ''}
      </div>
    </div>
  `).join('');
};

$('btn-add-member').addEventListener('click', async () => {
  const email = $('member-email-input').value.trim();
  const role = $('member-role-input').value;
  $('add-member-error').textContent = '';
  if (!email) return;
  try {
    await api('POST', `/projects/${currentProjectId}/members`, { email, role });
    $('member-email-input').value = '';
    showToast('Member added!');
    const proj = await api('GET', `/projects/${currentProjectId}`);
    renderMembers(proj.members, proj.my_role);
  } catch (err) { $('add-member-error').textContent = err.message; }
});

const removeMember = async (userId) => {
  if (!confirm('Remove this member?')) return;
  try {
    await api('DELETE', `/projects/${currentProjectId}/members/${userId}`);
    showToast('Member removed');
    const proj = await api('GET', `/projects/${currentProjectId}`);
    renderMembers(proj.members, proj.my_role);
  } catch (err) { showToast(err.message, 'error'); }
};

/* ─── Back Button ─── */
$('btn-back-projects').addEventListener('click', () => {
  currentProjectId = null;
  document.querySelectorAll('.sidebar-proj-item').forEach(i => i.classList.remove('active'));
  showView('projects');
});

/* ─── New Project Modal ─── */
$('btn-new-project').addEventListener('click', openProjectModal);

const openProjectModal = (proj = null) => {
  editingProjectId = proj ? proj.id : null;
  $('modal-project-title').textContent = proj ? 'Edit Project' : 'New Project';
  $('proj-name').value = proj ? proj.name : '';
  $('proj-desc').value = proj ? proj.description : '';
  $('project-form-error').textContent = '';
  $('modal-overlay').classList.add('active');
  $('modal-project').classList.add('active');
  $('modal-task').classList.remove('active');
};

$('project-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('project-form-error').textContent = '';
  try {
    if (editingProjectId) {
      await api('PUT', `/projects/${editingProjectId}`, { name: $('proj-name').value, description: $('proj-desc').value });
      showToast('Project updated!');
    } else {
      await api('POST', '/projects', { name: $('proj-name').value, description: $('proj-desc').value });
      showToast('Project created!');
    }
    closeModal();
    loadSidebarProjects();
    loadProjects();
  } catch (err) { $('project-form-error').textContent = err.message; }
});

/* ─── Task Modal ─── */
const openTaskModal = async (task = null) => {
  editingTaskId = task ? task.id : null;
  $('modal-task-title').textContent = task ? 'Edit Task' : 'New Task';
  $('task-title').value = task ? task.title : '';
  $('task-desc').value = task ? task.description : '';
  $('task-priority').value = task ? task.priority : 'medium';
  $('task-status').value = task ? task.status : 'todo';
  $('task-due').value = task?.due_date ? task.due_date.split('T')[0] : '';
  $('task-form-error').textContent = '';
  $('task-submit-btn').textContent = task ? 'Update Task' : 'Create Task';

  // Load members for assign dropdown
  try {
    const proj = await api('GET', `/projects/${currentProjectId}`);
    $('task-assigned').innerHTML = `<option value="">Unassigned</option>` +
      proj.members.map(m => `<option value="${m.id}" ${task?.assigned_to == m.id ? 'selected' : ''}>${m.name}</option>`).join('');
    // Show assign field only to admins
    $('assign-field').style.display = currentProjectRole === 'admin' ? 'flex' : 'none';
  } catch {}

  $('modal-overlay').classList.add('active');
  $('modal-task').classList.add('active');
  $('modal-project').classList.remove('active');
};

const openTaskEdit = async (taskId) => {
  try {
    const task = await api('GET', `/tasks/${taskId}`);
    if (currentProjectRole === 'admin' || task.assigned_to === currentUser.id) {
      openTaskModal(task);
    }
  } catch (err) { showToast(err.message, 'error'); }
};

const quickEditTask = async (taskId) => {
  // Find which project this task belongs to — navigate there
  try {
    const task = await api('GET', `/tasks/${taskId}`);
    currentProjectId = task.project_id;
    // Find role in that project
    const proj = await api('GET', `/projects/${task.project_id}`);
    currentProjectRole = proj.my_role;
    openTaskModal(task);
  } catch {}
};

$('task-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('task-form-error').textContent = '';
  const body = {
    title: $('task-title').value,
    description: $('task-desc').value,
    priority: $('task-priority').value,
    status: $('task-status').value,
    due_date: $('task-due').value || null,
    assigned_to: $('task-assigned').value ? parseInt($('task-assigned').value) : null,
    project_id: currentProjectId
  };

  try {
    if (editingTaskId) {
      await api('PUT', `/tasks/${editingTaskId}`, body);
      showToast('Task updated!');
    } else {
      await api('POST', '/tasks', body);
      showToast('Task created!');
    }
    closeModal();
    loadProjectTasks();
    loadDashboard();
  } catch (err) { $('task-form-error').textContent = err.message; }
});

/* ─── My Tasks ─── */
const loadMyTasks = async () => {
  try {
    const data = await api('GET', '/tasks/dashboard');
    $('my-tasks-full').innerHTML = data.my_tasks.length
      ? data.my_tasks.map(t => `
          <div class="task-row" onclick="">
            <div class="task-row-title">${t.title}</div>
            <div class="task-row-project">${t.project_name}</div>
            ${statusBadge(t.status)}
            ${priorityBadge(t.priority)}
            ${t.due_date ? `<span class="task-due ${isOverdue(t.due_date) && t.status !== 'done' ? 'overdue' : ''}">${formatDate(t.due_date)}</span>` : ''}
          </div>`).join('')
      : '<div class="empty-state" style="padding:60px">No tasks assigned to you yet</div>';
  } catch (err) { console.error(err); }
};

/* ─── Modal Close ─── */
const closeModal = () => {
  $('modal-overlay').classList.remove('active');
  $('modal-project').classList.remove('active');
  $('modal-task').classList.remove('active');
};

document.querySelectorAll('.modal-close').forEach(btn => {
  btn.addEventListener('click', closeModal);
});
$('modal-overlay').addEventListener('click', e => {
  if (e.target === $('modal-overlay')) closeModal();
});

/* ─── Auto-login if token exists ─── */
if (token && currentUser) {
  initApp();
}
