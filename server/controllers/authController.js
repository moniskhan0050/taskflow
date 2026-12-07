import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Task from '../models/Task.js';
import Project from '../models/Project.js';

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// POST /api/auth/register â€” field rules live in the User schema.
export async function register(req, res) {
  const { name, email, password } = req.body ?? {};
  if (typeof email === 'string' && (await User.exists({ email: email.trim().toLowerCase() }))) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }
  const user = await User.create({ name, email, password });
  res.status(201).json({ token: signToken(user.id), user });
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  res.json({ token: signToken(user.id), user });
}

// GET /api/auth/me
export function getMe(req, res) {
  res.json({ user: req.user });
}

// PATCH /api/auth/me — only the display name is editable.
export async function updateMe(req, res) {
  req.user.set({ name: req.body?.name });
  res.json({ user: await req.user.save() });
}

// Wrong passwords answer 400, not 401: a 401 would make the client think the session ended.
async function loadWithPassword(id, password) {
  const user = await User.findById(id).select('+password');
  return typeof password === 'string' && (await user.matchPassword(password)) ? user : null;
}

// PATCH /api/auth/password — signs out every other session (see protect) and returns a fresh token.
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof newPassword !== 'string') return res.status(400).json({ message: 'New password is required' });
  const user = await loadWithPassword(req.user.id, currentPassword);
  if (!user) return res.status(400).json({ message: 'Current password is incorrect' });
  user.password = newPassword;
  await user.save();
  res.json({ token: signToken(user.id) });
}

// DELETE /api/auth/me — asks for the password again, then removes the user with all their tasks and projects.
export async function deleteMe(req, res) {
  const user = await loadWithPassword(req.user.id, req.body?.password);
  if (!user) return res.status(400).json({ message: 'Password is incorrect' });
  await Promise.all([Task.deleteMany({ user: user._id }), Project.deleteMany({ user: user._id })]);
  await user.deleteOne();
  res.json({ message: 'Account deleted' });
}
