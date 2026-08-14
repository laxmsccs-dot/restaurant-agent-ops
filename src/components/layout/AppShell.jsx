import { NavLink, Outlet } from 'react-router-dom';
import { useRole } from '../../auth/RoleContext.jsx';
import { ROLES, ROLE_LABELS } from '../../auth/roles.js';
import { getOrdersStorageMode } from '../../services/orderService.js';

const links = [
  { to: '/', label: 'Home', testId: 'nav-home' },
  { to: '/menu', label: 'Menu', testId: 'nav-menu' },
  { to: '/orders', label: 'Orders', testId: 'nav-orders' },
  { to: '/billing', label: 'Billing', testId: 'nav-billing' },
  { to: '/stock', label: 'Stock', testId: 'nav-stock' },
  { to: '/chat', label: 'Agents', testId: 'nav-chat' },
  { to: '/insights', label: 'Insights', testId: 'nav-insights' },
];

export default function AppShell() {
  const { role, setRole } = useRole();

  return (
    <div
      data-testid="app-shell"
      data-storage-mode={getOrdersStorageMode()}
      className="min-h-screen flex flex-col"
    >
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p
              data-testid="app-title"
              className="text-lg font-semibold tracking-tight text-teal-800"
            >
              Restaurant Agent Ops
            </p>
            <p className="text-xs text-slate-500">Week 1 · Multi-agent learning project</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-medium">Role</span>
              <select
                data-testid="role-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800"
              >
                {Object.values(ROLES).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </label>
            <nav data-testid="main-nav" className="flex flex-wrap gap-1">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  data-testid={link.testId}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-2 text-sm font-medium ${
                      isActive
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
