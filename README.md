# Team Task Manager

A production-ready team task manager built with:

- HTML5, CSS3, Vanilla JavaScript
- Node.js + Express
- MongoDB + Mongoose
- JWT authentication
- Railway deployment support

## Folder Structure

```text
team-task-manager/
├── config/
│   ├── db.js
│   └── generateToken.js
├── controllers/
│   ├── authController.js
│   ├── projectController.js
│   ├── taskController.js
│   └── userController.js
├── css/
│   └── styles.css
├── js/
│   ├── api.js
│   ├── auth.js
│   ├── dashboard.js
│   ├── project.js
│   ├── tasks.js
│   └── utils.js
├── middleware/
│   ├── asyncHandler.js
│   ├── authMiddleware.js
│   └── errorMiddleware.js
├── models/
│   ├── Project.js
│   ├── ProjectMember.js
│   ├── Task.js
│   └── User.js
├── pages/
│   ├── dashboard.html
│   ├── login.html
│   ├── project.html
│   └── signup.html
├── routes/
│   ├── authRoutes.js
│   ├── projectRoutes.js
│   ├── taskRoutes.js
│   └── userRoutes.js
├── .env.example
├── .gitignore
├── index.html
├── package-lock.json
├── package.json
├── README.md
└── server.js
```

## Backend Files

- `server.js`: Express bootstrap, static file serving, API mounting, error middleware.
- `config/db.js`: MongoDB connection setup.
- `config/generateToken.js`: JWT creation helper.
- `models/User.js`: User schema, email validation, bcrypt password hashing.
- `models/Project.js`: Project schema.
- `models/ProjectMember.js`: Project membership schema with unique compound index.
- `models/Task.js`: Task schema and query-friendly index.
- `middleware/authMiddleware.js`: JWT route protection and role authorization.
- `middleware/errorMiddleware.js`: Not found handler and JSON error responses.
- `middleware/asyncHandler.js`: Promise error wrapper.
- `controllers/authController.js`: Signup/login handlers.
- `controllers/projectController.js`: Project listing, creation, deletion, add/remove member handling.
- `controllers/taskController.js`: Task listing, creation, update, deletion, and filter handling.
- `controllers/userController.js`: Authenticated user directory endpoint.
- `routes/*.js`: REST endpoint registration.

## Frontend Files

- `pages/login.html`: Login screen.
- `pages/signup.html`: Signup screen with Admin secret field support.
- `pages/dashboard.html`: Dashboard stats, project cards, admin project creation, task filters.
- `pages/project.html`: Project detail, member management, task CRUD and status updates.
- `css/styles.css`: Responsive layout and component styling.
- `js/api.js`: Centralized Fetch API requests.
- `js/auth.js`: Login/signup flows, localStorage session management, logout.
- `js/dashboard.js`: Dashboard data loading and UI updates.
- `js/project.js`: Project detail interactions.
- `js/tasks.js`: Task table rendering and filter serialization.
- `js/utils.js`: Shared DOM, formatting, and helper utilities.

## REST API

### Auth

- `POST /api/auth/signup`
- `POST /api/auth/login`

### Projects

- `GET /api/projects`
- `POST /api/projects`
- `DELETE /api/projects/:id`
- `POST /api/projects/:id/add-member`
  - Add member: `{ "userId": "...", "action": "add" }`
  - Remove member: `{ "userId": "...", "action": "remove" }`

### Tasks

- `GET /api/tasks`
  - Optional query params: `projectId`, `status`, `assignedTo`, `overdue=true`
- `POST /api/tasks`
- `PUT /api/tasks/:id`
- `DELETE /api/tasks/:id`

### Users

- `GET /api/users`

## Frontend API Integration Examples

```js
// login
await fetch("/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});

// authenticated task fetch
await fetch("/api/tasks?status=todo&overdue=true", {
  headers: {
    Authorization: `Bearer ${localStorage.getItem("ttm_token")}`,
  },
});
```

## Environment Variables

Use `.env.example` as the template:

```env
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/team-task-manager
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
ADMIN_REGISTRATION_SECRET=replace-with-admin-signup-secret
```

## Local Setup

1. Open a terminal in `team-task-manager`.
2. Copy `.env.example` to `.env`.
3. Set `MONGO_URI`, `JWT_SECRET`, and `ADMIN_REGISTRATION_SECRET`.
4. Install dependencies:
   - `npm install`
5. Start the app:
   - `npm run dev`
6. Open `http://localhost:3000`.
7. Create an Admin account using the admin registration secret.
8. Create projects, add members, and assign tasks.

If `MONGO_URI` is omitted in local development, the app falls back to an in-memory MongoDB instance so the app can still boot for testing. Railway should always use a real `MONGO_URI`.

## Railway Deployment

1. Push `team-task-manager` to a GitHub repository.
2. In Railway, create a new project from that repository.
3. Provision a MongoDB service or connect an existing MongoDB database.
4. Add these Railway variables:
   - `MONGO_URI`
   - `JWT_SECRET`
   - `JWT_EXPIRES_IN`
   - `ADMIN_REGISTRATION_SECRET`
   - `PORT` is injected automatically by Railway, but keeping it set is harmless.
5. Railway will detect `package.json`.
6. Build command:
   - `npm install`
7. Start command:
   - `npm start`
8. After deploy, open the generated Railway URL and sign up.

## Testing Instructions

1. Sign up an Admin user with the admin secret.
2. Sign up one or more Member users.
3. Log in as Admin.
4. Create a project from the dashboard.
5. Open the project and add members.
6. Create several tasks with different statuses and due dates.
7. Confirm dashboard cards update correctly.
8. Confirm project filters work:
   - by status
   - by assigned user
   - overdue only
9. Confirm Members:
   - can only see assigned projects
   - cannot see admin-only project controls
   - can update only the status of their own tasks
10. Confirm Admins:
    - can create/delete projects
    - can add/remove members
    - can create/edit/delete tasks

## Notes

- Tokens are stored in `localStorage` under `ttm_token`.
- The frontend and backend are served from the same Express app.
- Admin signup is protected by `ADMIN_REGISTRATION_SECRET` so anyone cannot self-assign admin access.
