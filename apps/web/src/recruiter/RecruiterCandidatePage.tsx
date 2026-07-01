// apps/web/src/recruiter/RecruiterCandidatePage.tsx
// Public candidate detail. Pulls the same payload as /portfolio/:userId
// (re-uses PortfolioPage). If the target profile is private, we fall
// back to a 404-style message rather than leaking the existence of the
// candidate.

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Award } from 'lucide-react';
import { getApiBase } from '../lib/api-base';

const API_BASE = getApiBase();

interface CertBlock {
  id: string;
  hash: string;
  tier: string;
  issuedAt: string;
  track: { name: string; slug: string };
  level: { name: string; slug: string };
  company: { name: string; slug: string };
}

interface PortfolioPayload {
  user: { id: string; name: string };
  profile: {
    education: string | null;
    bio: string | null;
    skills: string[];
    domains: string[];
    trackPreferences: string[];
    isPublic: boolean;
  };
  certificates: CertBlock[];
}

export function RecruiterCandidatePage() {
  const { userId = '' } = useParams();
  const [data, setData] = useState<PortfolioPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    void (async () => {
      try {
        const r = await fetch(`${API_BASE}/api/portfolio/${userId}`);
        if (!r.ok) {
          if (r.status === 404) {
            if (active) setNotFound(true);
            return;
          }
          throw new Error(`HTTP ${r.status}`);
        }
        const payload = (await r.json()) as PortfolioPayload;
        if (active) setData(payload);
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [userId]);

  if (loading) {
    return <div className="max-w-3xl mx-auto px-6 py-6 text-ink-400 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading candidate…</div>;
  }
  if (notFound || !data) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-6">
        <Link to="/recruiter/search" className="text-sm text-ink-500 hover:underline inline-flex items-center gap-1 mb-3">
          <ArrowLeft className="h-3 w-3" /> Back to search
        </Link>
        <div className="p-6 rounded-lg border border-ink-200 bg-white text-ink-500 text-sm">
          This candidate's profile is private or no longer available.
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-6">
      <Link to="/recruiter/search" className="text-sm text-ink-500 hover:underline inline-flex items-center gap-1 mb-3">
        <ArrowLeft className="h-3 w-3" /> Back to search
      </Link>

      <div className="p-6 rounded-lg border border-ink-200 bg-white">
        <h1 className="text-2xl font-semibold mb-1">{data.user.name}</h1>
        {data.profile.education && (
          <p className="text-sm text-ink-500 mb-3">{data.profile.education}</p>
        )}
        {data.profile.bio && <p className="text-sm mb-4">{data.profile.bio}</p>}

        <div className="mb-4">
          <div className="text-xs text-ink-500 mb-1">Skills</div>
          <div className="flex flex-wrap gap-1">
            {data.profile.skills.map((s) => (
              <span key={s} className="px-2 py-0.5 rounded-full bg-ink-100 text-xs text-ink-700">{s}</span>
            ))}
            {data.profile.skills.length === 0 && <span className="text-xs text-ink-400">No skills listed.</span>}
          </div>
        </div>

        <div className="mb-4">
          <div className="text-xs text-ink-500 mb-1">Track preferences</div>
          <div className="flex flex-wrap gap-1">
            {data.profile.trackPreferences.map((t) => (
              <span key={t} className="px-2 py-0.5 rounded-full bg-ink-900 text-xs text-white">{t}</span>
            ))}
            {data.profile.trackPreferences.length === 0 && <span className="text-xs text-ink-400">No tracks listed.</span>}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-ink-100">
          <div className="text-xs text-ink-500 mb-2">Verified certificates</div>
          {data.certificates.length === 0 ? (
            <div className="text-xs text-ink-400">No certificates yet.</div>
          ) : (
            <ul className="space-y-2">
              {data.certificates.map((cert) => (
                <li key={cert.id} className="flex items-start gap-2 text-sm">
                  <Award className="h-4 w-4 mt-0.5 text-ink-700" />
                  <div className="flex-1 min-w-0">
                    <div>
                      <span className="font-medium">{cert.track.name}</span>
                      <span className="text-ink-500"> · {cert.level.name}</span>
                      <span className="text-ink-400"> @ {cert.company.name}</span>
                    </div>
                    <div className="text-xs text-ink-400">
                      {cert.tier.toUpperCase()} · {new Date(cert.issuedAt).toLocaleDateString()} ·
                      {' '}<span className="font-mono">{cert.hash.slice(0, 16)}…</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}