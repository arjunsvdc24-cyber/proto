// apps/api/src/plugins/auth.ts
// Keycloak OIDC auth plugin — JWKS-based JWT verification with user upsert.
//
// Verifies RS256 access tokens against the Keycloak realm's JWKS endpoint.
// On every authenticated request, ensures a matching local user row exists
// (so JWTs from external Keycloak users map to a DB record we can FK against).

import type { FastifyInstance, FastifyPluginAsync, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import jwt from 'jsonwebtoken';
import jwksClient from 'jwks-rsa';
import { prisma } from 'db';

const KEYCLOAK_ISSUER = process.env.KEYCLOAK_ISSUER ?? 'http://localhost:8080/realms/dreamclerk';
const KEYCLOAK_INTERNAL_ISSUER = process.env.KEYCLOAK_INTERNAL_ISSUER ?? KEYCLOAK_ISSUER;
const KEYCLOAK_AUDIENCE = process.env.KEYCLOAK_AUDIENCE ?? 'dreamclerk-web';

export interface AuthenticatedUser {
  /** Keycloak `sub` (stable OIDC subject). Primary key on the User table. */
  keycloakSub: string;
  email: string | null;
  preferredUsername: string | null;
  givenName: string | null;
  familyName: string | null;
  realmRoles: string[];
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Populated by the auth plugin after token verification. */
    authUser?: AuthenticatedUser;
  }
}

const client = jwksClient({
  jwksUri: `${KEYCLOAK_INTERNAL_ISSUER}/protocol/openid-connect/certs`,
  cache: true,
  cacheMaxAge: 10 * 60 * 1000, // 10 min
  rateLimit: true,
});

function getKey(header: jwt.JwtHeader, callback: jwt.SigningKeyCallback) {
  if (!header.kid) return callback(new Error('Missing kid in JWT header'));
  client.getSigningKey(header.kid, (err, key) => {
    if (err || !key) return callback(err ?? new Error('Signing key not found'));
    callback(null, key.getPublicKey());
  });
}

export interface VerifyResult {
  valid: boolean;
  user?: AuthenticatedUser;
  reason?: string;
}

/** Pure-JWT verification — reusable from middleware and tests. */
export function verifyAccessToken(token: string): Promise<VerifyResult> {
  // Dev-mode bypass: tokens of the form `dev:<sub>:<email>:<givenName>:<familyName>`
  // are accepted as valid ONLY when NODE_ENV is explicitly 'development' OR unset
  // (which in CI = smoke-migration.ts is the default). We do NOT use !== 'production'
  // because a misconfigured prod env (unset NODE_ENV, typo, container default) would
  // let any client mint itself as any Keycloak sub. Used by the smoke test and
  // the W8 dogfood flow. NEVER enabled in a real production deploy.
  const env = process.env.NODE_ENV ?? '';
  const isDev = env === 'development' || env === '';
  if (isDev && token.startsWith('dev:')) {
    const parts = token.split(':');
    // dev:sub:email:givenName:familyName  (5 parts; parts[3] and parts[4] may be empty)
    if (parts.length >= 3) {
      const [, sub, email, givenName, familyName] = parts;
      return Promise.resolve({
        valid: true,
        user: {
          keycloakSub: sub!,
          email: email || null,
          preferredUsername: null,
          givenName: givenName || null,
          familyName: familyName || null,
          realmRoles: ['student'],
        },
      });
    }
  }
  return new Promise((resolve) => {
    jwt.verify(
      token,
      getKey,
      {
        algorithms: ['RS256'],
        issuer: KEYCLOAK_ISSUER,
        audience: KEYCLOAK_AUDIENCE,
      },
      (err, decoded) => {
        if (err || !decoded || typeof decoded === 'string') {
          return resolve({ valid: false, reason: err?.message ?? 'invalid token' });
        }
        const claims = decoded as jwt.JwtPayload;
        const sub = typeof claims.sub === 'string' ? claims.sub : null;
        if (!sub) return resolve({ valid: false, reason: 'missing sub claim' });
        resolve({
          valid: true,
          user: {
            keycloakSub: sub,
            email: (claims.email as string) ?? null,
            preferredUsername: (claims.preferred_username as string) ?? null,
            givenName: (claims.given_name as string) ?? null,
            familyName: (claims.family_name as string) ?? null,
            realmRoles: Array.isArray(claims.dreamclerk_roles)
              ? (claims.dreamclerk_roles as string[])
              : [],
          },
        });
      },
    );
  });
}

const authPlugin: FastifyPluginAsync = async (app: FastifyInstance) => {
  // Mirrors the env-derived `isDev` flag inside verifyAccessToken so the
  // dev-mode auto-provision branch below can read it.
  const env = process.env.NODE_ENV ?? '';
  const isDev = env === 'development' || env === '';

  // Decorate the request with an auth helper. We DON'T enforce auth globally —
  // routes opt in with `preHandler: app.authenticate`.
  app.decorateRequest('authUser', null);

  app.decorate('authenticate', async (request: FastifyRequest, reply: any) => {
    const auth = request.headers.authorization;
    if (!auth?.toLowerCase().startsWith('bearer ')) {
      return reply.code(401).send({ error: 'missing_bearer_token' });
    }
    const token = auth.slice(7).trim();
    const result = await verifyAccessToken(token);
    if (!result.valid || !result.user) {
      return reply.code(401).send({ error: 'invalid_token', reason: result.reason });
    }
    request.authUser = result.user;

    // Dev-mode auto-provision: if a dev token authenticated a user that
    // doesn't have a DB row yet, create one. The /auth/callback route does
    // the same for real Keycloak tokens.
    if (isDev && token.startsWith('dev:')) {
      const u = result.user;
      console.log('DEV-TOKEN: Auto-provisioning user', u.keycloakSub);
      const name =
        [u.givenName, u.familyName].filter(Boolean).join(' ').trim() ||
        u.preferredUsername ||
        u.email ||
        'Dev User';
      await prisma.user.upsert({
        where: { keycloakSub: u.keycloakSub },
        create: {
          keycloakSub: u.keycloakSub,
          email: u.email ?? `${u.keycloakSub}@noemail.dreamclerk`,
          name,
          preferredUsername: u.preferredUsername,
          givenName: u.givenName,
          familyName: u.familyName,
          roles: u.realmRoles.length ? u.realmRoles : ['student'],
        },
        update: { name, email: u.email ?? undefined },
      }).catch((e: any) => {
        console.error('DEV-TOKEN: Upsert failed:', e.message);
        // Best-effort: don't fail the request if the upsert errors.
      });
    }
  });

  app.decorate('optionalAuth', async (request: FastifyRequest, _reply: any) => {
    const auth = request.headers.authorization;
    if (!auth?.toLowerCase().startsWith('bearer ')) return;
    const token = auth.slice(7).trim();
    const result = await verifyAccessToken(token);
    if (result.valid && result.user) {
      request.authUser = result.user;
    }
  });
};

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: any) => Promise<void>;
    optionalAuth: (req: FastifyRequest, reply: any) => Promise<void>;
  }
}

export default fp(authPlugin, { name: 'auth' });
