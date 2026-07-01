// apps/web/src/pages/AuthCallbackPage.tsx
// /auth/callback?code=…&state=…
// The Keycloak OIDC redirect lands here. We POST the code to the API, which
// exchanges it and sets the refresh cookie. Then we jump to the `next` route.

import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';
import { useT } from '../i18n/useT';
import { getApiBase } from '../lib/api-base';

const API_BASE = getApiBase();

export default function AuthCallbackPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { refreshNow } = useAuth();
  const t = useT();

  useEffect(() => {
    const code = params.get('code');
    const state = params.get('state');
    const error = params.get('error');
    if (error) {
      console.error('Keycloak error', error, params.get('error_description'));
      nav(`/login?error=${encodeURIComponent(error)}`, { replace: true });
      return;
    }
    if (!code || !state) {
      nav('/login?error=missing_code', { replace: true });
      return;
    }
    (async () => {
      const res = await fetch(
        `${API_BASE}/auth/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`,
        { credentials: 'include' },
      );
      if (!res.ok) {
        nav('/login?error=callback_failed', { replace: true });
        return;
      }
      const data = (await res.json()) as { next?: string };
      // Hit /auth/refresh so the AuthContext picks up the new refresh cookie state.
      const ok = await refreshNow();
      if (!ok) {
        nav('/login?error=refresh_failed', { replace: true });
        return;
      }
      nav(data.next ?? '/profile', { replace: true });
    })();
  }, [params, nav, refreshNow]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center text-ink-500 font-mono">
      <div className="text-center">
        <div className="cmd-label mb-2">$ ./auth --callback</div>
        <div className="text-sm">{t('authCallback.title')}</div>
        <div className="mt-3 flex justify-center gap-1 text-ink-900">
          <span>●</span>
          <span>●</span>
          <span>●</span>
        </div>
      </div>
    </div>
  );
}
