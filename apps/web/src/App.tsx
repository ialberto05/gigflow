import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation
} from 'react-router';
import { api } from './api';
import { useCurrentUser } from './auth';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Privacy } from './pages/Privacy';
import { Expenses, Mileage, Shifts } from './pages/Records';
import { Settings } from './pages/Settings';
import { Taxes } from './pages/Taxes';

const NAV = [
  ['/', 'Dashboard'],
  ['/shifts', 'Shifts'],
  ['/expenses', 'Expenses'],
  ['/mileage', 'Mileage'],
  ['/taxes', 'Taxes'],
  ['/settings', 'Settings']
] as const;

function Layout() {
  const { data: user } = useCurrentUser();
  const queryClient = useQueryClient();
  const { search } = useLocation();
  const range = new URLSearchParams(search).get('range');
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(['me'], null);
    }
  });
  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <span className="wordmark">
          <img src="/favicon.svg" alt="" width={24} height={24} /> GigFlow
        </span>
        <nav aria-label="Main">
          {NAV.map(([to, label]) => (
            <NavLink
              key={to}
              to={
                range && to !== '/taxes' && to !== '/settings'
                  ? `${to}?range=${range}`
                  : to
              }
              end={to === '/'}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <span className="account">
          {user?.isDemo && <span className="tag tag-demo">Demo</span>}
          <button
            type="button"
            className="link-button"
            onClick={() => logout.mutate()}
          >
            Sign out
          </button>
        </span>
      </header>
      <main id="main" className="page">
        <Outlet />
      </main>
      <footer className="footer">
        GigFlow · estimates for planning, not tax advice · based on Money
        Tracker by Anatoliy Yastreb (MIT) · <Link to="/privacy">Privacy</Link>
      </footer>
    </div>
  );
}

function RequireUser() {
  const { data: user, isPending, error } = useCurrentUser();
  if (isPending) return <p className="muted page">Loading…</p>;
  if (error)
    return (
      <p className="error-banner page">
        Can’t reach the GigFlow server. Try again in a moment.
      </p>
    );
  return user ? <Layout /> : <Navigate to="/login" replace />;
}

function RedirectIfSignedIn() {
  const { data: user, isPending } = useCurrentUser();
  if (isPending) return null;
  return user ? <Navigate to="/" replace /> : <Login />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<RedirectIfSignedIn />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route element={<RequireUser />}>
        <Route index element={<Dashboard />} />
        <Route path="shifts" element={<Shifts />} />
        <Route path="expenses" element={<Expenses />} />
        <Route path="mileage" element={<Mileage />} />
        <Route path="taxes" element={<Taxes />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
