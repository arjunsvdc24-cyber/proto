// apps/web/src/admin/AdminCompaniesPage.tsx
// List ALL companies (published or not) and toggle isPublished per row.
// Used in 10.5.1 (VaultX drop-in) to flip VaultX from "QUARANTINE" to
// "published" once it clears the gates.

import { useEffect, useState } from 'react';
import { useAuth } from '../auth/auth-context';
import { Loader2, RefreshCcw, Eye, EyeOff } from 'lucide-react';

interface CompanyRow {
  id: string;
  slug: string;
  name: string;
  domain: string;
  isPublished: boolean;
  trackCount: number;
}

export function AdminCompaniesPage() {
  const { apiFetch } = useAuth();
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busySlug, setBusySlug] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const r = await apiFetch('/admin/companies');
      if (!r.ok) {
        const t = await r.text();
        throw new Error(t || `HTTP ${r.status}`);
      }
      const data = (await r.json()) as { companies: any[] };
      setCompanies(
        data.companies.map((c) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          domain: c.domain,
          isPublished: c.isPublished,
          trackCount: c._count?.tracks ?? 0,
        })),
      );
    } catch (e: any) {
      setError(e.message ?? 'failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function toggle(slug: string, next: boolean) {
    setBusySlug(slug);
    try {
      const r = await apiFetch(`/admin/companies/${slug}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: next }),
      });
      if (!r.ok) {
        const t = await r.text();
        throw new Error(t || `HTTP ${r.status}`);
      }
      setCompanies((cur) =>
        cur.map((c) => (c.slug === slug ? { ...c, isPublished: next } : c)),
      );
    } catch (e: any) {
      setError(e.message ?? 'patch failed');
    } finally {
      setBusySlug(null);
    }
  }

  return (
    <div className="p-6 max-w-5xl">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Companies</h1>
          <p className="text-sm text-ink-500">
            Unpublished companies are kept in QUARANTINE — visible to admins only, not to students.
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="px-3 py-1.5 rounded-md border border-ink-200 bg-white text-sm hover:bg-ink-100 flex items-center gap-2"
        >
          <RefreshCcw className="h-4 w-4" /> Refresh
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
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Slug</th>
                <th className="px-3 py-2 font-medium">Domain</th>
                <th className="px-3 py-2 font-medium">Tracks</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.id} className="border-b border-ink-100 last:border-0">
                  <td className="px-3 py-2 font-medium">{c.name}</td>
                  <td className="px-3 py-2 text-xs text-ink-500 font-mono">{c.slug}</td>
                  <td className="px-3 py-2 text-xs">{c.domain}</td>
                  <td className="px-3 py-2 text-xs">{c.trackCount}</td>
                  <td className="px-3 py-2 text-xs">
                    {c.isPublished ? (
                      <span className="inline-flex items-center gap-1 text-ink-900"><Eye className="h-3 w-3" /> published</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-ink-500"><EyeOff className="h-3 w-3" /> QUARANTINE</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => void toggle(c.slug, !c.isPublished)}
                      disabled={busySlug === c.slug}
                      className="px-2 py-1 rounded-md border border-ink-200 text-xs hover:bg-ink-100"
                    >
                      {c.isPublished ? 'Unpublish' : 'Publish'}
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