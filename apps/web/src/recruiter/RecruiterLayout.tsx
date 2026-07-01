// apps/web/src/recruiter/RecruiterLayout.tsx
// Public shell for the recruiter dashboard. No auth required — this is
// the public face of the marketplace (10.5 Slice A).
//
// Renders a top bar with the brand + a "Post a job" placeholder CTA,
// then the page body. Footer is a thin attribution line.

import { Outlet, Link } from 'react-router-dom';
import { Briefcase } from 'lucide-react';

export function RecruiterLayout() {
  return (
    <div className="min-h-full flex flex-col bg-ink-50">
      <header className="border-b border-ink-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-ink-900" />
            <Link to="/recruiter/search" className="font-semibold text-ink-900">
              DreamClerk · Recruiter
            </Link>
          </div>
          <div className="text-xs text-ink-500">
            Public marketplace — only candidates who opted in appear here.
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-ink-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-3 text-xs text-ink-400">
          Candidates are pre-screened. All certificates are cryptographically signed on-chain.
        </div>
      </footer>
    </div>
  );
}