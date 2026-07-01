// apps/web/src/pages/LandingPage.tsx
// Public marketing landing page.
// Terminal-native: shell grammar everywhere, wordmark in logo font,
// "Job" highlighted in Instrument Serif italic, company pills as
// status-line dots, paper background, no SaaS features-grid language.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useT, usePlural } from '../i18n/useT';
import { getApiBase } from '../lib/api-base';
import { TestimonialsPanel } from '../components/TestimonialsPanel';

interface CompanyListItem {
  id: string;
  slug: string;
  name: string;
  domain: string;
  tagline: string;
  description: string;
  culture: string;
  openRoles: number;
}

interface TrackListItem {
  slug: string;
  name: string;
  company: { slug: string; name: string };
}

const API_BASE = getApiBase();

export function LandingPage() {
  const t = useT();
  const plural = usePlural();
  const [companies, setCompanies] = useState<CompanyListItem[]>([]);
  const [tracks, setTracks] = useState<TrackListItem[]>([]);
  const [dataReady, setDataReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Route through Vite's /api proxy so the SPA always talks to
        // same-origin (port 1111). Direct calls to ${API_BASE}/companies
        // would hit Vite's static handler (HTML shell) and silently fail
        // to parse as JSON.
        const [companiesRes, tracksRes] = await Promise.all([
          fetch(`${API_BASE}/api/companies`),
          fetch(`${API_BASE}/api/companies/tracks`),
        ]);
        if (cancelled) return;
        if (companiesRes.ok) {
          const c = (await companiesRes.json()) as { companies: CompanyListItem[] };
          setCompanies(c.companies ?? []);
        }
        if (tracksRes.ok) {
          const tr = (await tracksRes.json()) as { tracks: TrackListItem[] };
          setTracks(tr.tracks ?? []);
        }
      } catch {
        // Best-effort: if the API is down, the page still renders with
        // no counts. The CTAs still work.
      } finally {
        if (!cancelled) setDataReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const companyCount = companies.length;
  const trackCount = tracks.length;

  return (
    <div className="min-h-screen bg-[#f4f1ea] text-ink-900 font-mono">
      {/* Inverted hero — terminal session on a black terminal. */}
      <section className="bg-ink-950 text-white">
        <div className="mx-auto max-w-4xl px-6 py-20 md:py-32">
          <div className="flex items-center gap-2 text-xs text-ink-500 font-mono">
            <span className="text-ink-400">$</span>
            <span>man dreamclerk --help</span>
          </div>
          <p className="mt-3 text-xs uppercase tracking-[0.2em] text-ink-400">
            {t('landing.brand')}
          </p>
          <h1 className="mt-3 text-4xl md:text-6xl font-bold tracking-tight leading-tight">
            {t('landing.heroHeadline')}{' '}
            <span className="accent-serif text-white">before you land it.</span>
          </h1>
          <p className="mt-6 text-lg md:text-xl text-ink-300 max-w-2xl">
            {t('landing.heroSubhead')}
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-3">
            <Link
              to="/register"
              className="btn bg-white text-ink-900 hover:bg-ink-200 px-6 py-3"
            >
              ↵ {t('landing.ctaCreate')}
            </Link>
            <Link
              to="/login"
              className="btn border border-ink-700 text-white hover:bg-ink-800 px-6 py-3"
            >
              I already have an account
            </Link>
          </div>
          <div className="mt-4 text-xs text-ink-500 font-mono">
            $ {t('landing.heroFootnote')}
          </div>
        </div>
      </section>

      {/* How it works — `$ cat /loop` style. Each step is a terminal-line. */}
      <section className="border-y border-ink-300 bg-[#f4f1ea]">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <div className="cmd-label mb-2">$ cat /loop.md</div>
          <h2 className="text-2xl md:text-3xl font-bold mb-10">
            {t('landing.howTitle')}
          </h2>
          <ol className="grid md:grid-cols-2 gap-0 border border-ink-300 rounded-sm">
            {[
              { n: 1, k: 'step1' as const },
              { n: 2, k: 'step2' as const },
              { n: 3, k: 'step3' as const },
              { n: 4, k: 'step4' as const },
              { n: 5, k: 'step5' as const },
              { n: 6, k: 'step6' as const },
            ].map((s, i) => (
              <li
                key={s.n}
                className={`p-5 font-mono ${
                  i < 4 ? 'border-b border-ink-300' : ''
                } ${i % 2 === 0 ? 'md:border-r border-ink-300' : ''}`}
              >
                <div className="text-[10px] text-ink-500 uppercase tracking-wider">
                  $ {t('landing.stepLabel', { n: s.n })}
                </div>
                <div className="mt-1 font-semibold text-sm">{t(`landing.${s.k}Title`)}</div>
                <div className="mt-1 text-xs text-ink-600 leading-relaxed">
                  {t(`landing.${s.k}Desc`)}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Companies + tracks — `$ cat /companies/ | wc -l` */}
      <section className="bg-white border-t border-ink-300">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <div className="cmd-label mb-2">$ ls /companies/</div>
          <h2 className="text-2xl md:text-3xl font-bold mb-3 text-left">
            {dataReady && companyCount > 0
              ? plural('landing.companiesHeadline', { n: companyCount, t: trackCount })
              : t('landing.companiesHeadlineFallback')}
          </h2>
          <p className="text-sm text-ink-600 mb-8 text-left">
            {t('landing.companiesSubhead')}
          </p>
          {companies.length === 0 && !dataReady && (
            <div className="text-sm text-ink-500 font-mono">$ loading companies…</div>
          )}
          {companies.length === 0 && dataReady && (
            <div className="text-sm text-ink-500 font-mono">
              $ {t('landing.companiesNone')}
            </div>
          )}
          <div className="space-y-1 mb-8 text-left">
            {companies.map((c, idx) => (
              <Link
                key={c.id}
                to="/browse"
                data-tutorial-id={idx === 0 ? 'open-onboard' : undefined}
                className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-ink-50 transition-colors border-b border-ink-200 group"
                title={c.tagline || c.domain}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-ink-500">●</span>
                  <span className="font-semibold text-ink-900 group-hover:underline">{c.name}</span>
                  <span className="text-xs text-ink-500 truncate hidden md:inline">— {c.domain}</span>
                </div>
                {c.openRoles > 0 && (
                  <span className="text-xs text-ink-500 font-mono whitespace-nowrap">
                    {c.openRoles} {plural('landing.rolePillLabel', { n: c.openRoles })}
                  </span>
                )}
              </Link>
            ))}
          </div>
          <div className="cmd-label mb-2">$ cat /tracks/</div>
          <div className="flex flex-wrap gap-1.5">
            {tracks.map((tr) => (
              <span
                key={tr.slug}
                className="px-2 py-0.5 text-xs font-mono bg-ink-100 border border-ink-200 text-ink-700"
                title={tr.company.name}
              >
                {tr.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials — W8 placeholders. See docs/testimonials-scaffolding.md. */}
      <TestimonialsPanel />

      {/* Inverted CTA — same vibe as the hero, closes the loop. */}
      <section className="bg-ink-950 text-white">
        <div className="mx-auto max-w-2xl px-6 py-20">
          <div className="cmd-label text-ink-500 mb-2">$ ./apply</div>
          <h2 className="text-3xl md:text-4xl font-bold mb-3">
            {t('landing.closingTitle')}
          </h2>
          <p className="text-ink-300 mb-8">
            {t('landing.closingSub')}
          </p>
          <Link
            to="/register"
            className="btn bg-white text-ink-900 hover:bg-ink-200 px-6 py-3"
          >
            ↵ {t('landing.ctaCreate')}
          </Link>
        </div>
      </section>

      <footer className="border-t border-ink-300 bg-white px-6 py-6 text-xs text-ink-500 font-mono text-center">
        $ {t('landing.footer')}
      </footer>
    </div>
  );
}

export default LandingPage;
