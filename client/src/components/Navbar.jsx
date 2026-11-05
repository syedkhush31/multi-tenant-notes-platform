// Top bar. Team and Billing links only show for Admins.
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  return (
    <nav className="navbar">
      <strong>Notes Platform</strong>
      <div className="nav-links">
        {user ? (
          <>
            <Link to="/">Notes</Link>
            {user.role === 'admin' && <Link to="/team">Team</Link>}
            {user.role === 'admin' && <Link to="/billing">Billing</Link>}
            <span>{user.name} ({user.role})</span>
            <button onClick={logout}>Log out</button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/signup">Sign up</Link>
          </>
        )}
      </div>
    </nav>
  );
}
