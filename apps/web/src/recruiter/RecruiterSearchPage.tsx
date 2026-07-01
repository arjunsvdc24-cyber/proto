// apps/web/src/recruiter/RecruiterSearchPage.tsx
// Public search across opt-in candidates. Backed by GET /recruiters/search.
// No auth required. Click a row to open the candidate detail page
// (/recruiter/candidate/:userId), which 302-redirects to the canonical
// /portfolio/:userId payload so we keep one source of truth.

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Loader2, Award } from 'lucide-react';
import { getApiBase } from '../lib/api-base';

const API_BASE = getApiBase();

interface ResultRow {
  id: string;
  name: string;
  education: string | null;
  skills: string[];
  trackPreferences: string[];
  latestCert: {
    tier: string;
    track: string;
    level: string;
    company: string;
    issuedAt: string;
  } | null;
  score: number;
}

const TRACK_OPTIONS = [
  { slug: 'backend', label: 'Backend' },
  { slug: 'frontend', label: 'Frontend' },
  { slug: 'fullstack', label: 'Full Stack' },
  { slug: 'ai-ml', label: 'AI / ML' },
  { slug: 'data', label: 'Data' },
  { slug: 'devops', label: 'DevOps' },
  { slug: 'security', label: 'Security' },
  { slug: 'design', label: 'Design' },
  { slug: 'product', label: 'Product' },
  { slug: 'content', label: 'Content' },
  { slug: 'marketing', label: 'Marketing' },
  { slug: 'consulting', label: 'Consulting' },
  { slug: 'finance', label: 'Finance' },
  { slug: 'hr', label: 'HR' },
  { slug: 'support', label: 'Support' },
];

const TIER_BADGE: Record<string, string> = {
  distinction: 'bg-ink-900 text-white',
  merit: 'bg-ink-200 text-ink-900',
  pass: 'bg-ink-100 text-ink-700',
};

export function RecruiterSearchPage() {
  const [params, setParams] = useSearchParams();
  const [results, setResults] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skill, setSkill] = useState(params.get('skill') ?? '');
  const [track, setTrack] = useState(params.get('track') ?? '');
  const [tier, setTier] = useState(params.get('tier') ?? '');

  async function run() {
    setLoading(true);
    setError(null);
    const q = new URLSearchParams();
    if (skill) q.set('skill', skill);
    if (track) q.set('track', track);
    if (tier) q.set('tier', tier);
    setParams(q);
    try {
      const r = await fetch(`${API_BASE}/api/recruiters/search?${q.toString()}`);
      if (!r.ok) {
        const t = await r.text();
        throw new Error(t || `HTTP ${r.status}`);
      }
      const data = (await r.json()) as { results: ResultRow[]; count: number };
      setResults(data.results);
    } catch (e: any) {
      setError(e.message ?? 'failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Run once on mount with whatever the URL params hold.
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-6 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold mb-1">Find candidates</h1>
        <p className="text-sm text-ink-500">
          Search across opt-in candidates. Higher score = stronger signal on the filters you used.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2 mb-4 p-3 rounded-lg border border-ink-200 bg-white">
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs text-ink-500 mb-1">Skill contains</label>
          <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-ink-200">
            <Search className="h-4 w-4 text-ink-400" />
            <input
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void run(); }}
              placeholder="e.g. React, Python, PostgreSQL"
              className="flex-1 outline-none text-sm bg-transparent"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-ink-500 mb-1">Track</label>
          <select
            value={track}
            onChange={(e) => setTrack(e.target.value)}
            className="px-3 py-2 rounded-md border border-ink-200 text-sm bg-white"
          >
            <option value="">Any</option>
            {TRACK_OPTIONS.map((t) => (
              <option key={t.slug} value={t.slug}>{t.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-ink-500 mb-1">Min cert tier</label>
          <select
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            className="px-3 py-2 rounded-md border border-ink-200 text-sm bg-white"
          >
            <option value="">Any</option>
            <option value="pass">Pass</option>
            <option value="merit">Merit</option>
            <option value="distinction">Distinction</option>
          </select>
        </div>
        <button
          onClick={() => void run()}
          className="px-4 py-2 rounded-md bg-ink-900 text-white text-sm hover:bg-ink-800"
        >
          Search
        </button>
      </div>

      {error && <div className="mb-3 p-3 rounded-md bg-ink-100 text-sm text-ink-700">{error}</div>}

      {loading ? (
        <div className="text-ink-400 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Searching…</div>
      ) : results.length === 0 ? (
        <div className="text-ink-400 text-sm">No candidates match your filters yet.</div>
      ) : (
        <div className="space-y-2">
          {results.map((c) => (
            <Link
              key={c.id}
              to={`/recruiter/candidate/${c.id}`}
              className="block p-4 rounded-lg border border-ink-200 bg-white hover:border-ink-400 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{c.name || 'Anonymous candidate'}</div>
                  {c.education && <div className="text-xs text-ink-500 mt-0.5">{c.education}</div>}
                  <div className="flex flex-wrap gap-1 mt-2">
                    {c.skills.slice(0, 8).map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded-full bg-ink-100 text-xs text-ink-700">{s}</span>
                    ))}
                    {c.skills.length > 8 && (
                      <span className="text-xs text-ink-400">+{c.skills.length - 8} more</span>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-2xl font-semibold text-ink-900">{c.score}</div>
                  <div className="text-xs text-ink-400">score</div>
                </div>
              </div>
              {c.latestCert && (
                <div className="mt-3 pt-3 border-t border-ink-100 flex items-center gap-2 text-xs">
                  <Award className="h-3 w-3 text-ink-500" />
                  <span className={`px-1.5 py-0.5 rounded ${TIER_BADGE[c.latestCert.tier] ?? 'bg-ink-100'}`}>
                    {c.latestCert.tier}
                  </span>
                  <span className="text-ink-700">{c.latestCert.track} · {c.latestCert.level}</span>
                  <span className="text-ink-400">@ {c.latestCert.company}</span>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}