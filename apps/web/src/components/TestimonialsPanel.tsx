// apps/web/src/components/TestimonialsPanel.tsx
// Marketing testimonials section for the public landing page.
// Reads from apps/web/src/data/testimonials.json (compiled from
// docs/testimonials-scaffolding.md).
//
// W8 PLACEHOLDER HONESTY: while testimonials.json has allVerified:false,
// the panel renders a visible "W8 PLACEHOLDER" badge AND the page's
// <head> should set the meta robots tag to noindex on the hero block.
// When all entries are verified:true + consent_marketing:true, recompile
// the JSON and the badge + noindex go away in the same deploy.

import { useEffect, useState } from 'react';
import { useT, type TKey } from '../i18n/useT';
import testimonialsData from '../data/testimonials.json';

interface TestimonialEntry {
  id: string;
  cohort: string;
  name: string;
  roleAtDreamclerk: string;
  company: string;
  rating: number;
  quote: string;
  highlight: string;
  verified: boolean;
  consentMarketing: boolean;
  audience: 'student' | 'recruiter' | 'hiring-manager' | 'faculty' | 'candidate';
}

interface TestimonialsData {
  compiledAt: string;
  allVerified: boolean;
  heroNoIndex: boolean;
  entries: TestimonialEntry[];
}

const data: TestimonialsData = testimonialsData as TestimonialsData;

const audienceI18nKey: Record<TestimonialEntry['audience'], TKey> = {
  student: 'landing.testimonialsFilterStudent',
  recruiter: 'landing.testimonialsFilterRecruiter',
  'hiring-manager': 'landing.testimonialsFilterHiringManager',
  faculty: 'landing.testimonialsFilterFaculty',
  candidate: 'landing.testimonialsFilterCandidate',
};

const filterOrder: Array<'all' | TestimonialEntry['audience']> = [
  'all', 'student', 'recruiter', 'hiring-manager', 'faculty', 'candidate',
];

const filterI18nKey: Record<typeof filterOrder[number], TKey> = {
  all: 'landing.testimonialsFilterAll',
  student: 'landing.testimonialsFilterStudent',
  recruiter: 'landing.testimonialsFilterRecruiter',
  'hiring-manager': 'landing.testimonialsFilterHiringManager',
  faculty: 'landing.testimonialsFilterFaculty',
  candidate: 'landing.testimonialsFilterCandidate',
};

function StarRow({ rating, label }: { rating: number; label: string }) {
  // Renders 5 glyphs: filled for the rating, hollow for the rest.
  // Uses ★ and ☆ — no SaaS 'star icons' dependency.
  const filled = '★'.repeat(rating);
  const hollow = '☆'.repeat(5 - rating);
  return (
    <span aria-label={label} className="text-ink-700 font-mono">
      {filled}
      <span className="text-ink-300">{hollow}</span>
    </span>
  );
}

function TestimonialCard({ entry }: { entry: TestimonialEntry }) {
  const t = useT();
  const isPlaceholder = !entry.verified || !entry.consentMarketing;
  const ratingLabel = t('landing.testimonialsRatingLabel', { n: entry.rating });
  return (
    <article
      data-testid={`testimonial-${entry.id}`}
      data-placeholder={isPlaceholder ? 'true' : 'false'}
      className="border border-ink-300 bg-white p-6 flex flex-col gap-3"
    >
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="font-mono text-sm text-ink-900">{entry.name}</div>
          <div className="font-mono text-xs text-ink-500">
            {entry.roleAtDreamclerk}
            {entry.company !== 'n/a' ? ` · ${entry.company}` : ''}
          </div>
        </div>
        <div className="text-right">
          <StarRow rating={entry.rating} label={ratingLabel} />
          <div className="font-mono text-[10px] text-ink-500 mt-1 uppercase">
            {t(audienceI18nKey[entry.audience])}
          </div>
        </div>
      </div>
      <blockquote className="text-ink-800 text-sm leading-relaxed">
        &ldquo;{entry.quote}&rdquo;
      </blockquote>
      <div className="text-xs text-ink-600 font-mono mt-auto border-t border-ink-200 pt-3">
        {entry.highlight}
      </div>
      {isPlaceholder && (
        <div
          data-testid={`placeholder-badge-${entry.id}`}
          className="text-[10px] font-mono uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 self-start"
        >
          {t('landing.testimonialsPlaceholderBadge')}
        </div>
      )}
    </article>
  );
}

export function TestimonialsPanel() {
  const t = useT();

  // Side effect: while allVerified is false, set a noindex meta tag.
  // We do this once on mount. The tag is removed in the next deploy
  // (see the migration plan).
  useEffect(() => {
    if (!data.heroNoIndex) return;
    const existing = document.querySelector('meta[name="robots"][data-testimonials-placeholder]');
    if (existing) return;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    meta.setAttribute('data-testimonials-placeholder', 'true');
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  const [filter, setFilter] = useState<typeof filterOrder[number]>('all');
  const visible = filter === 'all'
    ? data.entries
    : data.entries.filter((e) => e.audience === filter);

  return (
    <section
      data-testid="testimonials-panel"
      data-all-verified={data.allVerified ? 'true' : 'false'}
      className="border-t border-ink-300 bg-paper"
    >
      <div className="mx-auto max-w-5xl px-6 py-16">
        <div className="cmd-label text-ink-500 mb-2">$ cat feedback.log</div>
        <h2 className="text-3xl md:text-4xl font-bold mb-2">{t('landing.testimonialsHeading')}</h2>
        <p className="text-ink-600 mb-8 font-mono text-sm">
          {data.allVerified
            ? 'Real, named, verified.'
            : t('landing.testimonialsSub')}
        </p>

        {/* Audience filter — terminal-native, no SaaS chip styling. */}
        <div className="flex flex-wrap gap-2 mb-6 font-mono text-xs">
          {filterOrder.map((aud) => (
            <button
              key={aud}
              type="button"
              onClick={() => setFilter(aud)}
              className={`px-3 py-1 border ${
                filter === aud
                  ? 'border-ink-900 bg-ink-900 text-white'
                  : 'border-ink-300 text-ink-700 hover:border-ink-500'
              }`}
              data-testid={`testimonial-filter-${aud}`}
            >
              {t(filterI18nKey[aud])}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((entry) => (
            <TestimonialCard key={entry.id} entry={entry} />
          ))}
        </div>

        {!data.allVerified && (
          <p
            data-testid="testimonials-placeholder-notice"
            className="mt-8 text-xs font-mono text-ink-500"
          >
            {t('landing.testimonialsPlaceholderNotice')}
          </p>
        )}
      </div>
    </section>
  );
}

export default TestimonialsPanel;
