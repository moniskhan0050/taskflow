import Task from '../models/Task.js';
import Project from '../models/Project.js';

// Only these fields are client-writable; `user` comes from the verified token and `completedAt` from status.
const EDITABLE = ['title', 'description', 'priority', 'dueDate', 'status', 'project', 'tags', 'subtasks'];
const pickEditable = (body = {}) =>
  Object.fromEntries(EDITABLE.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]));

// A task may only point at one of the caller's own projects.
async function assertOwnProject(projectId, userId) {
  if (projectId == null) return;
  if (!(await Project.exists({ _id: projectId, user: userId }))) {
    throw Object.assign(new Error('Project not found'), { status: 400 });
  }
}

// GET /api/tasks
export async function getTasks(req, res) {
  const tasks = await Task.find({ user: req.user.id }).sort({ createdAt: -1 });
  res.json(tasks);
}

// POST /api/tasks
export async function createTask(req, res) {
  const data = pickEditable(req.body);
  await assertOwnProject(data.project, req.user.id);
  const task = await Task.create({ ...data, user: req.user.id });
  res.status(201).json(task);
}

// PATCH /api/tasks/:id — partial update (edit details, change status, move between projects)
export async function updateTask(req, res) {
  const task = await Task.findOne({ _id: req.params.id, user: req.user.id });
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const data = pickEditable(req.body);
  await assertOwnProject(data.project, req.user.id);
  task.set(data);
  res.json(await task.save());
}

// DELETE /api/tasks/:id
export async function deleteTask(req, res) {
  const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!task) return res.status(404).json({ message: 'Task not found' });
  res.json({ id: task.id });
}
