// apps/web/src/admin/AdminUsersPage.tsx
// Admin user directory. Search by email substring, filter by role, then
// toggle role (admin / student) and profile.isPublic per row. Powers the
// 10.5.5 (VaultX investor crisis) and 10.5.7 (interview) "switch the
// user's role to admin / flip their portfolio public" flows.

import { useEffect, useState } from 'react';
import { useAuth } from '../auth/auth-context';
import { CheckCircle2, Loader2, RefreshCcw } from 'lucide-react';

interface AdminUserRow {
  id: string;
  email: string;
  name: string | null;
  role: 'admin' | 'student' | string;
  roles: string[];
  isPublic: boolean | null;
  skills: string[] | null;
  createdAt: string;
}

export function AdminUsersPage() {
  const { apiFetch } = useAuth();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'student'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (email) params.set('email', email);
      if (roleFilter !== 'all') params.set('role', roleFilter);
      params.set('limit', '100');
      const r = await apiFetch(`/admin/users?${params.toString()}`);
      if (!r.ok) {
        const t = await r.text();
        throw new Error(t || `HTTP ${r.status}`);
      }
      const data = (await r.json()) as { users: any[] };
      setUsers(
        data.users.map((u) => ({
          id: u.id,
          email: u.email,
          name: u.name,
          role: u.role,
          roles: u.roles,
          isPublic: u.profile?.isPublic ?? null,
          skills: u.profile?.skills ?? [],
          createdAt: u.createdAt,
        })),
      );
    } catch (e: any) {
      setError(e.message ?? 'failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter]);

  async function patchUser(id: string, body: { role?: 'admin' | 'student'; isPublic?: boolean }) {
    setBusyId(id);
    try {
      const r = await apiFetch(`/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const t = await r.text();
        throw new Error(t || `HTTP ${r.status}`);
      }
      const data = (await r.json()) as { user: { id: string; role: string; profile: { isPublic: boolean } | null } };
      setUsers((cur) =>
        cur.map((u) =>
          u.id === id
            ? {
                ...u,
                role: data.user.role,
                isPublic: data.user.profile?.isPublic ?? u.isPublic,
              }
            : u,
        ),
      );
    } catch (e: any) {
      setError(e.message ?? 'patch failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Users</h1>
        <button
          onClick={() => void load()}
          className="px-3 py-1.5 rounded-md border border-ink-200 bg-white text-sm hover:bg-ink-100 flex items-center gap-2"
        >
          <RefreshCcw className="h-4 w-4" /> Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void load(); }}
          placeholder="Filter by email…"
          className="px-3 py-2 rounded-md border border-ink-200 text-sm w-64"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | 'admin' | 'student')}
          className="px-3 py-2 rounded-md border border-ink-200 text-sm bg-white"
        >
          <option value="all">All roles</option>
          <option value="admin">Admin</option>
          <option value="student">Student</option>
        </select>
        <button
          onClick={() => void load()}
          className="px-3 py-2 rounded-md bg-ink-900 text-white text-sm hover:bg-ink-800"
        >
          Apply
        </button>
      </div>

      {error && <div className="mb-3 p-3 rounded-md bg-ink-100 text-sm text-ink-700">{error}</div>}

      {loading ? (
        <div className="text-ink-400 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-ink-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink-500 border-b border-ink-200">
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Keycloak roles</th>
                <th className="px-3 py-2 font-medium">Portfolio</th>
                <th className="px-3 py-2 font-medium">Created</th>
                <th className="px-3 py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-ink-400">No users match this filter.</td>
                </tr>
              )}
              {users.map((u) => (
                <tr key={u.id} className="border-b border-ink-100 last:border-0">
                  <td className="px-3 py-2">
                    <div className="font-medium">{u.name || '—'}</div>
                    <div className="text-xs text-ink-500">{u.email}</div>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={u.role}
                      onChange={(e) => void patchUser(u.id, { role: e.target.value as 'admin' | 'student' })}
                      disabled={busyId === u.id}
                      className="px-2 py-1 rounded-md border border-ink-200 text-xs bg-white"
                    >
                      <option value="student">student</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="px-3 py-2 text-xs text-ink-500">
                    {u.roles.length ? u.roles.join(', ') : '—'}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {u.isPublic == null ? (
                      <span className="text-ink-400">no profile</span>
                    ) : u.isPublic ? (
                      <span className="inline-flex items-center gap-1 text-ink-900"><CheckCircle2 className="h-3 w-3" /> public</span>
                    ) : (
                      <span className="text-ink-500">private</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs text-ink-500">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => void patchUser(u.id, { isPublic: !(u.isPublic ?? false) })}
                      disabled={busyId === u.id}
                      className="px-2 py-1 rounded-md border border-ink-200 text-xs hover:bg-ink-100"
                    >
                      {u.isPublic ? 'Make private' : 'Make public'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}