// apps/web/src/admin/AdminNav.tsx
import { NavLink } from 'react-router-dom';
import { clsx } from 'clsx';
import { Users, Building2 } from 'lucide-react';

const items = [
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
];

export function AdminNav() {
  return (
    <nav className="flex-1 p-2 space-y-1">
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          className={({ isActive }) =>
            clsx(
              'flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors',
              isActive
                ? 'bg-ink-900 text-white font-medium'
                : 'text-ink-700 hover:bg-ink-100',
            )
          }
        >
          <it.icon className="h-4 w-4" />
          {it.label}
        </NavLink>
      ))}
    </nav>
  );
}