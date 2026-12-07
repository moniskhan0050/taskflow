// End-to-end check of auth + per-user task isolation against the real server.
// Needs a running MongoDB (MONGO_TEST_URI, default local); uses a throwaway database and drops it afterwards.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import mongoose from 'mongoose';

const PORT = 5099;
const BASE = `http://localhost:${PORT}/api`;
const MONGO_URI = process.env.MONGO_TEST_URI ?? `mongodb://127.0.0.1:27017/taskflow_test_${Date.now()}`;
let server;

const legacyId = new mongoose.Types.ObjectId();

before(async () => {
  await mongoose.connect(MONGO_URI);
  await mongoose.connection.collection('tasks').insertOne({
    _id: legacyId, user: new mongoose.Types.ObjectId(), title: 'Old task', completed: true, updatedAt: new Date('2026-01-05'),
  });
  await mongoose.disconnect();

  server = spawn(process.execPath, ['server.js'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(PORT), MONGO_URI, JWT_SECRET: 'test-secret' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (chunk) => String(chunk).includes('Server running') && resolve());
    server.once('exit', (code) => reject(new Error(`server exited early with code ${code}`)));
  });
});

after(async () => {
  server?.kill();
  await mongoose.connect(MONGO_URI);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const alice = { name: 'Alice Doe', email: 'Alice@Example.com', password: 'correct-horse' };
const bob = { name: 'Bob Roe', email: 'bob@example.com', password: 'battery-staple' };
const tokens = {};
let aliceTaskId;

test('register validates input and never returns the password', async () => {
  assert.equal((await call('POST', '/auth/register', { body: { ...alice, password: 'short' } })).status, 400);

  const res = await call('POST', '/auth/register', { body: alice });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.email, 'alice@example.com');
  assert.equal(res.body.user.password, undefined);
  tokens.alice = res.body.token;

  assert.equal((await call('POST', '/auth/register', { body: alice })).status, 409);
  tokens.bob = (await call('POST', '/auth/register', { body: bob })).body.token;
});

test('login rejects bad credentials and operator injection', async () => {
  assert.equal((await call('POST', '/auth/login', { body: { email: alice.email, password: 'wrong-password' } })).status, 401);
  assert.equal((await call('POST', '/auth/login', { body: { email: { $gt: '' }, password: 'x' } })).status, 400);

  const res = await call('POST', '/auth/login', { body: { email: 'ALICE@example.com', password: alice.password } });
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
});

test('protected routes require a valid token', async () => {
  assert.equal((await call('GET', '/tasks')).status, 401);
  assert.equal((await call('GET', '/tasks', { token: 'not-a-jwt' })).status, 401);
  const me = await call('GET', '/auth/me', { token: tokens.alice });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.name, alice.name);
});

