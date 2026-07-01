// apps/web/src/pages/TeamPage.tsx
// Team Members — a directory of every persona for the user's current
// (or selected) company. Each card is a clickable shortcut that opens
// the persona-runtime chat in a side panel.
//
// Why: SPEC §3.2 — the differentiator is "AI manager + tech lead using
// real MNC voice". The user needs a single page that lists the cast so
// they can find Priya (manager) for the promotion review or Rahul
// (tech lead) for the code-review without hunting through sidebar items.
//
// Read-only personas (displayTraits, voice preset) come from the public
// /companies/:slug/personas route. The actual chat launch is via
// /api/persona-runtime/threads (handled by the AI Agent page or the
// direct "Message" button on each card).

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';
import { MessageSquare, Users } from 'lucide-react';

type PersonaKind =
  | 'manager'
  | 'tech_lead'
  | 'interviewer'
  | 'colleague'
  | 'client'
  | 'hr'
  | 'recruiter'
  | 'compliance_officer'
  | 'pm'
  | 'peer'
  | 'partner'
  | 'brand_lead';

interface Persona {
  id: string;
  kind: PersonaKind;
  name: string;
  displayTraits: string[];
  voicePresetKey: string | null;
}

interface CompanyLite {
  id: string;
  slug: string;
  name: string;
  personas: Persona[];
}

const KIND_LABEL: Record<PersonaKind, string> = {
  manager: 'Manager',
  tech_lead: 'Tech Lead',
  interviewer: 'Interviewer',
  hr: 'HR',
  recruiter: 'Recruiter',
  client: 'Client',
  pm: 'PM',
  peer: 'Peer',
  colleague: 'Colleague',
  partner: 'Partner',
  compliance_officer: 'Compliance Officer',
  brand_lead: 'Brand Lead',
};

const KIND_ACCENT: Record<PersonaKind, string> = {
  manager: 'border-ink-900 bg-[#fff7e6]',
  tech_lead: 'border-blue-900 bg-[#e8f0fe]',
  interviewer: 'border-purple-900 bg-[#f3e8fe]',
  hr: 'border-pink-900 bg-[#fde8f0]',
  recruiter: 'border-orange-900 bg-[#feeed8]',
  client: 'border-emerald-900 bg-[#e6f7ee]',
  pm: 'border-amber-900 bg-[#fff4d6]',
  peer: 'border-ink-500 bg-[#f4f1ea]',
  colleague: 'border-ink-500 bg-[#f4f1ea]',
  partner: 'border-cyan-900 bg-[#e0f7fa]',
  compliance_officer: 'border-red-900 bg-[#fde8e8]',
  brand_lead: 'border-fuchsia-900 bg-[#fce4f3]',
};

export function TeamPage() {
  const { user, apiFetch, loading: authLoading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  // Pick the company: URL ?company= override, else user.companySlug, else nexara
  const slug = params.get('company') ?? user?.companySlug ?? 'nexara';
  const [company, setCompany] = useState<CompanyLite | null>(null);
  const [allCompanies, setAllCompanies] = useState<{ slug: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // Fetch the company list once for the company-switcher
  useEffect(() => {
    void (async () => {
      try {
        const r = await apiFetch('/companies');
        if (r.ok) {
          const data = (await r.json()) as { companies: { slug: string; name: string }[] };
          setAllCompanies(data.companies);
        }
      } catch {
        /* silent */
      }
    })();
  }, [apiFetch]);

  // Fetch the personas for the active company
  useEffect(() => {
    if (authLoading) return;
    setLoading(true);
    setErr(null);
    void (async () => {
      try {
        const r = await apiFetch(`/companies/${slug}/personas`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = (await r.json()) as { company: CompanyLite };
        setCompany(data.company);
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'failed to load team');
      } finally {
        setLoading(false);
      }
    })();
  }, [apiFetch, slug, authLoading]);

  // Group by kind for the cast grid
  const grouped = useMemo(() => {
    const out = new Map<PersonaKind, Persona[]>();
    for (const p of company?.personas ?? []) {
      const list = out.get(p.kind) ?? [];
      list.push(p);
      out.set(p.kind, list);
    }
    return Array.from(out.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [company]);

  if (authLoading || loading) {
    return <div className="p-8 text-ink-500 font-mono">$ loading team…</div>;
  }
  if (err) {
    return (
      <div className="p-8 font-mono">
        <div className="cmd-label mb-2">$ ./team</div>
        <h1 className="text-2xl font-bold">$ error: {err}</h1>
        <p className="text-xs text-ink-500 mt-2">
          The team directory couldn't load. The API may still be rebuilding.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto font-mono" data-testid="team-page">
      <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
        <div>
          <div className="cmd-label mb-2">$ ls /{slug}/team/</div>
          <h1 className="text-2xl font-bold mb-1">{company?.name ?? slug} — Team Members</h1>
          <p className="text-xs text-ink-500">
            AI-powered cast for this company. Click <span className="keycap-active">Message</span> to start a 1:1 chat in the AI Agent panel.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[10px] uppercase tracking-wider text-ink-500">Company</label>
          <select
            value={slug}
            onChange={(e) => navigate(`/team?company=${e.target.value}`)}
            className="border border-ink-300 bg-white px-2 py-1 text-xs font-mono"
            data-testid="team-company-switcher"
          >
            {allCompanies.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {!company || company.personas.length === 0 ? (
        <div className="card p-6 text-sm text-ink-500" data-testid="team-empty">
          <Users className="h-4 w-4 inline mr-1" />
          $ no personas seeded for this company yet. <Link to="/browse" className="underline">browse</Link> another.
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([kind, people]) => (
            <section key={kind}>
              <h2 className="text-xs uppercase tracking-wider text-ink-500 mb-2">
                {KIND_LABEL[kind]} · {people.length}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {people.map((p) => (
                  <article
                    key={p.id}
                    className={`terminal-window border-2 ${KIND_ACCENT[kind]} bg-opacity-50`}
                    data-testid={`persona-card-${p.id}`}
                  >
                    <div className="terminal-header">
                      <div className="flex items-center gap-2">
                        <span>●</span><span>●</span><span>●</span>
                        <span className="ml-2">~/{KIND_LABEL[kind].toLowerCase().replace(/\s+/g, '-')}</span>
                      </div>
                      <span className="text-ink-500 text-[10px]">{p.voicePresetKey ?? '—'}</span>
                    </div>
                    <div className="p-4">
                      <h3 className="text-base font-bold">{p.name}</h3>
                      <p className="text-[10px] text-ink-500 uppercase tracking-wider">
                        {KIND_LABEL[kind]}
                        {p.displayTraits.length > 0 ? ` · ${p.displayTraits.slice(0, 3).join(' · ')}` : ''}
                      </p>
                      {p.displayTraits.length > 3 && (
                        <p className="mt-1 text-[10px] text-ink-500">
                          +{p.displayTraits.length - 3} more traits
                        </p>
                      )}
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={() => navigate(`/agent?persona=${encodeURIComponent(p.id)}&company=${slug}`)}
                          className="btn btn-primary text-xs flex items-center gap-1"
                          data-testid={`message-${p.id}`}
                        >
                          <MessageSquare className="h-3 w-3" /> Message
                        </button>
                        <Link
                          to={`/role/${slug}`}
                          className="btn border border-ink-300 bg-white text-xs"
                        >
                          View role
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export default TeamPage;
