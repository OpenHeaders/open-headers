/**
 * Daemon auth-token persistence + helpers (U3.2,
 * the unified-oracle model §4.2 + the data-plane topologies design §11.4).
 *
 * Host-neutral surface — all storage flows through {@link hostStorage}
 * so the desktop main process and the headless-daemon binary share one
 * implementation. The extension SW won't reach this module in practice
 * (no socket bind, no token-issuance path), but the code is host-free
 * by construction.
 *
 * The persisted record only carries the SHA-256 hash of the raw secret.
 * The secret is returned to the caller exactly once (at mint time) so
 * the admin can copy + paste it into the peer's BackendPane; from that
 * point forward, validation hashes the inbound HELLO's `authToken` and
 * constant-time-compares against every non-revoked stored hash.
 *
 * Revoke is a soft delete (`revokedAt`) so the on-disk ledger keeps
 * its forensic shape — list views can show "this token, revoked at X"
 * without disturbing earlier audit-log entries that reference the id.
 */

import { hostStorage, OH } from '../storage';
import type { DaemonAuthToken, DaemonAuthTokenKind, SaidDaemonClientFacts } from '../types';
import { createMutex } from '../utils/mutex';
import { uuidv7 } from '../utils/uuidv7';

const SECRET_BYTES = 32; // 256 bits of entropy; rendered as base64url
const SECRET_PREFIX = 'oh_'; // distinguishable in user-pasted strings + logs
const HASH_ALGORITHM = 'SHA-256';

export interface MintDaemonAuthTokenInput {
  /** Optional admin-supplied label (e.g. "alice's phone", "CI runner"). */
  label?: string;
  /**
   * Directory user this token authenticates (`OH.daemonUsers`). Omitted
   * → an unbound token that resolves to the daemon operator at
   * admission time (the solo tier's every mint).
   */
  userId?: string;
  /**
   * ms-since-epoch after which validation refuses the token. Omitted →
   * never expires (every operator-minted token keeps today's
   * semantics). OIDC session mints pass one.
   */
  expiresAt?: number;
  /**
   * What the token is (`DaemonAuthTokenKindSchema`). Defaults to
   * `apiToken` — every operator mint (generate / pair / rotate / CLI
   * `show-token`) is one; only the OIDC `completeLogin` mint passes
   * `session`.
   */
  kind?: DaemonAuthTokenKind;
  /**
   * `nmSession` mints only: the calling extension install's stable id,
   * persisted so a re-bootstrap can revoke exactly its predecessor.
   */
  nmInstallId?: string;
  /** Test seam — defaults to `Date.now()`. */
  now?: () => number;
}

export interface MintDaemonAuthTokenResult {
  /** The persisted record (minus the raw secret). */
  readonly record: DaemonAuthToken;
  /** Raw secret — surfaced exactly once. */
  readonly secret: string;
}

export interface MintDaemonClientSessionInput {
  /** The registered client the session is issued to. */
  clientId: string;
  /** The person who approved the sign-in — the session is theirs. */
  userId: string;
  label?: string;
  /** ms-since-epoch after which validation refuses the session. */
  expiresAt: number;
  /** The browser sign-in whose holder pressed Allow; absent where no session approved. */
  approvedByTokenId?: string;
  /** Test seam — defaults to `Date.now()`. */
  now?: () => number;
}

export interface ValidateDaemonAuthTokenSuccess {
  readonly ok: true;
  readonly tokenId: string;
  readonly label?: string;
  /** The token's directory-user binding; absent on unbound tokens. */
  readonly userId?: string;
  /** What the token is, as its row says; absent on a row minted before the marker, which reads as `apiToken`. */
  readonly kind?: DaemonAuthTokenKind;
  /** The registered client a session was issued to; absent on a browser sign-in and on an operator mint. */
  readonly issuedToClientId?: string;
  /** ms-since-epoch at which the token ends; absent on a token that never expires. */
  readonly expiresAt?: number;
}

