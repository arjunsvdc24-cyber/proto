// apps/web/src/admin/AdminLayout.tsx
// Shell for the admin section. Renders a top header + the AdminNav
// sidebar + the page body. Wraps everything in <AdminGuard>.

import { Outlet, Link } from 'react-router-dom';
import { AdminGuard } from './AdminGuard';
import { AdminNav } from './AdminNav';

export function AdminLayout() {
  return (
    <AdminGuard>
      <div className="flex h-full bg-ink-50">
        <aside className="w-60 border-r border-ink-200 bg-white flex flex-col">
          <div className="px-4 py-4 border-b border-ink-200">
            <div className="text-lg font-semibold text-ink-900">DreamClerk Admin</div>
            <div className="text-xs text-ink-500">Platform operations</div>
          </div>
          <AdminNav />
          <div className="p-3 border-t border-ink-200 text-xs text-ink-500">
            <Link to="/" className="hover:underline">← Back to student app</Link>
          </div>
        </aside>
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </AdminGuard>
  );
}