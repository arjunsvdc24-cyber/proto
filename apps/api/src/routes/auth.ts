// apps/api/src/routes/auth.ts
// Keycloak OIDC auth — login redirect, token exchange, refresh, logout, /me, /me/skills, /me/track-preferences.
//
// Flow:
//   1. Web app redirects user to /auth/login?next=/profile
//   2. We 302 them to Keycloak's /auth endpoint with state + PKCE
//   3. Keycloak redirects back to /auth/callback?code=…&state=…
//   4. We exchange code → tokens, set HttpOnly refresh cookie, return access token in JSON
//   5. Web app stores access token in memory (NOT localStorage), uses it on /api/* Authorization headers
//   6. /api/auth/refresh rotates access token using the refresh cookie
//   7. /api/auth/logout calls Keycloak's logout endpoint and clears the cookie

import type { FastifyPluginAsync } from 'fastify';
import crypto from 'node:crypto';
import { prisma } from 'db';
import { sendWelcomeMailIfMissing } from '../services/welcome-mail.js';

const KEYCLOAK_ISSUER = process.env.KEYCLOAK_ISSUER ?? 'http://localhost:8080/realms/dreamclerk';
const KEYCLOAK_INTERNAL_ISSUER = process.env.KEYCLOAK_INTERNAL_ISSUER ?? KEYCLOAK_ISSUER;
const KEYCLOAK_CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID ?? 'dreamclerk-web';
const KEYCLOAK_CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET ?? '';
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
const REFRESH_COOKIE = 'dc_refresh';
const STATE_COOKIE = 'dc_state';

interface OidcDiscovery {
  authorization_endpoint: string;
  token_endpoint: string;
  end_session_endpoint: string;
  jwks_uri: string;
}

let _discovery: OidcDiscovery | null = null;
let _discoveryAt = 0;
const DISCOVERY_TTL_MS = 10 * 60 * 1000;

