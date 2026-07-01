// apps/web/src/admin/AdminGuard.tsx
// Route guard: lets the request through only if the signed-in user's
// `roles` array contains "admin" (Keycloak realm role, set by the
// /admin/* API gate too). Falls back to a friendly 403 panel otherwise.

import type { ReactNode } from 'react';
import { useAuth } from '../auth/auth-context';
import { ShieldOff } from 'lucide-react';

export function AdminGuard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="p-8 text-ink-400">Checking access…</div>
    );
  }
  if (!user) {
    return (
      <div className="p-8 text-ink-400">You need to sign in first.</div>
    );
  }
  if (!user.roles.includes('admin')) {
    return (
      <div className="p-8 max-w-md">
        <div className="flex items-center gap-3 mb-3">
          <ShieldOff className="h-6 w-6 text-ink-600" />
          <h1 className="text-xl font-semibold">Admin only</h1>
        </div>
        <p className="text-sm text-ink-500">
          Your account ({user.email}) does not have the <code>admin</code> realm role.
          Ask the platform owner to grant it in Keycloak.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}