export interface ValidateDaemonAuthTokenFailure {
  readonly ok: false;
  readonly reason: 'no-token' | 'unknown' | 'revoked' | 'expired';
}

export type ValidateDaemonAuthTokenResult = ValidateDaemonAuthTokenSuccess | ValidateDaemonAuthTokenFailure;

export interface ValidateDaemonAuthTokenOptions {
  /** Test seam — defaults to `Date.now`. */
  now?: () => number;
  /**
   * What the presenting client says of itself, kept on the row in the
   * same write as `lastUsedAt`. Absent → the row keeps what it had.
   */
  client?: SaidDaemonClientFacts;
}

async function readTokens(): Promise<DaemonAuthToken[]> {
  return (await hostStorage.get(OH.daemonAuthTokens)) ?? [];
}

async function writeTokens(tokens: DaemonAuthToken[]): Promise<void> {
  await hostStorage.set(OH.daemonAuthTokens, tokens);
}

/**
 * Serializes every read-modify-write against `OH.daemonAuthTokens`. The
 * `get`-then-`set` pair each mutating helper runs is not atomic: two
 * overlapping calls each read the pre-mutation array and the one that
 * writes last clobbers the other's change — a fresh mint lost, or a
 * revoke silently undone by a concurrent `validate` writing back its
 * `lastUsedAt` bump over a stale (non-revoked) row. All three mutating
 * helpers funnel their store access through this tail-promise chain so
 * each one reads what the previous one wrote.
 *
 * Scope is one JS realm, which is sufficient as wired: every mutation
 * runs in the host process (desktop main / daemon) — the admin UI
 * mutates tokens via IPC into main rather than touching the backing
 * store from the renderer — so this chain serializes all writers.
 */
const withTokenStoreLock = createMutex();

/** The ledger's base64url rendering of secret bytes — shared with the pairing service's poll handle. */
export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  // btoa is universally available on the targets we care about
  // (browsers, SW, Electron renderer, Node 16+ as a global).
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

/** The ledger's hash-only law, shared with every handle stored beside it. */
export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest(HASH_ALGORITHM, data);
  return bytesToHex(new Uint8Array(digest));
}

function mintRawSecret(): string {
  const bytes = new Uint8Array(SECRET_BYTES);
  crypto.getRandomValues(bytes);
  return `${SECRET_PREFIX}${bytesToBase64Url(bytes)}`;
}

/**
 * Constant-time string compare. Avoids early-exit timing leaks on hash
 * mismatch. Both inputs must be ASCII (hex strings are).
 */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

/**
 * Mint a new daemon auth token. Persists the hash; returns the raw
 * secret exactly once.
 */
export async function mintDaemonAuthToken(input: MintDaemonAuthTokenInput = {}): Promise<MintDaemonAuthTokenResult> {
  const minted = await newRecord(input, (input.now ?? Date.now)());
  await withTokenStoreLock(async () => {
    const current = await readTokens();
    await writeTokens([...current, minted.record]);
  });
  return minted;
}

/** A fresh row and its raw secret — written by the caller, under the store lock. */
async function newRecord(input: MintDaemonAuthTokenInput, now: number): Promise<MintDaemonAuthTokenResult> {
  const secret = mintRawSecret();
  const tokenHash = await sha256Hex(secret);
  const record: DaemonAuthToken = {
    id: uuidv7(),
    tokenHash,
    label: input.label,
    ...(input.userId !== undefined ? { userId: input.userId } : {}),
    kind: input.kind ?? 'apiToken',
    ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
    ...(input.nmInstallId !== undefined ? { nmInstallId: input.nmInstallId } : {}),
    createdAt: now,
    lastUsedAt: null,
    revokedAt: null,
  };
  return { record, secret };
}

