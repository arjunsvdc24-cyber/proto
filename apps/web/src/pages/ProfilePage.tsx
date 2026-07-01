// apps/web/src/pages/ProfilePage.tsx
// Editable profile. Skills + track preferences. /auth/me and /auth/me/* (PUT).

import { useEffect, useState } from 'react';
import { useAuth } from '../auth/auth-context';
import { useNavigate } from 'react-router-dom';

const TRACK_OPTIONS = [
  { slug: 'backend', label: 'Backend Engineering' },
  { slug: 'frontend', label: 'Frontend Engineering' },
  { slug: 'fullstack', label: 'Full Stack' },
  { slug: 'ai-ml', label: 'AI / ML Engineering' },
  { slug: 'data', label: 'Data Science' },
  { slug: 'devops', label: 'DevOps / Cloud' },
  { slug: 'security', label: 'Cybersecurity' },
  { slug: 'design', label: 'UI/UX Design' },
  { slug: 'product', label: 'Product Management' },
  { slug: 'content', label: 'Content Writing' },
  { slug: 'marketing', label: 'Marketing & Growth' },
  { slug: 'consulting', label: 'Consulting' },
  { slug: 'finance', label: 'Finance & Analyst' },
  { slug: 'hr', label: 'HR & People Ops' },
  { slug: 'support', label: 'Customer Support' },
];

export default function ProfilePage() {
  const { user, loading, apiFetch, setUser } = useAuth();
  const nav = useNavigate();
  const [skillsText, setSkillsText] = useState('');
  const [tracks, setTracks] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Public-portfolio visibility toggle (10.5 Slice A). The recruiter search
  // endpoint filters on profile.isPublic = true, so flipping this on makes
  // the user discoverable in /recruiter/search.
  const [isPublic, setIsPublic] = useState<boolean>(user?.profile?.isPublic ?? false);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [visibilityMsg, setVisibilityMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) nav('/login');
  }, [loading, user, nav]);

  useEffect(() => {
    if (!user) return;
    setSkillsText(user.profile?.skills?.join(', ') ?? '');
    setTracks(user.profile?.trackPreferences ?? []);
    setIsPublic(user.profile?.isPublic ?? false);
  }, [user]);

  if (loading || !user) return <div className="p-8 text-ink-500 font-mono">$ loading profile…</div>;

  const toggleTrack = (slug: string) => {
    setTracks((cur) => (cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug]));
  };

  const toggleVisibility = async () => {
    const next = !isPublic;
    setTogglingVisibility(true);
    setVisibilityMsg(null);
    try {
      const r = await apiFetch('/auth/me/profile-visibility', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic: next }),
      });
      if (!r.ok) {
        const t = await r.text();
        throw new Error(t || `HTTP ${r.status}`);
      }
      const data = (await r.json()) as { isPublic: boolean };
      setIsPublic(data.isPublic);
      setUser({
        ...user,
        profile: user.profile
          ? { ...user.profile, isPublic: data.isPublic }
          : {
              skills: [],
              domains: [],
              trackPreferences: [],
              isPublic: data.isPublic,
            },
      });
      setVisibilityMsg(
        data.isPublic
          ? '$ portfolio is now public — recruiters can find you in /recruiter/search'
          : '$ portfolio is now private',
      );
    } catch (e: any) {
      setVisibilityMsg(`$ error: ${e.message ?? 'unknown'}`);
    } finally {
      setTogglingVisibility(false);
    }
  };

  const onSave = async () => {
    setSaving(true);
    setError(null);
    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const sRes = await apiFetch('/auth/me/skills', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skills }),
      });
      const tRes = await apiFetch('/auth/me/track-preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackPreferences: tracks }),
      });
      if (!sRes.ok || !tRes.ok) throw new Error('save failed');
      setSavedAt(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto font-mono">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="cmd-label mb-2">$ ./profile --edit</div>
          <h1 className="text-2xl font-bold">Your profile</h1>
          <p className="text-xs text-ink-500 mt-1">
            {user.givenName || user.preferredUsername || user.email}
          </p>
        </div>
        <button
          onClick={() => nav('/browse')}
          className="btn btn-primary text-sm"
        >
          ↵ ./browse
        </button>
      </div>

      <section className="terminal-window">
        <div className="terminal-header">
          <span>$ cat /user/profile.md</span>
        </div>
        <div className="p-5 space-y-6">
          <div>
            <div className="cmd-label mb-1">$ skills</div>
            <div className="flex items-start">
              <span className="px-2 py-2 text-sm bg-ink-50 border-l-2 border-y border-ink-300 select-none">$</span>
              <input
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="e.g. JavaScript, React, Python, SQL"
                className="flex-1 border-y border-r border-ink-300 px-3 py-2 text-sm font-mono bg-white focus:outline-none"
              />
            </div>
            <p className="text-[10px] text-ink-500 mt-1">// comma-separated · used by AI recruiter to tailor questions</p>
          </div>

          <div>
            <div className="cmd-label mb-2">$ track_preferences</div>
            <p className="text-[10px] text-ink-500 mb-3">
              // pick the tracks you want to be considered for. the mock company you
              // apply to may only have some of these roles open.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {TRACK_OPTIONS.map((t) => {
                const on = tracks.includes(t.slug);
                return (
                  <button
                    key={t.slug}
                    onClick={() => toggleTrack(t.slug)}
                    className={
                      'text-left px-3 py-2 border text-xs font-mono transition-colors ' +
                      (on
                        ? 'border-ink-900 bg-ink-900 text-white'
                        : 'border-ink-300 bg-white text-ink-700 hover:border-ink-900')
                    }
                  >
                    {on ? '●' : '○'} {t.label.toLowerCase()}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-ink-300 pt-4 mt-4">
            <div className="cmd-label mb-1">$ public_portfolio</div>
            <p className="text-[10px] text-ink-500 mb-3">
              // when public, recruiters can find you in /recruiter/search and view your
              // skills, tracks, and verified certificates. you can turn this off anytime.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={toggleVisibility}
                disabled={togglingVisibility}
                className={
                  'px-3 py-1.5 border text-xs font-mono transition-colors ' +
                  (isPublic
                    ? 'border-ink-900 bg-ink-900 text-white'
                    : 'border-ink-300 bg-white text-ink-700 hover:border-ink-900') +
                  (togglingVisibility ? ' opacity-50' : '')
                }
              >
                {togglingVisibility
                  ? '…'
                  : isPublic
                    ? '● public — click to make private'
                    : '○ private — click to make public'}
              </button>
              {visibilityMsg && <span className="text-[10px] text-ink-700">{visibilityMsg}</span>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onSave}
              disabled={saving}
              className="btn btn-primary text-xs"
            >
              ↵ {saving ? 'saving…' : 'save profile'}
            </button>
            {savedAt && <span className="text-[10px] text-ink-700">saved at {savedAt.toLocaleTimeString()}</span>}
            {error && <span className="text-[10px] dot-error">{error}</span>}
          </div>
        </div>
      </section>
    </div>
  );
}
