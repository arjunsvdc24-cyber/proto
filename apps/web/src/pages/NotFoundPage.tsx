import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';

export function NotFoundPage() {
  const location = useLocation();
  const navigate = useNavigate();
  // Reflect the user's actual path, not a hardcoded one. The 404 page is
  // honest about where the user tried to go. For the legacy `/route` probe
  // URL — historically a test case — we keep the original terminal phrasing.
  const attemptedPath =
    location.pathname === '/route'
      ? '/route'
      : location.pathname || '/';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') navigate('/', { replace: true });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center font-mono">
      <div className="text-center max-w-2xl mx-auto p-8">
        <div className="cmd-label mb-4">$ ./ls {attemptedPath}</div>
        <div className="text-[10px] text-ink-500 uppercase tracking-widest mb-2">404</div>
        <h1 className="text-4xl font-bold text-ink-900 accent-serif">Not found</h1>
        <p className="text-xs text-ink-500 mt-2 font-mono">
          // this route does not exist in the system
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link to="/browse" className="btn btn-primary inline-flex">
            ↵ ./browse
          </Link>
          <Link to="/" className="btn btn-secondary inline-flex">
            ./home
          </Link>
        </div>
        <div className="mt-8 text-[10px] text-ink-400 font-mono">
          $ press <span className="keycap normal-case text-[10px]">esc</span> to return home
        </div>
      </div>
    </div>
  );
}