/**
 * A person's own browser sign-in: a `session` no client was issued —
 * the one credential that approves a device sign-in. A session handed
 * to a client, an API token and a native-messaging mint approve
 * nothing.
 */
export function isBrowserSignIn(token: Pick<DaemonAuthToken, 'kind' | 'issuedToClientId'>): boolean {
  return token.kind === 'session' && token.issuedToClientId === undefined;
}

/**
 * Mint the session the authorization server issues to a registered
 * client. Where a browser sign-in approved it, the row is written only
 * while that sign-in is live — read in the same lock as the write, so a
 * revoke of it either finds this row or refuses it. Null = the
 * approving sign-in has ended; nothing is written.
 */
export async function mintDaemonClientSession(
  input: MintDaemonClientSessionInput,
): Promise<MintDaemonAuthTokenResult | null> {
  const now = (input.now ?? Date.now)();
  const { approvedByTokenId } = input;
  const minted = await newRecord(
    { label: input.label, userId: input.userId, kind: 'session', expiresAt: input.expiresAt },
    now,
  );
  const record: DaemonAuthToken = {
    ...minted.record,
    issuedToClientId: input.clientId,
    ...(approvedByTokenId !== undefined ? { approvedByTokenId } : {}),
  };
  const written = await withTokenStoreLock(async () => {
    const current = await readTokens();
    if (approvedByTokenId !== undefined) {
      const approver = current.find((t) => t.id === approvedByTokenId);
      if (approver === undefined || approver.revokedAt !== null) return false;
      if (approver.expiresAt !== undefined && approver.expiresAt <= now) return false;
      if (!isBrowserSignIn(approver)) return false;
    }
    await writeTokens([...current, record]);
    return true;
  });
  return written ? { record, secret: minted.secret } : null;
}

/**
 * List every persisted token (including revoked ones). Callers that
 * only want active tokens filter on `revokedAt === null`.
 */
export async function listDaemonAuthTokens(): Promise<readonly DaemonAuthToken[]> {
  return readTokens();
}

/**
 * Mark a token revoked, and in the same write every session it
 * approved: what a browser sign-in let in ends with it. No-op if the id
 * is unknown or already revoked. Answers the ids of the sessions that
 * ended WITH it, so the caller closes their connections too. One pass
 * is the whole walk — a session that was approved approves nothing.
 */
export async function revokeDaemonAuthToken(tokenId: string, now: () => number = Date.now): Promise<readonly string[]> {
  return withTokenStoreLock(async () => {
    const current = await readTokens();
    if (!current.some((t) => t.id === tokenId && t.revokedAt === null)) return [];
    const revokedAt = now();
    const endedWithIt: string[] = [];
    const next = current.map((t) => {
      if (t.revokedAt !== null) return t;
      if (t.id === tokenId) return { ...t, revokedAt };
      if (t.approvedByTokenId !== tokenId) return t;
      endedWithIt.push(t.id);
      return { ...t, revokedAt };
    });
    await writeTokens(next);
    return endedWithIt;
  });
}

/** What a live row says of itself to the caller that presented its secret. */
function validated(row: DaemonAuthToken): ValidateDaemonAuthTokenSuccess {
  return {
    ok: true,
    tokenId: row.id,
    label: row.label,
    ...(row.userId !== undefined ? { userId: row.userId } : {}),
    ...(row.kind !== undefined ? { kind: row.kind } : {}),
    ...(row.issuedToClientId !== undefined ? { issuedToClientId: row.issuedToClientId } : {}),
    ...(row.expiresAt !== undefined ? { expiresAt: row.expiresAt } : {}),
  };
}

/**
 * Read-only ledger lookup for a presented secret — the status-probe
 * counterpart of {@link validateDaemonAuthToken}. Same hash + scan, but
 * NEVER bumps `lastUsedAt` (a status poll must not read as device
 * activity) and takes no store lock (pure read). Used by surfaces that
 * derive "is this stored secret still good?" live, e.g. the CLI
 * provisioning card hashing `cli.json`'s token against the ledger.
 */
