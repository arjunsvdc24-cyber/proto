// apps/api/src/lib/portfolio-visibility.ts
// Centralized rule for "can the viewer see this profile?".
//
// Rule:
//   - If the profile is public, anyone can see it.
//   - If the profile is private, only the owner can see it.
//   - If there's no profile row at all, treat it as private (default).
//
// Used by:
//   - routes/portfolio.ts (the existing single-profile fetch)
//   - routes/recruiters.candidates.ts (the public alias)
//
// Not used for:
//   - List endpoints (e.g. /recruiters/search) — those filter at the query
//     level via `profile.isPublic = true` and don't need this helper.

export interface VisibilityInput {
  /** The profile row, or null if the user never created one. */
  profile: { isPublic: boolean } | null;
  /** The DB-side user id of the viewer, or null if unauthenticated. */
  viewerId: string | null;
  /** The DB-side user id of the profile's owner. */
  ownerId: string;
}

export interface VisibilityResult {
  /** True if the viewer is allowed to see this profile. */
  allowed: boolean;
  /** True if the viewer IS the owner (independent of the isPublic flag). */
  isOwner: boolean;
}

export function assertPublicOrOwner(input: VisibilityInput): VisibilityResult {
  const isOwner = input.viewerId === input.ownerId;
  const isPublic = input.profile?.isPublic ?? false;
  return {
    allowed: isOwner || isPublic,
    isOwner,
  };
}
