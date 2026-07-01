// apps/web/src/pages/LoginPage.tsx
// Landing → /login. Kicks off the Keycloak OIDC login flow.
// In dev (Vite), also exposes a one-click "Dev sign-in" that auto-issues a
// dev token and skips the Keycloak round-trip.
// Terminal-native: command-label header, keycap submit, dot idle indicator.

import { useAuth } from '../auth/auth-context';
import { Navigate } from 'react-router-dom';
import { useT } from '../i18n/useT';

export default function LoginPage() {
  const { user, loading, login, devLogin } = useAuth();
  const t = useT();
  if (loading) return <div className="p-8 text-ink-500 font-mono">$ loading session…</div>;
  if (user) return <Navigate to="/profile" replace />;

  const isDev = import.meta.env.DEV;

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-6 font-mono">
      <div className="w-full max-w-md terminal-window">
        <div className="terminal-header">
          <div className="flex items-center gap-2">
            <span>●</span>
            <span>●</span>
            <span>●</span>
            <span className="ml-2">$ auth/login</span>
          </div>
          <div className="text-ink-500 text-[10px]">bash</div>
        </div>
        <div className="terminal-body p-6 text-center">
          <p className="text-[10px] text-ink-500 uppercase tracking-wider">
            {t('landing.brand')}
          </p>
          <h1 className="mt-2 text-3xl font-bold mb-2">{t('login.title')}</h1>
          <p className="text-xs text-ink-500 mb-6 max-w-sm mx-auto">
            {t('login.sub')}
          </p>
          <div className="flex flex-col gap-2 items-stretch">
            <button
              onClick={login}
              className="btn btn-primary px-6 py-3"
            >
              ↵ {t('login.ctaKeycloak')}
            </button>
            {isDev && (
              <button
                onClick={devLogin}
                className="keycap-active px-6 py-2 text-xs"
              >
                ◐ Dev sign-in (skip Keycloak)
              </button>
            )}
          </div>
          <div className="mt-6 text-[10px] text-ink-500 font-mono">
            {t('login.newHere')}{' '}
            <button onClick={login} className="underline hover:text-ink-900">
              $ register
            </button>
            {' '}— the same flow will register you on first sign-in.
          </div>
        </div>
      </div>
    </div>
  );
}
