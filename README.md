# TaskFlow — MERN Personal Task Manager

A personal task manager where each user signs up, logs in, and manages only their own tasks.
Built with MongoDB, Express 5, React 19 (Vite) and Tailwind CSS v4.

**Live:** app at https://taskflow-kappa-sooty.vercel.app, API explorer at https://taskflow-api-gray-ten.vercel.app.
Both are Vercel projects built from this repo (`client/` and `server/`), and they redeploy on every push to `main`.
The app proxies `/api` to the API project (see `client/vercel.json`), and the API reads its database from the `MONGODB_URI` the Vercel MongoDB Atlas integration sets.

**Video walkthrough (3 min, every page plus the API):** https://taskflow-kappa-sooty.vercel.app/taskflow-demo.webm

## Quick start

**You need:** Node.js 20+ and MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas connection string).

**1. API** (first terminal)

```bash
cd server
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run seed                # optional: demo account with sample projects and tasks
npm run dev                 # → http://localhost:5000
```

The defaults in `.env` work with a local MongoDB. Set `JWT_SECRET` to any long random string before deploying
(see [Configuration](#configuration)).

**2. Web app** (second terminal)

```bash
cd client
npm install
npm run dev                 # → http://localhost:5173
```

Open **http://localhost:5173** and log in with the demo account **`demo@example.com` / `demo-pass-123`**,
or create your own account. Running `npm run seed` again resets the demo account; it touches no other account.

### A five-minute tour

1. **All tasks:** the stats at the top, quick add (`Pay rent #home` adds a task tagged `home`), the All / Pending / Completed tabs, search, the priority filter and sorting. Tick a task to complete it; delete one and press **Undo**.
2. **Board:** switch **List → Board** and drag a card from To do to Done.
3. **Today / Upcoming / Overdue** and a **project** or **tag** page in the sidebar. Press `N` anywhere to add a task with that page's date, project or tag filled in.
4. **Calendar:** drag a task to another day to reschedule it.
5. **Insights:** this week vs last week, the streak and a 12-week chart (with a table view).
6. **Settings:** change the password (other sessions are signed out), export CSV or JSON, switch theme.
7. **API explorer:** open **http://localhost:5000** to log in and try every endpoint from the browser.
8. **Data isolation:** sign up a second account in a private window. It sees none of the demo account's tasks.

## Requirements checklist

| Requirement from the brief | Where it is |
|---|---|
| JWT signup, login, logout; bcrypt password hashing | `server/controllers/authController.js`, `server/models/User.js` (pre-save hash), `client/src/context/AuthContext.jsx` |
| `Authorization: Bearer` header | `client/src/services/api.js` (request interceptor; a `401` logs the user out) |
| Protected routes and guest-only `/login`, `/signup` | `client/src/components/ProtectedRoute.jsx`, `client/src/App.jsx` |
| User-level data isolation via `req.user.id` | `server/middleware/authMiddleware.js`; every query in the controllers filters on `{ user: req.user.id }`; covered by `server/test/api.test.js` |
| Create with title (required), description, priority, due date | `client/src/components/TaskModal.jsx`, quick add in `client/src/pages/TasksPage.jsx`, `server/controllers/taskController.js` |
| Stats (Total, Pending, Completed, completion bar) | `client/src/components/StatsCards.jsx` |
| All / Pending / Completed tabs, search, priority filter | `client/src/pages/TasksPage.jsx` |
| Modal editing; one-click toggle with optimistic update | `TaskModal.jsx`; `updateTask` in `client/src/context/DataContext.jsx` rolls back if the request fails |
| Delete with an undo toast | `deleteTask` in `DataContext.jsx` (5-second undo) |
| Light / dark theme toggle | `client/src/context/ThemeContext.jsx`, `ThemeToggle.jsx` |
| Avatar with initials, logout | `client/src/components/Sidebar.jsx` (footer) |
| Animated checkbox, priority marker, due-date badge, strikethrough on complete | `client/src/components/TaskCard.jsx` |
| Skeleton loaders, empty states, toasts for API actions | `TasksPage.jsx`, `EmptyState.jsx`, `react-hot-toast` |
| `tabular-nums` for counters and dates | stats, sidebar counts, dates, Insights |
| Responsive from 375px to 1440px | checked in the browser at 375px and 1440px |
| `client/` + `server/` structure, `.env.example`, README | see [Project structure](#project-structure) |

### Changes from the brief, on purpose

- **`/tasks` instead of `/dashboard`.** The app grew into several pages (Today, Upcoming, projects, Calendar…), so the dashboard became the **All tasks** page. `/dashboard` still works and redirects to `/tasks`.
- **Sidebar instead of a top navbar.** More pages needed room for navigation. `Navbar.jsx` and `Dashboard.jsx` from the brief became `Sidebar.jsx`, `AppShell.jsx` and `TasksPage.jsx`.
- **Visual design.** At the product owner's request, the suggested Inter and slate palette was replaced by a graphite theme with one amber accent and the Geist typeface. Light and dark themes both work.
- **Three statuses.** Pending / Completed became To do / In progress / Done, which the board needs. The **Pending** tab shows To do and In progress, and the one-click toggle still flips a task between pending and done.
- **CSS transitions instead of framer-motion**, which the brief allows. It keeps the bundle smaller.

### Added beyond the brief

Projects, tags, subtasks, Today / Upcoming / Overdue views, a Kanban board, Calendar, Insights, Settings (profile, password change, CSV / JSON export, account deletion), keyboard shortcuts, the in-browser API explorer, a demo seed script and 12 end-to-end API tests.

### Known limitations

- **No rate limiting** on login and signup, so passwords can be brute-forced. `express-rate-limit` on the auth routes is the next step.
- **The JWT lives in `localStorage`**, where an XSS bug could read it; an httpOnly cookie would be safer. Logout only clears the token on the client. The token is valid for 7 days unless the password is changed.
- **No automated client tests.** The server has 12 end-to-end API tests; the client was checked by hand in the browser.
- **Drag and drop does not work on touch screens.** The board has arrow buttons instead. On phones, a task's date is changed from the task dialog, not by dragging in the calendar.
- A delete that is still inside its 5-second undo window is cancelled if the user logs out during those 5 seconds.
- On Vercel the API is a serverless function, so the first request after a quiet spell takes a second or two while it starts and connects to MongoDB.

## Tech stack

| Layer    | Tools |
|----------|-------|
| Client   | React 19, Vite, Tailwind CSS v4, React Router, Axios, lucide-react, react-hot-toast |
| Server   | Node.js, Express 5, Mongoose 9, jsonwebtoken, bcryptjs, cors, dotenv |
| Database | MongoDB |

## Configuration

`server/.env` (copied from `server/.env.example`):

| Variable     | Example | Notes |
|--------------|---------|-------|
| `PORT`       | `5000` | The client dev proxy expects 5000. |
| `MONGO_URI`  | `mongodb://127.0.0.1:27017/taskflow` | Or your Atlas URI. |
| `JWT_SECRET` | long random string | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin. |

In development, Vite proxies `/api` to `http://localhost:5000`, so the client needs no configuration.
If the API is hosted elsewhere, build the client with `VITE_API_URL=https://your-api.example.com/api`.

## Checks

```bash
cd server && npm test       # end-to-end API tests (needs MongoDB running; uses and drops a temporary database)
cd client && npm run build  # production build → client/dist
```

The server tests start the real server and verify registration and login validation, injection-safe login,
JWT protection, task CRUD validation, that one user can never read, edit or delete another user's tasks or projects,
tags and subtasks, that a password change signs out old tokens, account deletion, the upgrade of older tasks,
and the API index at `/api`.

## API

**Try it in the browser:** with the server running, open **http://localhost:5000**. The API explorer lists every
endpoint with an example body. Log in (or send `POST /api/auth/register`) and the token is used for every request after that.
Press **Send** or `Ctrl+Enter` to see the status, time and JSON response. For `:id` routes, send the matching `GET` first
and pick a task or project from the list. **Copy token** gives you the token to use in Postman or curl.
`GET /api` returns the same endpoint list as JSON (`curl http://localhost:5000/api`).

Everything except register and login requires `Authorization: Bearer <token>`. Errors return `{ "message": "..." }`.

| Method | Route                  | Body | Returns |
|--------|------------------------|------|---------|
| POST   | `/api/auth/register`   | `{ name, email, password }` (password ≥ 8 chars) | `201 { token, user }` |
| POST   | `/api/auth/login`      | `{ email, password }` | `{ token, user }` |
| GET    | `/api/auth/me`         | – | `{ user }` |
| PATCH  | `/api/auth/me`         | `{ name }` | `{ user }` |
| DELETE | `/api/auth/me`         | `{ password }` | deletes the user, their tasks and projects |
| PATCH  | `/api/auth/password`   | `{ currentPassword, newPassword }` | `{ token }`; older tokens stop working |
| GET    | `/api/tasks`           | – | your tasks, newest first |
| POST   | `/api/tasks`           | `{ title, description?, priority?, dueDate?, status?, project?, tags?, subtasks? }` | `201 task` |
| PATCH  | `/api/tasks/:id`       | any of the fields above | updated task |
| DELETE | `/api/tasks/:id`       | – | `{ id }` |
| GET    | `/api/projects`        | – | your projects, oldest first |
| POST   | `/api/projects`        | `{ name, color? }` | `201 project` |
| PATCH  | `/api/projects/:id`    | `{ name?, color? }` | updated project |
| DELETE | `/api/projects/:id`    | – | `{ id }`; its tasks are kept, with no project |
| GET    | `/api`                 | – | `{ name, status, app, endpoints }` |
| GET    | `/api/health`          | – | `{ status: "ok" }` |

- `priority` is `Low | Medium | High` (default `Medium`); `dueDate` is `YYYY-MM-DD` or `null`.
- `status` is `todo | doing | done`; the server sets `completedAt` when a task becomes `done`.
- `tags` are lowercased, `#` is stripped and spaces become `-` (max 10, 24 chars each); `subtasks` is `[{ title, done }]` (max 30).
- Project `color` is `slate | blue | green | violet | rose | teal`; names are unique per user, ignoring case (`409` otherwise).
- A wrong current password returns `400`, not `401`, so the client doesn't log you out.
- A task or project that doesn't exist or belongs to someone else returns `404`.
- Tasks saved before statuses existed (`completed: true/false`) are upgraded once when the server starts.

## Project structure

```text
├── client/                    React (Vite) + Tailwind CSS
│   ├── index.html             fonts + no-flash theme script
│   └── src/
│       ├── components/        AppShell (layout + shortcuts), Sidebar, TaskCard, TaskModal, TaskBoard,
│       │                      ProjectDialog, ProtectedRoute (+GuestRoute), StatsCards, EmptyState,
│       │                      AuthLayout, Logo, ThemeToggle
│       ├── context/           AuthContext.jsx, ThemeContext.jsx, DataContext.jsx (tasks + projects)
│       ├── lib/tasks.js       statuses, smart views, date helpers, quick-add parsing
│       ├── pages/             Login, Signup, TasksPage (all list views), CalendarPage,
│       │                      InsightsPage, SettingsPage
│       ├── services/api.js    Axios instance + JWT / 401 interceptors
│       ├── index.css          Tailwind + light/dark design tokens
│       ├── App.jsx            routes + toaster
│       └── main.jsx
└── server/                    Express + MongoDB (Mongoose)
    ├── config/db.js
    ├── controllers/           authController.js, taskController.js, projectController.js
    ├── docs/endpoints.js      the endpoint list behind GET /api (JSON and the explorer)
    ├── middleware/            authMiddleware.js (JWT → req.user), errorMiddleware.js
    ├── models/                User.js, Task.js (status, tags, subtasks), Project.js
    ├── public/index.html      the API explorer page served at /
    ├── routes/                authRoutes.js, taskRoutes.js, projectRoutes.js
    ├── scripts/seed.js        demo account (npm run seed)
    ├── test/api.test.js
    ├── .env.example
    └── server.js
```

## How the key pieces work

- **Data isolation:** `protect` verifies the JWT and loads the user into `req.user`. Every task and project query filters on `{ user: req.user.id }`, the `user` field is never taken from the request body, and a task can only be put in one of your own projects.
- **Password change:** the user stores `passwordChangedAt`; `protect` rejects any token issued before it, so other devices are signed out.
- **Protected routes (client):** `ProtectedRoute` sends signed-out users to `/login`; `GuestRoute` sends signed-in users away from `/login` and `/signup` to `/tasks`. On reload, `AuthContext` restores the session via `GET /api/auth/me`.
- **Expired sessions:** the Axios response interceptor catches `401`s, clears the token and logs the user out.
- **Optimistic UI:** toggling completion updates the list instantly and rolls back with an error toast if the request fails. Deletes are sent after the 5-second undo window.