async function getDiscovery(): Promise<OidcDiscovery> {
  const now = Date.now();
  if (_discovery && now - _discoveryAt < DISCOVERY_TTL_MS) return _discovery;
  const url = `${KEYCLOAK_INTERNAL_ISSUER}/.well-known/openid-configuration`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Keycloak discovery failed: ${res.status}`);
  _discovery = (await res.json()) as OidcDiscovery;
  _discoveryAt = now;
  return _discovery;
}

function makeState(): string {
  return crypto.randomBytes(24).toString('base64url');
}

const authRoutes: FastifyPluginAsync = async (app) => {
  // OIDC config (used by the web app to build the auth URL on the client)
  app.get('/config', async () => ({
    issuer: KEYCLOAK_ISSUER,
    clientId: KEYCLOAK_CLIENT_ID,
    authorizationEndpoint: `${KEYCLOAK_ISSUER}/protocol/openid-connect/auth`,
    tokenEndpoint: `${KEYCLOAK_ISSUER}/protocol/openid-connect/token`,
    endSessionEndpoint: `${KEYCLOAK_ISSUER}/protocol/openid-connect/logout`,
    webOrigin: WEB_ORIGIN,
  }));

  /**
   * GET /auth/login?next=/profile
   * 302 the user to Keycloak. We don't actually do the PKCE dance on the server
   * because the public client (dreamclerk-web) keeps the verifier client-side.
   * The web app computes the URL itself using the /auth/config response and the
   * verifier, then navigates. This endpoint exists as a server-side fallback /
   * test hook.
   *
   * In dev mode (NODE_ENV === 'development' OR unset), a special `dev=1` query
   * param auto-issues a dev token + sets the refresh cookie, then redirects to
   * `next`. This lets the SPA walk the full user journey without Keycloak.
   * We do NOT use !== 'production' because a misconfigured prod env would let
   * any client mint itself as any sub.
   */
  const env = process.env.NODE_ENV ?? '';
  const isDevEnv = env === 'development' || env === '';

  app.get('/login', async (request, reply) => {
    const q = request.query as { next?: string; dev?: string };
    const next = q.next ?? '/profile';
    const isDev = isDevEnv && q.dev === '1';

    if (isDev) {
      // Auto-provision a dev user and return a dev access token via the
      // refresh-cookie path (so the SPA's normal /auth/refresh + /auth/me
      // flow Just Works).
      const sub = 'demo-user-arjun';
      const user = await prisma.user.upsert({
        where: { keycloakSub: sub },
        create: {
          keycloakSub: sub,
          email: 'arjun.demo@dreamclerk.local',
          name: 'Arjun Demo',
          givenName: 'Arjun',
          familyName: 'Demo',
          roles: ['student'],
        },
        update: { name: 'Arjun Demo' },
      });
      await sendWelcomeMailIfMissing(user);
      const accessToken = `dev:${user.keycloakSub}:${user.email}:${user.givenName ?? ''}:${user.familyName ?? ''}`;
      const refreshSecret = process.env.REFRESH_SECRET ?? 'dev-refresh-secret';
      const refreshToken = `dev-refresh:${user.keycloakSub}:${Date.now()}`;
      reply.setCookie(REFRESH_COOKIE, refreshToken, {
        path: '/auth',
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        maxAge: 7 * 24 * 60 * 60, // 7 days
      });
      // Send the access token via a tiny inline HTML page that posts back to
      // the SPA — or simply redirect with a hash fragment the SPA picks up.
      // We use the hash fragment so it doesn't hit server logs.
      const target = `${WEB_ORIGIN}${next}#access_token=${encodeURIComponent(accessToken)}`;
      return reply.redirect(target);
    }

    const state = makeState();
    reply.setCookie(STATE_COOKIE, state, {
      path: '/auth',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 10 * 60, // 10 min
    });
    // Dev bypass: skip Keycloak entirely, generate access token directly
    if (isDev) {
      const sub = 'demo-user-arjun-dev';
      const user = await prisma.user.findUnique({ where: { keycloakSub: sub } }) || 
                     await prisma.user.upsert({
                       where: { keycloakSub: sub },
                       create: {
                         keycloakSub: sub,
                         email: 'demo@dreamclerk.local',
                         givenName: 'Arjun',
                         familyName: 'Dev',
                       },
                       update: {},
                     });
      const accessToken = `dev:${user.keycloakSub}`;
      return reply.redirect(`${WEB_ORIGIN}${next}#access_token=${encodeURIComponent(accessToken)}`);
    }

    const discovery = await getDiscovery();
    
    const url = new URL(discovery.authorization_endpoint);
    url.searchParams.set('client_id', KEYCLOAK_CLIENT_ID);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid profile email');
    url.searchParams.set('redirect_uri', `${WEB_ORIGIN}/auth/callback`);
    url.searchParams.set('state', `${state}::${encodeURIComponent(next)}`);
    return reply.redirect(url.toString());
  });

  /**
   * GET /auth/callback?code=…&state=…
   * Server-side callback. Exchanges the code for tokens, sets the refresh
   * cookie, and returns a JSON payload with the access token and user info
   * (so the SPA can store it in memory).
   */
  app.get('/callback', async (request, reply) => {
    const q = request.query as { code?: string; state?: string };
    if (!q.code) return reply.code(400).send({ error: 'missing_code' });
    const stateCookie = request.cookies[STATE_COOKIE];
    if (!stateCookie) return reply.code(400).send({ error: 'missing_state_cookie' });
    if (!q.state || !q.state.startsWith(stateCookie)) {
      return reply.code(400).send({ error: 'state_mismatch' });
    }
    const next = (() => {
      const parts = q.state!.split('::');
      return parts[1] ? decodeURIComponent(parts[1]) : '/profile';
    })();
    reply.clearCookie(STATE_COOKIE, { path: '/auth' });

    const discovery = await getDiscovery();
    const body = new URLSearchParams();
    body.set('grant_type', 'authorization_code');
    body.set('client_id', KEYCLOAK_CLIENT_ID);
    if (KEYCLOAK_CLIENT_SECRET) body.set('client_secret', KEYCLOAK_CLIENT_SECRET);
    body.set('code', q.code);
    body.set('redirect_uri', `${WEB_ORIGIN}/auth/callback`);

    const res = await fetch(discovery.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) {
      const errText = await res.text();
      return reply.code(502).send({ error: 'token_exchange_failed', detail: errText });
    }
    const tokens = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
      id_token?: string;
    };

    if (tokens.refresh_token) {
      reply.setCookie(REFRESH_COOKIE, tokens.refresh_token, {
        path: '/auth',
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 30 * 24 * 60 * 60, // 30 days — matches Keycloak default refresh lifetime
      });
    }

    // Decode the access token to upsert the local user row.
    const { verifyAccessToken } = await import('../plugins/auth.js');
    const verified = await verifyAccessToken(tokens.access_token);
    if (!verified.valid || !verified.user) {
      return reply.code(401).send({ error: 'invalid_access_token' });
    }
    const name =
      [verified.user.givenName, verified.user.familyName].filter(Boolean).join(' ').trim() ||
      verified.user.preferredUsername ||
      verified.user.email ||
      'DreamClerk User';
    const realmRoles = verified.user.realmRoles.length ? verified.user.realmRoles : ['student'];
    const user = await prisma.user.upsert({
      where: { keycloakSub: verified.user.keycloakSub },
      create: {
        keycloakSub: verified.user.keycloakSub,
        email: verified.user.email ?? `${verified.user.keycloakSub}@noemail.dreamclerk`,
        name,
        preferredUsername: verified.user.preferredUsername,
        givenName: verified.user.givenName,
        familyName: verified.user.familyName,
        roles: realmRoles,
      },
      update: {
        email: verified.user.email ?? undefined,
        name,
        preferredUsername: verified.user.preferredUsername ?? undefined,
        givenName: verified.user.givenName ?? undefined,
        familyName: verified.user.familyName ?? undefined,
        roles: realmRoles,
      },
    });
    await sendWelcomeMailIfMissing(user);

    return reply.send({
      accessToken: tokens.access_token,
      expiresIn: tokens.expires_in,
      idToken: tokens.id_token,
      next,
      user: verified.user,
    });
  });

  /**
   * POST /auth/refresh
   * Uses the HttpOnly refresh cookie to get a fresh access token.
   *
   * Dev short-circuit: when the cookie starts with `dev-refresh:` (the
   * format minted by `POST /login?dev=1`), we parse the embedded subject
   * and mint a fresh `dev:` access token locally. This lets the dev
   * flow run end-to-end without Keycloak running. In production
   * (NODE_ENV=production) we always go through Keycloak.
   */
  app.post('/refresh', async (request, reply) => {
    const refresh = request.cookies[REFRESH_COOKIE];
    if (!refresh) return reply.code(401).send({ error: 'no_refresh_cookie' });

    const isDev = (process.env.NODE_ENV ?? '') !== 'production';
    if (isDev && refresh.startsWith('dev-refresh:')) {
      // dev-refresh:<sub>:<issuedAt>  — minted by POST /login?dev=1.
      // Look the user up by sub and re-mint a fresh `dev:` access token.
      const parts = refresh.split(':');
      if (parts.length < 3) {
        reply.clearCookie(REFRESH_COOKIE, { path: '/auth' });
        return reply.code(401).send({ error: 'invalid_dev_refresh' });
      }
      const sub = parts[1];
      const user = await prisma.user.findUnique({ where: { keycloakSub: sub } });
      if (!user) {
        reply.clearCookie(REFRESH_COOKIE, { path: '/auth' });
        return reply.code(401).send({ error: 'dev_user_not_found' });
      }
      const accessToken = `dev:${user.keycloakSub}:${user.email ?? ''}:${user.givenName ?? ''}:${user.familyName ?? ''}`;
      // Refresh the dev refresh-token cookie so the window doesn't expire.
      const newRefresh = `dev-refresh:${user.keycloakSub}:${Date.now()}`;
      reply.setCookie(REFRESH_COOKIE, newRefresh, {
        path: '/auth',
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        maxAge: 30 * 24 * 60 * 60,
      });
      return reply.send({ accessToken, expiresIn: 3600 });
    }

    const discovery = await getDiscovery();
    const body = new URLSearchParams();
    body.set('grant_type', 'refresh_token');
    body.set('client_id', KEYCLOAK_CLIENT_ID);
    if (KEYCLOAK_CLIENT_SECRET) body.set('client_secret', KEYCLOAK_CLIENT_SECRET);
    body.set('refresh_token', refresh);
    const res = await fetch(discovery.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) {
      reply.clearCookie(REFRESH_COOKIE, { path: '/auth' });
      return reply.code(401).send({ error: 'refresh_failed' });
    }
    const tokens = (await res.json()) as { access_token: string; expires_in: number; refresh_token?: string };
    if (tokens.refresh_token) {
      reply.setCookie(REFRESH_COOKIE, tokens.refresh_token, {
        path: '/auth',
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 30 * 24 * 60 * 60,
      });
    }
    return reply.send({ accessToken: tokens.access_token, expiresIn: tokens.expires_in });
  });

  /**
   * POST /auth/logout
   * Calls Keycloak's logout endpoint, clears the refresh cookie.
   */
  app.post('/logout', async (request, reply) => {
    const refresh = request.cookies[REFRESH_COOKIE];
    reply.clearCookie(REFRESH_COOKIE, { path: '/auth' });
    if (refresh) {
      const discovery = await getDiscovery();
      const body = new URLSearchParams();
      body.set('client_id', KEYCLOAK_CLIENT_ID);
      if (KEYCLOAK_CLIENT_SECRET) body.set('client_secret', KEYCLOAK_CLIENT_SECRET);
      body.set('refresh_token', refresh);
      // Best-effort. Keycloak's logout endpoint may return 200 or 204; we don't care.
      await fetch(discovery.end_session_endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      }).catch(() => {});
    }
    return reply.send({ ok: true });
  });

  // ─── Authenticated routes ─────────────────────────────────────────────────

  /** GET /auth/me — current user record from DB (joined with profile + active assignment). */
  app.get('/me', { preHandler: app.authenticate }, async (request, reply) => {
    const u = request.authUser!;
    const user = await prisma.user.findUnique({
      where: { keycloakSub: u.keycloakSub },
      include: {
        profile: true,
        roleAssignments: {
          where: { status: 'active' },
          include: { track: { include: { company: true } } },
          take: 1,
        },
      },
    });
    if (!user) return reply.code(404).send({ error: 'user_not_found' });
    const active = user.roleAssignments[0];
    return reply.send({
      id: user.id,
      keycloakSub: user.keycloakSub,
      email: user.email,
      preferredUsername: user.preferredUsername,
      givenName: user.givenName,
      familyName: user.familyName,
      roles: user.roles,
      profile: user.profile,
      // Surfaces the active company slug so the JargonProvider can pull the
      // company-specific wiki glossary. Null when the user is not yet hired.
      companySlug: active?.track.company.slug ?? null,
      companyName: active?.track.company.name ?? null,
    });
  });

  /** PATCH /auth/me — update editable profile fields. */
  app.patch('/me', { preHandler: app.authenticate }, async (request, reply) => {
    const u = request.authUser!;
    const body = request.body as {
      givenName?: string;
      familyName?: string;
      preferredUsername?: string;
    };
    const user = await prisma.user.update({
      where: { keycloakSub: u.keycloakSub },
      data: {
        givenName: body.givenName ?? undefined,
        familyName: body.familyName ?? undefined,
        preferredUsername: body.preferredUsername ?? undefined,
      },
    });
    return reply.send({ ok: true, user: { id: user.id, preferredUsername: user.preferredUsername } });
  });

  /** PUT /auth/me/skills — replace the user's skill list. */
  app.put('/me/skills', { preHandler: app.authenticate }, async (request, reply) => {
    const u = request.authUser!;
    const body = request.body as { skills: string[] };
    if (!Array.isArray(body.skills)) return reply.code(400).send({ error: 'skills_must_be_array' });
    const user = await prisma.user.findUnique({ where: { keycloakSub: u.keycloakSub } });
    if (!user) return reply.code(404).send({ error: 'user_not_found' });
    const profile = await prisma.profile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, skills: body.skills, trackPreferences: [] },
      update: { skills: body.skills },
    });
    return reply.send({ ok: true, skills: profile.skills });
  });

  /** PUT /auth/me/track-preferences — replace the user's preferred track slugs. */
  app.put('/me/track-preferences', { preHandler: app.authenticate }, async (request, reply) => {
    const u = request.authUser!;
    const body = request.body as { trackPreferences: string[] };
    if (!Array.isArray(body.trackPreferences))
      return reply.code(400).send({ error: 'trackPreferences_must_be_array' });
    const user = await prisma.user.findUnique({ where: { keycloakSub: u.keycloakSub } });
    if (!user) return reply.code(404).send({ error: 'user_not_found' });
    const profile = await prisma.profile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, skills: [], trackPreferences: body.trackPreferences },
      update: { trackPreferences: body.trackPreferences },
    });
    return reply.send({ ok: true, trackPreferences: profile.trackPreferences });
  });

  /**
   * PUT /auth/me/profile-visibility — toggle whether the user's portfolio
   * is visible to recruiters on the public /recruiter search page.
   * Body: { isPublic: boolean }
   * Used by the "Make my portfolio public" toggle in the web ProfilePage.
   */
  app.put('/me/profile-visibility', { preHandler: app.authenticate }, async (request, reply) => {
    const u = request.authUser!;
    const body = request.body as { isPublic: boolean };
    if (typeof body?.isPublic !== 'boolean') {
      return reply.code(400).send({ error: 'isPublic_required_boolean' });
    }
    const user = await prisma.user.findUnique({ where: { keycloakSub: u.keycloakSub } });
    if (!user) return reply.code(404).send({ error: 'user_not_found' });
    const profile = await prisma.profile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, skills: [], trackPreferences: [], isPublic: body.isPublic },
      update: { isPublic: body.isPublic },
    });
    return reply.send({ ok: true, isPublic: profile.isPublic });
  });
};

export default authRoutes;
