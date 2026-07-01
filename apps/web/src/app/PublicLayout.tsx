// apps/web/src/app/PublicLayout.tsx
// Layout for unauthenticated marketing pages (Landing, Register).
// Terminal-native: wordmark in logo font, nav buttons as keycaps,
// paper bg, no shadow.
import { Link, Outlet } from 'react-router-dom';

export function PublicLayout() {
  return (
    <div className="min-h-screen bg-[#f4f1ea] text-ink-900 flex flex-col font-mono">
      <header className="border-b border-ink-300 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/" className="wordmark text-lg tracking-tight">
            DreamClerk
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            <Link
              to="/login"
              className="keycap"
            >
              I already have an account
            </Link>
            <Link
              to="/register"
              className="btn btn-primary"
            >
              ↵ Get hired
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
