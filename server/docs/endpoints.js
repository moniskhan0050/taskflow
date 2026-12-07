// The API index: GET /api returns it as JSON and the explorer page (public/index.html) renders it.
// Keep it in step with the routes; `body` is only a starting example.
export const endpoints = [
  { group: 'Auth', method: 'POST', path: '/api/auth/register', auth: false, summary: 'Create an account and get a token',
    body: { name: 'Riya Sharma', email: 'riya@example.com', password: 'at-least-8-chars' } },
  { group: 'Auth', method: 'POST', path: '/api/auth/login', auth: false, summary: 'Log in and get a token',
    body: { email: 'riya@example.com', password: 'at-least-8-chars' } },
  { group: 'Auth', method: 'GET', path: '/api/auth/me', auth: true, summary: 'The signed-in user' },
  { group: 'Auth', method: 'PATCH', path: '/api/auth/me', auth: true, summary: 'Change your name', body: { name: 'Riya S.' } },
  { group: 'Auth', method: 'PATCH', path: '/api/auth/password', auth: true, summary: 'Change password, signs out other devices',
    body: { currentPassword: '', newPassword: '' } },
  { group: 'Auth', method: 'DELETE', path: '/api/auth/me', auth: true, summary: 'Delete your account, tasks and projects',
    body: { password: '' } },

  { group: 'Tasks', method: 'GET', path: '/api/tasks', auth: true, summary: 'Your tasks, newest first' },
  { group: 'Tasks', method: 'POST', path: '/api/tasks', auth: true, summary: 'Create a task',
    body: { title: 'Revise OS notes', priority: 'High', dueDate: '2026-12-20', status: 'todo', tags: ['gate'], subtasks: [{ title: 'Paging', done: false }] } },
  { group: 'Tasks', method: 'PATCH', path: '/api/tasks/:id', auth: true, summary: 'Change any task fields', body: { status: 'done' } },
  { group: 'Tasks', method: 'DELETE', path: '/api/tasks/:id', auth: true, summary: 'Delete a task' },

  { group: 'Projects', method: 'GET', path: '/api/projects', auth: true, summary: 'Your projects, oldest first' },
  { group: 'Projects', method: 'POST', path: '/api/projects', auth: true, summary: 'Create a project', body: { name: 'GATE prep', color: 'violet' } },
  { group: 'Projects', method: 'PATCH', path: '/api/projects/:id', auth: true, summary: 'Rename or recolor a project', body: { name: 'GATE 2027' } },
  { group: 'Projects', method: 'DELETE', path: '/api/projects/:id', auth: true, summary: 'Delete a project, its tasks are kept' },

  { group: 'System', method: 'GET', path: '/api', auth: false, summary: 'This list of endpoints' },
  { group: 'System', method: 'GET', path: '/api/health', auth: false, summary: 'Is the server up' },
];
