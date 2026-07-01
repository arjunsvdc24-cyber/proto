// apps/web/src/pages/BrowsePage.tsx
// Lists all seeded (live) companies. Hits GET /companies. Click a card → /role/:slug.
// Terminal-native: each company is a terminal-window card with status dots,
// domain tag, and `$ cd /companies/<slug>` action prompt.
//
// W4.9 — all 8 companies are live and Standards Map compliant.

import { useEffect, useState } from 'react';
import { useAuth } from '../auth/auth-context';
import { Link } from 'react-router-dom';

interface Company {
  id: string;
  slug: string;
  name: string;
  domain: string;
  tagline: string;
  description: string;
  culture: string;
  voice: string;
  openRoles: number;
  mnemonicMirrors?: string[];
}

export function BrowsePage() {
  const { apiFetch, user, loading } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (loading) return;
    // /companies is public (browse is the landing-list page — it must
    // work whether or not the visitor has signed in yet).
    (async () => {
      try {
        const res = await apiFetch('/companies');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { companies: Company[] };
        setCompanies(data.companies);
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'failed');
      } finally {
        setFetching(false);
      }
    })();
  }, [apiFetch, user, loading]);

  if (loading) return <div className="p-8 text-ink-500 font-mono">$ loading session…</div>;
  if (fetching) return <div className="p-8 text-ink-500 font-mono">$ loading companies…</div>;
  if (err) return <div className="p-8 text-ink-900 font-mono">$ error: {err}</div>;

  return (
    <div className="p-6 max-w-5xl mx-auto font-mono">
      <div className="cmd-label mb-2">$ ls /companies/ --detail</div>
      <h1 className="text-2xl font-bold mb-1">Browse open roles</h1>
      <p className="text-xs text-ink-500 mb-6">
        {user ? (
          <>Filter by company, track, or seniority. Each listing reads like a real JD.</>
        ) : (
          <>Eight mock employers are live. <Link to="/login" className="underline hover:text-ink-900">$ login</Link> to apply — or keep browsing.</>
        )}
      </p>
      {companies.length === 0 ? (
        <div className="card text-xs text-ink-500 font-mono">$ no companies seeded yet.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {companies.map((c) => (
            <Link
              key={c.id}
              to={`/role/${c.slug}`}
              className="terminal-window hover:border-ink-900 transition-colors group block"
            >
              <div className="terminal-header">
                <div className="flex items-center gap-2">
                  <span>●</span>
                  <span>●</span>
                  <span>●</span>
                  <span className="ml-2">~/companies/{c.slug}</span>
                </div>
                <div className="text-ink-500 text-[10px]">{c.openRoles} open</div>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold group-hover:underline truncate">{c.name}</h2>
                    <p className="text-[10px] text-ink-500 uppercase tracking-wider">{c.domain}</p>
                  </div>
                  {c.openRoles > 0 && (
                    <span className="dot-ok whitespace-nowrap">
                      <span>●</span>
                      {c.openRoles} roles
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-ink-700">{c.tagline}</p>
                <p className="mt-2 text-xs text-ink-500 line-clamp-3">{c.description}</p>
                {c.mnemonicMirrors && c.mnemonicMirrors.length > 0 && (
                  <p className="mt-2 text-[10px] uppercase tracking-wide text-ink-400 font-mono">
                    mirrors: {c.mnemonicMirrors.join(', ')}
                  </p>
                )}
                <div className="mt-3 text-[10px] text-ink-500 font-mono">
                  $ cd /companies/{c.slug} <span className="text-ink-300">↵</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}