// Route table. ProtectedRoute redirects to /login when not signed in and wraps
// pages in the sidebar layout; adminOnly routes also hide pages from Members
// (UI only; the backend enforces permissions too).
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Notes from './pages/Notes.jsx';
import Team from './pages/Team.jsx';
import Billing from './pages/Billing.jsx';
import Admin from './pages/Admin.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import { SkeletonRows } from './components/Skeleton.jsx';

function ProtectedRoute({ children, adminOnly, platformAdminOnly }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="app-loading"><SkeletonRows rows={5} /></div>;
  if (!user) return <Navigate to="/login" replace />;
  // Admin-created account still on its temporary password: nothing else is usable.
  if (user.mustChangePassword) return <Navigate to="/set-password" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  // Platform admin pages: hidden for everyone else (the backend enforces this too).
  if (platformAdminOnly && !user.isPlatformAdmin) return <Navigate to="/" replace />;
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="content">{children}</main>
    </div>
  );
}

// The forced "set a new password" page (no sidebar). Once the password is changed
// the user is sent on to the app.
function SetPassword() {
  const { user, loading } = useAuth();
  if (loading) return <div className="app-loading"><SkeletonRows rows={5} /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to="/" replace />;
  return <ChangePassword forced />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/set-password" element={<SetPassword />} />
      <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><Notes /></ProtectedRoute>} />
      <Route path="/team" element={<ProtectedRoute adminOnly><Team /></ProtectedRoute>} />
      <Route path="/billing" element={<ProtectedRoute adminOnly><Billing /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute platformAdminOnly><Admin /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
