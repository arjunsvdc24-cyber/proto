// apps/web/src/auth/auth-context.tsx
// AuthContext — wraps the Keycloak OIDC flow + token lifecycle.
//
// Design:
// - Access token is stored ONLY in React state (memory). Never localStorage.
// - Refresh token lives in an HttpOnly cookie (set by the API).
// - We hit /auth/refresh before the token expires (at 75% of expires_in).
// - On logout, clear state and call /auth/logout.

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
  type ReactNode,
} from 'react';

export interface AuthUser {
  id: string;
  keycloakSub: string;
  email: string;
  preferredUsername?: string;
  givenName?: string;
  familyName?: string;
  roles: string[];
  profile: {
    skills: string[];
    domains: string[];
    trackPreferences: string[];
    education?: string | null;
    bio?: string | null;
    isPublic?: boolean;
  } | null;
  // Slug of the company the user is currently "hired" at (active assignment).
  // Used by the JargonProvider to load the right glossary. Null when not hired.
  companySlug?: string | null;
  companyName?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  loading: boolean;
  login: () => void;
  devLogin: () => void;
  logout: () => Promise<void>;
  refreshNow: () => Promise<boolean>;
  apiFetch: (path: string, opts?: RequestInit) => Promise<Response>;
  setUser: (u: AuthUser | null) => void;
  setAccessToken: (t: string | null) => void;
}

import { getApiBase } from '../lib/api-base';

const API_BASE = getApiBase();
const AUTH_BASE = `${API_BASE}/auth`;

const AuthContext = createContext<AuthContextValue>(null!);

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleRefresh(expiresInSec: number, refreshFn: () => Promise<boolean>) {
  if (refreshTimer) clearTimeout(refreshTimer);
  const ms = Math.max(0, expiresInSec * 1000 * 0.75 - 5_000); // at 75% of lifetime
  refreshTimer = setTimeout(() => { void refreshFn(); }, ms);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // The latest token in a ref so apiFetch can read it without re-creating the closure.
  const tokenRef = useRef<string | null>(null);
  useEffect(() => { tokenRef.current = accessToken; }, [accessToken]);

  const refreshNow = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch(`${AUTH_BASE}/refresh`, { method: 'POST', credentials: 'include' });
      if (!res.ok) return false;
      const data = (await res.json()) as { accessToken: string; expiresIn: number };
      setAccessToken(data.accessToken);
      tokenRef.current = data.accessToken;
      scheduleRefresh(data.expiresIn, refreshNow);
      return true;
    } catch {
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
    setUser(null);
    setAccessToken(null);
    tokenRef.current = null;
    try {
      await fetch(`${AUTH_BASE}/logout`, { method: 'POST', credentials: 'include' });
    } catch { /* best effort */ }
  }, []);

  const apiFetch = useCallback(
    async (path: string, opts?: RequestInit): Promise<Response> => {
      // The Vite dev proxy and the Vercel production rewrite both key on
      // the /api prefix. Callers pass a logical path like "/companies" or
      // "/sprints/active" — we wrap it in /api/... here so a request to
      // /companies doesn't fall through to the SPA's index.html (which
      // would return HTML, causing "Unexpected token <" JSON errors).
      // If the caller already prefixed /api, don't double it.
      const apiPath = path.startsWith('/api/') || path === '/api'
        ? path
        : `/api${path.startsWith('/') ? path : `/${path}`}`;
      const doFetch = (token: string | null) =>
        fetch(`${API_BASE}${apiPath}`, {
          ...opts,
          headers: {
            ...(opts?.headers as Record<string, string> | undefined),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          credentials: 'include',
        });

      let res = await doFetch(tokenRef.current);
      if (res.status === 401) {
        const refreshed = await refreshNow();
        if (refreshed) res = await doFetch(tokenRef.current);
      }
      return res;
    },
    [refreshNow],
  );

  // On mount: pick up access token from hash fragment (dev login path),
  // then try to get the user from /auth/refresh (cookie) + /auth/me.
  useEffect(() => {
    (async () => {
      // Pick up dev-mode access token from URL hash
      // e.g. /profile#access_token=dev:…:…
      const hash = window.location.hash.replace(/^#/, '');
      if (hash) {
        const params = new URLSearchParams(hash);
        const tok = params.get('access_token');
        if (tok) {
          setAccessToken(tok);
          tokenRef.current = tok;
          // Clean the hash from the URL
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      }

      // If we have a token, fetch /me
      if (tokenRef.current) {
        try {
          const meRes = await fetch(`${API_BASE}/auth/me`, {
            headers: { Authorization: `Bearer ${tokenRef.current}` },
            credentials: 'include',
          });
          if (meRes.ok) {
            const me = (await meRes.json()) as AuthUser;
            setUser(me);
            setLoading(false);
            return;
          }
        } catch { /* fall through to refresh */ }
      }

      // Fall back to cookie-based refresh
      const refreshed = await refreshNow();
      if (!refreshed) {
        setLoading(false);
        return;
      }
      try {
        const meRes = await fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${tokenRef.current ?? ''}` },
          credentials: 'include',
        });
        if (meRes.ok) {
          const me = (await meRes.json()) as AuthUser;
          setUser(me);
        }
      } catch { /* silent */ }
      setLoading(false);
    })();
    return () => { if (refreshTimer) clearTimeout(refreshTimer); };
  }, [refreshNow]);

  const login = useCallback(() => {
    // Real OIDC redirect to Keycloak — handled server-side by /auth/login.
    // In dev, this exercises the full discovery / authorization dance so
    // config issues don't hide behind the dev shortcut.
    window.location.href = `${AUTH_BASE}/login?next=/profile`;
  }, []);

  const devLogin = useCallback(() => {
    // Dev-only: auto-issue a token + cookie without Keycloak. The API mints a
    // `dev:…` access token, sets the dc_refresh cookie, and 302s to /profile
    // with the token in the hash so AuthProvider picks it up on mount.
    window.location.href = `${AUTH_BASE}/login?next=/profile&dev=1`;
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, accessToken, loading, login, devLogin, logout, refreshNow, apiFetch, setUser, setAccessToken }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
