import Project, { NAME_COLLATION } from '../models/Project.js';
import Task from '../models/Task.js';

const pickEditable = ({ name, color } = {}) => ({
  ...(name !== undefined && { name }),
  ...(color !== undefined && { color }),
});

async function nameTaken(userId, name, exceptId) {
  if (typeof name !== 'string') return false; // the schema reports the real problem
  const clash = await Project.findOne({ user: userId, name: name.trim() }).collation(NAME_COLLATION).select('_id');
  return Boolean(clash) && clash.id !== exceptId;
}

const NAME_CLASH = { message: 'You already have a project with this name' };

// GET /api/projects
export async function getProjects(req, res) {
  res.json(await Project.find({ user: req.user.id }).sort({ createdAt: 1 }));
}

// POST /api/projects
export async function createProject(req, res) {
  const data = pickEditable(req.body);
  if (await nameTaken(req.user.id, data.name)) return res.status(409).json(NAME_CLASH);
  res.status(201).json(await Project.create({ ...data, user: req.user.id }));
}

// PATCH /api/projects/:id — rename or recolor
export async function updateProject(req, res) {
  const project = await Project.findOne({ _id: req.params.id, user: req.user.id });
  if (!project) return res.status(404).json({ message: 'Project not found' });
  const data = pickEditable(req.body);
  if (await nameTaken(req.user.id, data.name, project.id)) return res.status(409).json(NAME_CLASH);
  project.set(data);
  res.json(await project.save());
}

// DELETE /api/projects/:id — the project's tasks are kept and simply lose their project.
export async function deleteProject(req, res) {
  const project = await Project.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!project) return res.status(404).json({ message: 'Project not found' });
  await Task.updateMany({ user: req.user.id, project: project._id }, { project: null });
  res.json({ id: project.id });
}
