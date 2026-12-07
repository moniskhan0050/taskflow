import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import { migrateLegacyTasks } from './models/Task.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { endpoints } from './docs/endpoints.js';

dotenv.config({ quiet: true });
// MONGODB_URI is the name Vercel's MongoDB Atlas integration sets; `|| ''` because process.env turns undefined into "undefined"
process.env.MONGO_URI ||= process.env.MONGODB_URI || '';

for (const key of ['MONGO_URI', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable ${key}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '10kb' }));

// One line per request in the terminal, e.g. "POST /api/auth/login 200 84ms" (never logs bodies or tokens).
app.use((req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Math.round(performance.now() - start)}ms`);
  });
  next();
});

// The API explorer (public/index.html) at /: served here locally, and by Vercel's CDN when deployed.
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));
app.get('/api', (req, res) =>
  res.json({ name: 'TaskFlow API', status: 'ok', app: process.env.CLIENT_URL || 'http://localhost:5173', endpoints }),
);
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/projects', projectRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

await connectDB();
const { modifiedCount } = await migrateLegacyTasks();
if (modifiedCount) console.log(`Upgraded ${modifiedCount} older task(s) to the status field`);
// On Vercel the platform serves the exported app; everywhere else we listen on PORT.
if (!process.env.VERCEL) {
  app.listen(PORT, (err) => {
    if (err) throw err;
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`API explorer: open http://localhost:${PORT} in a browser`);
  });
}

export default app;
