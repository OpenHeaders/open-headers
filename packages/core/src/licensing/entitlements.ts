/**
 * Entitlement vocabulary + the free-tier seat constant
 * (the licensing plan §2–§4).
 *
 * Entitlements are capability strings, never plan booleans. v1 licenses
 * carry an empty `entitlements` array — `seats` is the only live claim —
 * but the vocabulary is reserved now so a future paid debut of any of
 * these capabilities is a signing-config change, not a schema change.
 * Verifiers tolerate strings outside this list (a newer control plane
 * may sign vocabulary an older client hasn't heard of yet).
 */

export const RESERVED_ENTITLEMENTS = ['mock-server', 'workflows', 'scim', 'groups', 'audit-forwarding'] as const;

export type ReservedEntitlement = (typeof RESERVED_ENTITLEMENTS)[number];

/**
 * Active daemon users every host admits free, with or without a
 * license — a license's seats are paid for on top of these. The seat
 * gate compares against `FREE_SEAT_LIMIT + license.seats`
 * (`seatLimitFromLicenseSnapshot`); degradation after grace reverts to
 * this limit for NEW user creation only.
 */
export const FREE_SEAT_LIMIT = 6;

/**
 * Active service accounts an unlicensed daemon admits (the
 * access-foundation plan decision e). Purely an abuse bound so an
 * unlicensed server cannot mint unlimited token-holding identities —
 * ANY paid org license lifts the cap entirely (no per-account pricing,
 * no SKU, no override field); a personal seat never feeds it. Same gate
 * posture as human seats: refuses NEW creates only.
 */
export const FREE_SERVICE_ACCOUNT_LIMIT = 6;
