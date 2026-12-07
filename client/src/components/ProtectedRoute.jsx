import { Navigate, Outlet } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function FullPageLoader() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center">
      <LoaderCircle className="size-5 animate-spin text-ink-3" aria-hidden />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

// Signed-in users only; everyone else goes to /login.
export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

// Signed-out users only (login/signup); signed-in users go to their tasks.
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  return user ? <Navigate to="/tasks" replace /> : <Outlet />;
}
