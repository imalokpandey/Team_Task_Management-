# 🔧 TaskForge — Team Task Manager

A full-stack collaborative project management app built with **Node.js**, **Express.js**, **MySQL**, and Vanilla JavaScript.

## 🚀 Features

- **Authentication** — JWT-based Signup/Login with role selection (Admin/Member)
- **Project Management** — Create, update, delete projects; invite team members by email
- **Role-Based Access Control** — Admins create/assign/delete tasks; Members update only assigned tasks
- **Kanban Board** — Tasks visualized in To Do / In Progress / Done columns
- **Dashboard** — Stats overview, my tasks, overdue tasks, recent activity
- **Task Filters** — Filter by status and priority within projects
- **Responsive UI** — Works on desktop and mobile

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express.js |
| Database | MySQL (mysql2 driver) |
| Auth | JWT + bcryptjs |
| Frontend | Vanilla JS SPA, HTML5, CSS3 |
| Deployment | Railway |

## 📁 Project Structure

```
team-task-manager/
├── backend/
│   ├── config/
│   │   └── db.js              # MySQL pool + auto schema init
│   ├── controllers/
│   │   ├── authController.js  # Signup, Login, Me
│   │   ├── projectController.js # CRUD + member management
│   │   └── taskController.js  # CRUD + dashboard
│   ├── middleware/
│   │   └── auth.js            # JWT verification, role check
│   ├── routes/
│   │   ├── auth.js
│   │   ├── projects.js
│   │   └── tasks.js
│   ├── server.js              # Express entry point
│   ├── package.json
│   └── .env.example
├── frontend/
│   └── public/
│       ├── index.html         # SPA shell
│       ├── css/style.css      # Dark industrial design
│       └── js/app.js          # All frontend logic
├── railway.toml
└── README.md
```

## 🗄️ Database Schema

```sql
users            — id, name, email, password, role (admin|member)
projects         — id, name, description, owner_id
project_members  — project_id, user_id, role (admin|member)
tasks            — id, title, description, project_id, assigned_to, created_by, status, priority, due_date
```

## ⚙️ Local Setup

### Prerequisites
- Node.js 18+
- MySQL 8+

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/team-task-manager
cd team-task-manager/backend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your MySQL credentials
```

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=task_manager
DB_PORT=3306
JWT_SECRET=your_long_random_secret_here
```

### 3. Run

```bash
npm start
# or for development
npm run dev
```

Open [http://localhost:5000](http://localhost:5000) — the database tables are auto-created on first run.

## 🌐 Deploy on Railway

### Step 1: Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/team-task-manager.git
git push -u origin main
```

### Step 2: Create Railway Project
1. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
2. Select your repo

### Step 3: Add MySQL Database
1. In your Railway project → **+ New** → **Database** → **MySQL**
2. Click the MySQL service → **Variables** tab → copy the connection details

### Step 4: Set Environment Variables
In your Railway app service → **Variables** tab, add:

```
DB_HOST=<from MySQL service>
DB_USER=<from MySQL service>
DB_PASSWORD=<from MySQL service>
DB_NAME=railway
DB_PORT=<from MySQL service>
JWT_SECRET=your_long_random_secret_here
```

### Step 5: Deploy
Railway auto-deploys. Watch logs to confirm DB init and server start.

## 📡 API Reference

### Auth
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/auth/signup` | Public | Register user |
| POST | `/api/auth/login` | Public | Login → returns JWT |
| GET | `/api/auth/me` | Auth | Get current user |

### Projects
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/projects` | Auth | List my projects |
| POST | `/api/projects` | Auth | Create project |
| GET | `/api/projects/:id` | Member | Get project detail |
| PUT | `/api/projects/:id` | Project Admin | Update project |
| DELETE | `/api/projects/:id` | Project Admin | Delete project |
| POST | `/api/projects/:id/members` | Project Admin | Add member by email |
| DELETE | `/api/projects/:id/members/:userId` | Project Admin | Remove member |

### Tasks
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/tasks/dashboard` | Auth | Dashboard stats |
| POST | `/api/tasks` | Member | Create task |
| GET | `/api/tasks/project/:id` | Member | Get project tasks |
| GET | `/api/tasks/:id` | Member | Get single task |
| PUT | `/api/tasks/:id` | Admin/Assignee | Update task |
| DELETE | `/api/tasks/:id` | Project Admin | Delete task |

## 🔒 Role-Based Access

| Action | Admin | Member |
|--------|-------|--------|
| Create project | ✅ | ✅ |
| Add/remove members | ✅ (project admin) | ❌ |
| Create tasks | ✅ | ✅ |
| Assign tasks | ✅ (project admin) | ❌ |
| Update any task | ✅ (project admin) | ❌ |
| Update own assigned task | ✅ | ✅ |
| Delete tasks | ✅ (project admin) | ❌ |

## 👨‍💻 Author

**Alok Kumar Pandey**  
[LinkedIn](https://linkedin.com) · [GitHub](https://github.com)