test('task CRUD with validation', async () => {
  assert.equal((await call('POST', '/tasks', { token: tokens.alice, body: { title: '   ' } })).status, 400);
  assert.equal((await call('POST', '/tasks', { token: tokens.alice, body: { title: 'x', priority: 'Urgent' } })).status, 400);

  const created = await call('POST', '/tasks', {
    token: tokens.alice,
    body: { title: '  Ship v1  ', priority: 'High', dueDate: '2026-12-31', user: '000000000000000000000000' },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.title, 'Ship v1');
  assert.equal(created.body.status, 'todo');
  assert.equal(created.body.completedAt, null);
  assert.equal(created.body.dueDate, '2026-12-31T00:00:00.000Z');
  aliceTaskId = created.body._id;

  const done = await call('PATCH', `/tasks/${aliceTaskId}`, { token: tokens.alice, body: { status: 'done', completedAt: '2000-01-01' } });
  assert.equal(done.status, 200);
  assert.equal(done.body.status, 'done');
  assert.ok(Date.now() - Date.parse(done.body.completedAt) < 60_000); // set by the server, client value ignored
  assert.equal(done.body.priority, 'High'); // partial update keeps other fields

  const reopened = await call('PATCH', `/tasks/${aliceTaskId}`, { token: tokens.alice, body: { status: 'doing' } });
  assert.equal(reopened.body.completedAt, null);
  assert.equal((await call('PATCH', `/tasks/${aliceTaskId}`, { token: tokens.alice, body: { status: 'later' } })).status, 400);

  assert.equal((await call('PATCH', '/tasks/not-an-id', { token: tokens.alice, body: {} })).status, 400);
});

test("users cannot see or change each other's tasks", async () => {
  assert.deepEqual((await call('GET', '/tasks', { token: tokens.bob })).body, []);
  assert.equal((await call('PATCH', `/tasks/${aliceTaskId}`, { token: tokens.bob, body: { title: 'pwned' } })).status, 404);
  assert.equal((await call('DELETE', `/tasks/${aliceTaskId}`, { token: tokens.bob })).status, 404);

  const aliceTasks = (await call('GET', '/tasks', { token: tokens.alice })).body;
  assert.equal(aliceTasks.length, 1);
  assert.equal(aliceTasks[0].title, 'Ship v1');
});

test('owner can delete their task', async () => {
  assert.equal((await call('DELETE', `/tasks/${aliceTaskId}`, { token: tokens.alice })).status, 200);
  assert.deepEqual((await call('GET', '/tasks', { token: tokens.alice })).body, []);
});

test('tags are normalised and subtasks are validated', async () => {
  const res = await call('POST', '/tasks', {
    token: tokens.alice,
    body: { title: 'Tagged', tags: ['#Design Review', 'design-review', ' urgent ', ''], subtasks: [{ title: ' Draft ' }, { title: 'Send', done: true }] },
  });
  assert.equal(res.status, 201);
  assert.deepEqual(res.body.tags, ['design-review', 'urgent']);
  assert.deepEqual(res.body.subtasks.map((s) => [s.title, s.done]), [['Draft', false], ['Send', true]]);

  assert.equal((await call('POST', '/tasks', { token: tokens.alice, body: { title: 'x', subtasks: [{ title: ' ' }] } })).status, 400);
  assert.equal((await call('POST', '/tasks', { token: tokens.alice, body: { title: 'x', tags: [{ $gt: '' }] } })).status, 400);
  assert.equal((await call('POST', '/tasks', { token: tokens.alice, body: { title: 'x', tags: Array.from({ length: 11 }, (_, i) => `t${i}`) } })).status, 400);
  await call('DELETE', `/tasks/${res.body._id}`, { token: tokens.alice });
});

test('projects are private, unique per user, and deleting one keeps its tasks', async () => {
  const work = await call('POST', '/projects', { token: tokens.alice, body: { name: ' Work ', color: 'blue' } });
  assert.equal(work.status, 201);
  assert.equal(work.body.name, 'Work');
  assert.equal((await call('POST', '/projects', { token: tokens.alice, body: { name: 'work' } })).status, 409);
  assert.equal((await call('POST', '/projects', { token: tokens.alice, body: { name: 'x', color: 'neon' } })).status, 400);
  assert.equal((await call('POST', '/projects', { token: tokens.bob, body: { name: 'Work' } })).status, 201); // same name, other user

  // Bob can neither see, edit, delete nor file tasks into Alice's project.
  assert.equal((await call('GET', '/projects', { token: tokens.bob })).body.length, 1);
  assert.equal((await call('PATCH', `/projects/${work.body._id}`, { token: tokens.bob, body: { name: 'Mine' } })).status, 404);
  assert.equal((await call('DELETE', `/projects/${work.body._id}`, { token: tokens.bob })).status, 404);
  assert.equal((await call('POST', '/tasks', { token: tokens.bob, body: { title: 'sneaky', project: work.body._id } })).status, 400);

  const task = await call('POST', '/tasks', { token: tokens.alice, body: { title: 'Filed', project: work.body._id } });
  assert.equal(task.body.project, work.body._id);

  const renamed = await call('PATCH', `/projects/${work.body._id}`, { token: tokens.alice, body: { name: 'Client work' } });
  assert.equal(renamed.body.name, 'Client work');

  assert.equal((await call('DELETE', `/projects/${work.body._id}`, { token: tokens.alice })).status, 200);
  const kept = (await call('GET', '/tasks', { token: tokens.alice })).body.find((t) => t._id === task.body._id);
  assert.equal(kept.project, null);
  await call('DELETE', `/tasks/${task.body._id}`, { token: tokens.alice });
});

test('changing the password signs out older tokens', async () => {
  const oldToken = tokens.alice;
  assert.equal((await call('PATCH', '/auth/password', { token: oldToken, body: { currentPassword: 'nope-nope', newPassword: 'new-pass-123' } })).status, 400);
  assert.equal((await call('PATCH', '/auth/password', { token: oldToken, body: { currentPassword: alice.password, newPassword: 'short' } })).status, 400);

  await new Promise((r) => setTimeout(r, 1100)); // let the new token's whole-second iat move past the old one
  const res = await call('PATCH', '/auth/password', { token: oldToken, body: { currentPassword: alice.password, newPassword: 'new-pass-123' } });
  assert.equal(res.status, 200);
  tokens.alice = res.body.token;

  assert.equal((await call('GET', '/auth/me', { token: oldToken })).status, 401);
  assert.equal((await call('GET', '/auth/me', { token: tokens.alice })).status, 200);
  assert.equal((await call('POST', '/auth/login', { body: { email: alice.email, password: 'new-pass-123' } })).status, 200);

  const renamed = await call('PATCH', '/auth/me', { token: tokens.alice, body: { name: '  Alice Smith ' } });
  assert.equal(renamed.body.user.name, 'Alice Smith');
  assert.equal(renamed.body.user.passwordChangedAt, undefined);
});

test('deleting the account needs the password and removes everything', async () => {
  await call('POST', '/projects', { token: tokens.bob, body: { name: 'Home' } });
  await call('POST', '/tasks', { token: tokens.bob, body: { title: 'Bob task' } });

  assert.equal((await call('DELETE', '/auth/me', { token: tokens.bob, body: { password: 'wrong-one' } })).status, 400);
  assert.equal((await call('DELETE', '/auth/me', { token: tokens.bob, body: { password: bob.password } })).status, 200);
  assert.equal((await call('GET', '/auth/me', { token: tokens.bob })).status, 401);

  await mongoose.connect(MONGO_URI);
  const bobId = new mongoose.Types.ObjectId(JSON.parse(atob(tokens.bob.split('.')[1])).id);
  assert.equal(await mongoose.connection.collection('tasks').countDocuments({ user: bobId }), 0);
  assert.equal(await mongoose.connection.collection('projects').countDocuments({ user: bobId }), 0);
  await mongoose.disconnect();
});

test('tasks saved before statuses existed are upgraded at startup', async () => {
  await mongoose.connect(MONGO_URI);
  const legacy = await mongoose.connection.collection('tasks').findOne({ _id: legacyId });
  await mongoose.disconnect();
  assert.equal(legacy.status, 'done');
  assert.equal(legacy.completed, undefined);
  assert.equal(legacy.completedAt.toISOString(), '2026-01-05T00:00:00.000Z');
});

test('/api lists the endpoints and / serves the explorer page', async () => {
  const { status, body } = await call('GET', '');
  assert.equal(status, 200);
  assert.ok(body.endpoints.some((e) => e.method === 'POST' && e.path === '/api/tasks'));

  const page = await fetch(`http://localhost:${PORT}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.match(await page.text(), /TaskFlow API/);
});
