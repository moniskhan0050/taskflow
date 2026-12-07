// `npm run seed`: creates (or resets) the demo account demo@example.com / demo-pass-123 with three projects
// and 17 tasks, some finished over the past weeks so Insights and Calendar have something to show.
// It only ever touches that one account.
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';

dotenv.config({ quiet: true });
if (!process.env.MONGO_URI) {
  console.error('Missing MONGO_URI. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const DEMO = { name: 'Riya Sharma', email: 'demo@example.com', password: 'demo-pass-123' };
const DAY = 86_400_000;
const day = (offset) => new Date(Date.now() + offset * DAY).toLocaleDateString('en-CA'); // local YYYY-MM-DD, as the app sends

await connectDB();

const existing = await User.findOne({ email: DEMO.email });
if (existing) {
  await Task.deleteMany({ user: existing._id });
  await Project.deleteMany({ user: existing._id });
  await existing.deleteOne();
}

const user = await User.create(DEMO);
const [work, home, study] = await Project.insertMany([
  { user: user._id, name: 'Client work', color: 'blue' },
  { user: user._id, name: 'Home', color: 'green' },
  { user: user._id, name: 'GATE prep', color: 'violet' },
]);

const open = [
  { title: 'Send invoice to Mehta & Co.', description: 'November retainer, net 15', priority: 'High', dueDate: day(0), project: work._id, tags: ['finance'] },
  { title: 'Review pull request #42', description: 'Auth middleware and token expiry', priority: 'Medium', dueDate: day(1), status: 'doing', project: work._id, tags: ['code'],
    subtasks: [{ title: 'Read the diff', done: true }, { title: 'Run tests locally', done: true }, { title: 'Leave review', done: false }] },
  { title: 'Draft slides for Friday demo', priority: 'High', dueDate: day(3), project: work._id, tags: ['meeting'] },
  { title: 'Renew car insurance', priority: 'High', dueDate: day(-2), project: home._id, tags: ['finance'] },
  { title: 'Book train tickets to Pune', priority: 'Medium', dueDate: day(5), project: home._id },
  { title: 'Fix kitchen tap', priority: 'Low', status: 'doing', project: home._id },
  { title: 'Revise operating systems notes', priority: 'Medium', dueDate: day(2), project: study._id, tags: ['revision'],
    subtasks: [{ title: 'Scheduling', done: true }, { title: 'Paging', done: false }, { title: 'Deadlocks', done: false }] },
  { title: 'Solve 2019 previous year paper', priority: 'High', dueDate: day(-1), project: study._id },
  { title: 'Call the bank about the card', priority: 'Low', dueDate: day(0) },
];
// [task, days ago it was finished]
const finished = [
  [{ title: 'Water the plants', priority: 'Low' }, 0],
  [{ title: 'Pay electricity bill', priority: 'Medium', project: home._id, tags: ['finance'] }, 1],
  [{ title: 'Set up project repo', priority: 'Medium', project: work._id, tags: ['code'] }, 2],
  [{ title: 'Read chapter 4 of DBMS', priority: 'Low', project: study._id }, 8],
  [{ title: 'Weekly grocery order', priority: 'Low', project: home._id }, 9],
  [{ title: 'Client kickoff call', priority: 'High', project: work._id, tags: ['meeting'] }, 16],
  [{ title: 'Clean up downloads folder', priority: 'Low' }, 30],
  [{ title: 'Submit expense report', priority: 'Medium', project: work._id, tags: ['finance'] }, 45],
];

// insertMany skips the save hook, so the backdated completedAt values stick.
const tasks = await Task.insertMany([
  ...open.map((t) => ({ ...t, user: user._id })),
  ...finished.map(([t, daysAgo]) => ({ ...t, user: user._id, status: 'done', completedAt: new Date(Date.now() - daysAgo * DAY) })),
]);

console.log(`Demo account ready: ${DEMO.email} / ${DEMO.password} (3 projects, ${tasks.length} tasks)`);
await mongoose.disconnect();
