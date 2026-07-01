// apps/web/src/pages/RoleDetailPage.tsx
// Reads :slug = company slug, then lists the company's open roles (tracks
// with a level selector) and a JD-style description per role.
// The Apply button creates an Application and routes the user to the
// recruiter interview.

import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';

interface SeniorityLevel {
  id: string;
  name: string;
  ordinal: number;
}

interface Track {
  id: string;
  slug: string;
  name: string;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
  techStack: string[];
  seniorityLevels: SeniorityLevel[];
}

interface CompanyWiki {
  id: string;
  title: string;
  bodyMarkdown: string;
  category: string;
}

interface CompanyDetail {
  company: {
    id: string;
    slug: string;
    name: string;
    domain: string;
    tagline: string | null;
    description: string | null;
    culture: string | null;
    voice: string;
    techStack: string[];
    tracks: Track[];
    wikiPages: CompanyWiki[];
  };
}

export function RoleDetailPage() {
  const { slug } = useParams();
  const { apiFetch, user } = useAuth();
  const nav = useNavigate();

  const [data, setData] = useState<CompanyDetail['company'] | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!slug) return;
      const r = await apiFetch(`/companies/${slug}`);
      if (r.ok) {
        const d = (await r.json()) as CompanyDetail;
        setData(d.company);
        if (d.company.tracks[0]) {
          setSelectedTrack(d.company.tracks[0].id);
          setSelectedLevel(d.company.tracks[0].seniorityLevels[0]?.id ?? null);
        }
      }
    })();
  }, [slug, apiFetch]);

  async function apply() {
    if (!user) {
      nav('/login');
      return;
    }
    if (!selectedTrack || !selectedLevel) return;
    setApplying(true);
    setErr(null);
    try {
      const r = await apiFetch('/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackId: selectedTrack, levelId: selectedLevel }),
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        setErr(j.error ?? `Apply failed (${r.status})`);
        setApplying(false);
        return;
      }
      const { application } = (await r.json()) as { application: { id: string } };
      nav(`/interview/${application.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setApplying(false);
    }
  }

  if (!data) return <div className="p-8 text-ink-500 font-mono">$ loading role…</div>;
  const track = data.tracks.find((t) => t.id === selectedTrack);

  return (
    <div className="p-6 max-w-4xl mx-auto font-mono">
      <div className="cmd-label mb-2">$ cat /companies/{data.slug}/README.md</div>
      <div className="text-[10px] text-ink-500 uppercase tracking-wider">{data.domain}</div>
      <h1 className="text-3xl font-bold mt-1">{data.name}</h1>
      {data.tagline && <p className="text-sm text-ink-600 mt-2 accent-serif">{data.tagline}</p>}
      {data.description && (
        <p className="mt-4 text-sm text-ink-700 whitespace-pre-line">{data.description}</p>
      )}
      {data.culture && (
        <p className="mt-3 text-sm text-ink-600 whitespace-pre-line">
          <span className="cmd-label">$ cat culture.md</span>
          <br />
          {data.culture}
        </p>
      )}
      {data.techStack.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {data.techStack.map((t) => (
            <span key={t} className="px-2 py-0.5 text-xs bg-ink-100 border border-ink-200 text-ink-700">
              {t}
            </span>
          ))}
        </div>
      )}

      <div className="mt-10 cmd-label">$ ls /companies/{data.slug}/roles/</div>
      <h2 className="text-lg font-bold mt-1 mb-1">Open roles</h2>
      <p className="text-xs text-ink-500 mb-6">
        Pick a role and seniority. We&apos;ll fire up a recruiter interview with an AI
        that actually knows this company&apos;s voice.
      </p>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-3">
        <div className="terminal-window">
          <div className="terminal-header">
            <span>$ roles/</span>
          </div>
          <div className="p-1">
            {data.tracks.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setSelectedTrack(t.id);
                  setSelectedLevel(t.seniorityLevels[0]?.id ?? null);
                }}
                className={`w-full text-left px-3 py-2 text-sm font-mono border-l-2 ${
                  selectedTrack === t.id
                    ? 'bg-ink-900 text-white border-ink-900'
                    : 'bg-white text-ink-700 border-transparent hover:bg-ink-50 hover:border-ink-300'
                }`}
              >
                <div>{t.name}</div>
                <div className="text-[10px] text-ink-500 uppercase tracking-wider">
                  {t.seniorityLevels.length} levels
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          {track ? (
            <div className="terminal-window">
              <div className="terminal-header">
                <span>~/companies/{data.slug}/roles/{track.slug}.md</span>
                <span className="text-[10px] text-ink-500">cat</span>
              </div>
              <div className="p-5">
                <div className="text-lg font-bold">{track.name}</div>
                {track.description && (
                  <p className="text-sm text-ink-700 mt-2 whitespace-pre-line">{track.description}</p>
                )}

                {track.responsibilities.length > 0 && (
                  <div className="mt-4">
                    <div className="cmd-label mb-2">$ cat responsibilities.md</div>
                    <ul className="text-sm text-ink-700 space-y-1 font-mono">
                      {track.responsibilities.map((r, i) => (
                        <li key={i}><span className="text-ink-500 mr-1">{String(i + 1).padStart(2, '0')}.</span> {r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {track.requiredSkills.length > 0 && (
                  <div className="mt-4">
                    <div className="cmd-label mb-2">$ cat required-skills.md</div>
                    <div className="flex flex-wrap gap-1.5">
                      {track.requiredSkills.map((r) => (
                        <span key={r} className="px-2 py-0.5 text-xs bg-ink-100 border border-ink-200 text-ink-700">
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4">
                  <div className="cmd-label mb-2">$ cat seniority.md</div>
                  <div className="flex flex-wrap gap-1.5">
                    {track.seniorityLevels.map((l) => (
                      <button
                        key={l.id}
                        onClick={() => setSelectedLevel(l.id)}
                        className={`px-3 py-1 text-xs font-mono border ${
                          selectedLevel === l.id
                            ? 'bg-ink-900 border-ink-900 text-white'
                            : 'bg-white border-ink-300 text-ink-700 hover:border-ink-900'
                        }`}
                      >
                        {l.name}
                      </button>
                    ))}
                  </div>
                </div>

                {err && <div className="mt-4 text-xs text-ink-900 font-mono">$ error: {err}</div>}

                <button
                  onClick={apply}
                  disabled={applying || !selectedLevel}
                  className="mt-6 btn btn-primary px-5 py-3 disabled:opacity-50"
                >
                  ↵ {applying ? 'submitting…' : 'apply now'}
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs text-ink-500 font-mono">$ no tracks configured for this company yet.</div>
          )}
        </div>
      </div>

      {data.wikiPages.length > 0 && (
        <div className="mt-12">
          <div className="cmd-label">$ ls /companies/{data.slug}/wiki/</div>
          <h2 className="text-lg font-bold mt-1 mb-3">Read before you apply</h2>
          <div className="space-y-2">
            {data.wikiPages.slice(0, 4).map((w) => (
              <details key={w.id} className="terminal-window">
                <summary className="terminal-header cursor-pointer">
                  <span>~/companies/{data.slug}/wiki/{w.title.toLowerCase().replace(/\s+/g, '-')}.md</span>
                  <span className="text-[10px] text-ink-500">click to expand</span>
                </summary>
                <div className="p-4 text-sm text-ink-700 whitespace-pre-line font-mono">{w.bodyMarkdown}</div>
              </details>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
