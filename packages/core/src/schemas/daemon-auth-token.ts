/**
 * `DaemonAuthToken` — one long-lived peer access credential the desktop
 * daemon recognizes (U3.2, the unified-oracle model §4.2 +
 * the data-plane topologies design §11.4 Phase D LAN solo).
 *
 * Only the hash of the secret survives in storage. The raw secret is
 * returned exactly once at mint time so the admin can copy it; from
 * then on, the validator constant-time-compares an inbound secret's
 * hash against the persisted hash.
 *
 * Tokens are independent per device: an admin generates one per peer
 * they want to admit (or one per role, depending on policy). Revoke is
 * a soft delete (`revokedAt` timestamp) so audit history stays intact.
 */

import * as v from 'valibot';

import { DaemonClientFactsSchema } from './daemon-client-facts';

/**
 * What the token IS: an operator-minted long-lived credential
 * (`apiToken` — generate/pair/rotate/CLI `show-token`), an SSO-minted
 * login session (`session` — only `completeLogin` stamps it), or a
 * native-messaging bootstrap mint (`nmSession` — the verified-browser
 * handoff; short-lived, re-minted per bootstrap with prior
 * same-identity mints revoked). Admin surfaces group on this marker;
 * nothing sniffs labels.
 */
export const DaemonAuthTokenKindSchema = v.picklist(['session', 'apiToken', 'nmSession']);

export const DaemonAuthTokenSchema = v.object({
  /** UUIDv7 identifier — the public handle for revoke / list operations. */
  id: v.pipe(v.string(), v.minLength(1)),
  /** Hex-encoded SHA-256 of the raw secret. */
  tokenHash: v.pipe(v.string(), v.minLength(1)),
  /** Optional admin-supplied label (e.g. "alice's phone", "CI runner"). */
  label: v.optional(v.string()),
  /**
   * The daemon-local user this token authenticates (`OH.daemonUsers`).
   * Absent on unbound tokens (every pre-team mint, plain `show-token`) —
   * those resolve to the daemon operator's own user at admission time,
   * so the solo tier's behavior is unchanged.
   */
  userId: v.optional(v.string()),
  /**
   * See {@link DaemonAuthTokenKindSchema}. Absent only on rows minted
   * before the marker existed — treated as `apiToken` (every mint path
   * except the OIDC login was an operator mint).
   */
  kind: v.optional(DaemonAuthTokenKindSchema),
  /**
   * ms-since-epoch after which validation refuses this token. Absent =
   * never expires (every operator-minted token). OIDC-minted session
   * tokens carry one so an SSO session cannot outlive its configured
   * lifetime without re-authenticating against the IdP.
   */
  expiresAt: v.optional(v.pipe(v.number(), v.integer())),
  /**
   * `nmSession` only: the calling extension install's stable id, so a
   * re-bootstrap revokes exactly its predecessor mint (same browser
   * profile) and never a sibling profile's live token. A scoping key,
   * not an identity proof — identity is the OS-verified caller chain.
   */
  nmInstallId: v.optional(v.string()),
  /**
   * A session the authorization server issued to a registered client
   * (the desktop app, the extension, the CLI): that client's id. Absent
   * on a browser sign-in and on every operator mint — the one fact that
   * tells a person's own sign-in from a session a client was handed.
   */
  issuedToClientId: v.optional(v.string()),
  /**
   * The browser sign-in whose holder pressed Allow for this session.
   * Absent where no session approved it (the server page's credential
   * form, a provider sign-in). A revoke of that sign-in ends this row
   * with it.
   */
  approvedByTokenId: v.optional(v.string()),
  /** ms-since-epoch of mint. */
  createdAt: v.pipe(v.number(), v.integer()),
  /** ms-since-epoch of the most recent successful HELLO validation; null until first use. */
  lastUsedAt: v.union([v.pipe(v.number(), v.integer()), v.null()]),
  /** ms-since-epoch of revoke; null while active. */
  revokedAt: v.union([v.pipe(v.number(), v.integer()), v.null()]),
  /**
   * What the client presenting this token last said of itself. Absent
   * until a client says something: a token never used, or used only by
   * clients that predate the facts.
   */
  client: v.optional(DaemonClientFactsSchema),
});
