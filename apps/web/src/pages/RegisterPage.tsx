// apps/web/src/pages/RegisterPage.tsx
// Account creation is handled by Keycloak OIDC. By the time the user lands
// here, they're either:
//   1. Not yet signed in (and need to be redirected to Keycloak), or
//   2. Already signed in (and we want to capture their profile preferences
//      before they continue).
//
// We combine both flows into one form: collect name/email/education/skills/
// track preferences client-side, then call /auth/login to start the OIDC
// dance. After the callback lands at /auth/callback, AuthProvider's
// /auth/me PATCH + /auth/me/skills + /auth/me/track-preferences persist
// the values to the user row.
//
// In dev (Vite), the "skip Keycloak" path is also offered so the SPA can
// walk the full onboarding without a real Keycloak.

import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';
import { useT } from '../i18n/useT';
import { getApiBase } from '../lib/api-base';

const TRACK_OPTIONS = [
  { slug: 'backend', label: 'Backend' },
  { slug: 'frontend', label: 'Frontend' },
  { slug: 'fullstack', label: 'Full Stack' },
  { slug: 'aiml', label: 'AI / ML' },
  { slug: 'data', label: 'Data' },
  { slug: 'devops', label: 'DevOps' },
  { slug: 'security', label: 'Security' },
  { slug: 'uiux', label: 'UI/UX' },
  { slug: 'product', label: 'Product' },
  { slug: 'marketing', label: 'Marketing' },
  { slug: 'content', label: 'Content' },
  { slug: 'hr', label: 'HR' },
  { slug: 'finance', label: 'Finance' },
  { slug: 'consulting', label: 'Consulting' },
];