export async function peekDaemonAuthToken(
  presented: string | undefined,
  now: () => number = Date.now,
): Promise<ValidateDaemonAuthTokenResult> {
  if (!presented) return { ok: false, reason: 'no-token' };
  const presentedHash = await sha256Hex(presented);
  const nowMs = now();
  const current = await readTokens();
  let sawRevokedMatch = false;
  for (const candidate of current) {
    if (!constantTimeEqual(candidate.tokenHash, presentedHash)) continue;
    if (candidate.revokedAt !== null) {
      sawRevokedMatch = true;
      continue;
    }
    if (candidate.expiresAt !== undefined && candidate.expiresAt <= nowMs) {
      return { ok: false, reason: 'expired' };
    }
    return validated(candidate);
  }
  return { ok: false, reason: sawRevokedMatch ? 'revoked' : 'unknown' };
}

/**
 * Validate a peer-presented secret. Hashes the inbound string, scans
 * every non-revoked token for a constant-time hash match, updates
 * `lastUsedAt` — and the client's facts, when it said any — on hit.
 * Returns a discriminated result so the caller can shape its audit log
 * entry (success carries `tokenId`; failure carries the reason — useful
 * for `auth-required` reject `detail`).
 */
export async function validateDaemonAuthToken(
  presented: string | undefined,
  options: ValidateDaemonAuthTokenOptions = {},
): Promise<ValidateDaemonAuthTokenResult> {
  if (!presented) return { ok: false, reason: 'no-token' };
  const presentedHash = await sha256Hex(presented);
  const nowMs = (options.now ?? Date.now)();
  const { client } = options;
  // Inside the store lock so the scan reads — and the lastUsedAt bump
  // writes back — atomically with respect to a concurrent same-realm
  // revoke; otherwise the write-back would resurrect the revoked row.
  return withTokenStoreLock(async () => {
    const current = await readTokens();
    let matchIdx = -1;
    let sawRevokedMatch = false;
    let sawExpiredMatch = false;
    for (let i = 0; i < current.length; i++) {
      const candidate = current[i];
      if (!constantTimeEqual(candidate.tokenHash, presentedHash)) continue;
      if (candidate.revokedAt !== null) {
        sawRevokedMatch = true;
        continue;
      }
      if (candidate.expiresAt !== undefined && candidate.expiresAt <= nowMs) {
        sawExpiredMatch = true;
        continue;
      }
      matchIdx = i;
      break;
    }
    if (matchIdx === -1) {
      return { ok: false, reason: sawRevokedMatch ? 'revoked' : sawExpiredMatch ? 'expired' : 'unknown' };
    }
    const match = current[matchIdx];
    // Persist the lastUsedAt bump; tolerate write failures so a transient
    // storage hiccup doesn't reject an otherwise-valid peer.
    const next = current.slice();
    next[matchIdx] = {
      ...match,
      lastUsedAt: nowMs,
      ...(client !== undefined ? { client: { ...client, saidAt: nowMs } } : {}),
    };
    await writeTokens(next).catch(() => undefined);
    return validated(match);
  });
}

/**
 * Keep what a client said of itself AFTER its token validated — the one
 * case is a client whose facts ride the request's body, which is read
 * only once the bearer is proven. No-op on an unknown or revoked id.
 */
export async function noteDaemonAuthTokenClient(
  tokenId: string,
  client: SaidDaemonClientFacts,
  now: () => number = Date.now,
): Promise<void> {
  await withTokenStoreLock(async () => {
    const current = await readTokens();
    let dirty = false;
    const next = current.map((t) => {
      if (t.id !== tokenId || t.revokedAt !== null) return t;
      dirty = true;
      return { ...t, client: { ...client, saidAt: now() } };
    });
    if (dirty) await writeTokens(next);
  });
}
