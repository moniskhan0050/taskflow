import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ProtectedRoute, { GuestRoute } from './components/ProtectedRoute';
import AppShell from './components/AppShell';
import Login from './pages/Login';
import Signup from './pages/Signup';
import TasksPage from './pages/TasksPage';
import CalendarPage from './pages/CalendarPage';
import InsightsPage from './pages/InsightsPage';
import SettingsPage from './pages/SettingsPage';

// A fresh page per project or tag, so search and filters don't carry over between lists.
function KeyedTasksPage({ view, param }) {
  const params = useParams();
  return <TasksPage key={params[param]} view={view} />;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            {['all', 'today', 'upcoming', 'overdue'].map((view) => (
              <Route key={view} path={view === 'all' ? '/tasks' : `/${view}`} element={<TasksPage key={view} view={view} />} />
            ))}
            <Route path="/projects/:projectId" element={<KeyedTasksPage view="project" param="projectId" />} />
            <Route path="/tags/:tag" element={<KeyedTasksPage view="tag" param="tag" />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/tasks" replace />} />
      </Routes>
      <Toaster
        position="bottom-center"
        toastOptions={{
          // CSS variables keep toasts in sync with the active theme.
          style: {
            background: 'var(--color-raised)',
            color: 'var(--color-ink)',
            border: '1px solid var(--color-line-strong)',
            borderRadius: '10px',
            fontSize: '13px',
            padding: '8px 12px',
            boxShadow: '0 8px 24px rgb(0 0 0 / 0.16)',
          },
          success: { iconTheme: { primary: 'var(--color-accent)', secondary: 'var(--color-on-accent)' } },
          error: { iconTheme: { primary: 'var(--color-negative)', secondary: '#fff' } },
        }}
      />
    </>
  );
}