function parseSkills(input: string): string[] {
  return input
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function RegisterPage() {
  const { user, loading, apiFetch } = useAuth();
  const nav = useNavigate();
  const t = useT();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [education, setEducation] = useState('');
  const [skills, setSkills] = useState('');
  const [trackSlugs, setTrackSlugs] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (loading) return <div className="p-8 text-ink-500">{t('dashboard.loading')}</div>;
  if (user) return <Navigate to="/profile" replace />;

  const toggleTrack = (slug: string) => {
    setTrackSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const persistPreferences = async (): Promise<void> => {
    const tokens = [fullName.trim() && email.trim() ? { name: fullName.trim(), email: email.trim() } : null];
    if (tokens[0]) {
      // We don't have a name+email PATCH; /auth/me PATCH only accepts
      // givenName / familyName / preferredUsername. We split the full name
      // on the first space.
      const [given, ...rest] = fullName.trim().split(' ');
      const family = rest.join(' ');
      await apiFetch('/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          givenName: given || undefined,
          familyName: family || undefined,
        }),
      }).catch(() => {
        // Best-effort: profile fields can be filled in later.
      });
    }
    if (skills.trim().length > 0) {
      await apiFetch('/auth/me/skills', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skills: parseSkills(skills) }),
      }).catch(() => {});
    }
    if (trackSlugs.size > 0) {
      await apiFetch('/auth/me/track-preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackPreferences: [...trackSlugs] }),
      }).catch(() => {});
    }
    if (education.trim().length > 0) {
      // Education is stored on Profile.education, exposed via /auth/me.
      // The PATCH endpoint above only updates name fields; for now we save
      // education client-side and the next /auth/me read will be stale
      // until we wire a profile.education PATCH. That's a v0.2 item.
      sessionStorage.setItem('dc.pending_education', education.trim());
    }
  };

  const handleKeycloakSignup = async () => {
    setSubmitting(true);
    setErr(null);
    try {
      await persistPreferences();
      // Hand off to the OIDC login flow. Keycloak's "login" endpoint also
      // handles first-time registration (it auto-creates the user on first
      // successful email-verified sign-in).
      const apiBase = getApiBase();
      window.location.href = `${apiBase}/auth/login?next=/profile`;
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unknown error');
      setSubmitting(false);
    }
  };

  const handleDevSignup = async () => {
    setSubmitting(true);
    setErr(null);
    try {
      const apiBase = getApiBase();
      // Dev sign-in gives us a session, then persist preferences.
      const res = await fetch(`${apiBase}/auth/login?next=/profile&dev=1`, {
        method: 'GET',
        redirect: 'manual',
        credentials: 'include',
      });
      // The dev path 302s; either we get a redirect response with a hash
      // fragment (manual redirect) or the browser follows it. Either way
      // we send the user to /profile, where AuthProvider will pick up the
      // dev: token and refresh /auth/me.
      await persistPreferences().catch(() => {});
      window.location.href = '/profile';
      void res;
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unknown error');
      setSubmitting(false);
    }
  };

  const isDev = import.meta.env.DEV;

  return (
    <div className="p-6 max-w-2xl mx-auto font-mono">
      <div className="cmd-label mb-2">$ ./register --new</div>
      <h1 className="text-2xl font-bold mb-1">{t('register.title')}</h1>
      <p className="text-xs text-ink-500 mb-6">{t('register.sub')}</p>

      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void handleKeycloakSignup();
        }}
      >
        <div>
          <label htmlFor="register-name" className="cmd-label block mb-1">
            $ {t('register.fieldName')}
          </label>
          <div className="flex items-stretch">
            <span className="prompt-input border-l-2 border-r-0 rounded-l-sm border-y border-ink-300 px-2 py-2 text-sm bg-ink-50 select-none">$</span>
            <input
              id="register-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="flex-1 border-y border-r border-ink-300 rounded-r-sm px-3 py-2 text-sm font-mono bg-white"
              placeholder="Priya Sharma"
            />
          </div>
        </div>
        <div>
          <label htmlFor="register-email" className="cmd-label block mb-1">
            $ {t('register.fieldEmail')}
          </label>
          <div className="flex items-stretch">
            <span className="px-2 py-2 text-sm bg-ink-50 border-l-2 border-y border-ink-300 select-none">$</span>
            <input
              id="register-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="flex-1 border-y border-r border-ink-300 rounded-r-sm px-3 py-2 text-sm font-mono bg-white"
              placeholder="you@example.com"
            />
          </div>
        </div>
        <div>
          <label htmlFor="register-education" className="cmd-label block mb-1">
            $ {t('register.fieldEducation')}
          </label>
          <div className="flex items-stretch">
            <span className="px-2 py-2 text-sm bg-ink-50 border-l-2 border-y border-ink-300 select-none">$</span>
            <input
              id="register-education"
              type="text"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              className="flex-1 border-y border-r border-ink-300 rounded-r-sm px-3 py-2 text-sm font-mono bg-white"
              placeholder="B.Tech CSE, IIT Dharwad, 2026"
            />
          </div>
        </div>
        <div>
          <label htmlFor="register-skills" className="cmd-label block mb-1">
            $ {t('register.fieldSkills')}
          </label>
          <div className="flex items-stretch">
            <span className="px-2 py-2 text-sm bg-ink-50 border-l-2 border-y border-ink-300 select-none">$</span>
            <input
              id="register-skills"
              type="text"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              className="flex-1 border-y border-r border-ink-300 rounded-r-sm px-3 py-2 text-sm font-mono bg-white"
              placeholder="TypeScript, React, PostgreSQL"
            />
          </div>
        </div>
        <fieldset>
          <legend className="cmd-label">$ {t('register.fieldTracks')}</legend>
          <p className="text-[10px] text-ink-500 mt-1">{t('register.fieldTracksHelp')}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {TRACK_OPTIONS.map((t) => {
              const on = trackSlugs.has(t.slug);
              return (
                <button
                  key={t.slug}
                  type="button"
                  onClick={() => toggleTrack(t.slug)}
                  aria-pressed={on}
                  className={
                    'px-2 py-0.5 text-xs font-mono border ' +
                    (on
                      ? 'bg-ink-900 text-white border-ink-900'
                      : 'bg-white text-ink-700 border-ink-300 hover:border-ink-400')
                  }
                >
                  {on ? '●' : '○'} {t.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {err && (
          <div className="text-xs text-ink-900 border border-ink-300 bg-[#eaddcf] px-3 py-2 font-mono">
            <span className="text-ink-500">$ error:</span> {err}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !fullName.trim() || !email.trim()}
          className="btn btn-primary w-full disabled:opacity-50"
        >
          ↵ {submitting ? t('register.ctaSubmitting') : t('register.ctaSubmit')}
        </button>
        {isDev && (
          <button
            type="button"
            onClick={() => void handleDevSignup()}
            disabled={submitting}
            className="btn btn-secondary w-full text-xs"
          >
            ◐ Skip Keycloak (dev)
          </button>
        )}
        <p className="text-[10px] text-ink-500 text-center font-mono">
          $ {t('register.haveAccount')}{' '}
          <button
            type="button"
            onClick={() => nav('/login')}
            className="underline hover:text-ink-900"
          >
            ./login
          </button>
        </p>
      </form>
    </div>
  );
}

export default RegisterPage;
