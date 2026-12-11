/**
 * Session hold — what a live session (WebSocket, gRPC, MQTT) does when
 * this device holds its leaf back: the HTTP send's reading of trust at
 * arrival (`leaf-hold.ts`), at a session's two seats.
 *
 * The word is read ONCE, where the session's resolution is made at
 * Connect — `session-resolution.ts` on a host whose engine stores are
 * hydrated, the page realm's factory elsewhere — and every rider and
 * every redial ride that reading: a session neither gains nor loses a
 * trust while it is open.
 *
 *   - The resolution's seat is the resolution's own: it answers nothing
 *     the device keeps secret, asks no secret manager, mints no TOTP
 *     code and carries an empty vault; {@link SessionHold.took} says
 *     which references it held back.
 *   - The executor's seat is {@link sessionUnderHold}: the hooks are
 *     composed as ever and none runs, an OAuth 2.0 credential is dropped
 *     with its token unread, and the snapshot names both beside the
 *     entries the settings named and the dial went without
 *     (`leaf-hold.ts`' `settingsUnderHold`, the HTTP send's seat).
 *   - The frame that opens the session says the same while it is open
 *     ({@link heldWhileOpen}), so its strip need not wait for the end.
 */

import type { SessionScriptKind } from '@openheaders/core/scripts';
import type {
  ExecutedHeldBack,
  HeldBackEntries,
  HeldBackScript,
  LiveHeldBack,
  SentAsWrittenReference,
} from '@openheaders/core/types';
import type { SessionCredentialCarry } from '../session-credential';
import { heldBackOf, notRun } from './leaf-hold';
import type { SessionScriptChains } from './session-script-plane';
import type { TookReference } from './unresolved-references';

/** A session this device holds back, as its resolution reports it. */
export interface SessionHold {
  /** Whether the resolution held back the reference an error names. */
  took: TookReference;
}

export interface SessionUnderHold<K extends SessionScriptKind> {
  /** The chains the session's hooks run from; `null` mounts no script plane. */
  chains: SessionScriptChains<K> | null;
  /** The credential a dial mints from; `null` adds none. */
  credential: SessionCredentialCarry | null;
  /** What the snapshot says the session went without; `undefined` when there is nothing to say. */
  heldBack: ExecutedHeldBack | undefined;
}

/**
 * The chains and the credential a session goes on with. `hold: null` is
 * a session that is not held: both as composed. A held session runs no
 * hook and reads no OAuth 2.0 token — every other credential is its own
 * resolved templates, which the held resolution already answered.
 * `entries` are the ones its settings named and its dial went without.
 */
export function sessionUnderHold<K extends SessionScriptKind>(
  hold: SessionHold | null,
  composed: SessionScriptChains<K> | null,
  credential: SessionCredentialCarry | null,
  entries: HeldBackEntries,
): SessionUnderHold<K> {
  if (hold === null) return { chains: composed, credential, heldBack: undefined };
  const scripts: HeldBackScript[] = [];
  if (composed !== null) {
    for (const kind in composed) {
      for (const script of composed[kind]) scripts.push(notRun(kind, script));
    }
  }
  const oauthToken = credential?.kind === 'oauth2';
  return {
    chains: null,
    credential: oauthToken ? null : credential,
    heldBack: heldBackOf(scripts, oauthToken, entries),
  };
}

/**
 * What the frame that opens a session says of its hold while it is
 * still open: the snapshot's `heldBack` and the references among its
 * Connect-time `sentAsWritten` the hold took. `undefined` for a session
 * that is not held, and for a held one that went without nothing — its
 * frame is then the frame of any session.
 */
export function heldWhileOpen(
  hold: SessionHold | null,
  heldBack: ExecutedHeldBack | undefined,
  sentAsWritten: readonly SentAsWrittenReference[] | undefined,
): LiveHeldBack | undefined {
  return hold === null ? undefined : wentWithout(heldBack, sentAsWritten);
}

/**
 * The same word off what a session or one of its riders recorded, for a
 * reader that holds no `SessionHold` — a workflow run's session port. Only
 * a hold marks a reference `held`, so a record with neither a `heldBack`
 * nor such a reference is a session that is not held, or went without
 * nothing.
 */
export function wentWithout(
  heldBack: ExecutedHeldBack | undefined,
  sentAsWritten: readonly SentAsWrittenReference[] | undefined,
): LiveHeldBack | undefined {
  const taken = (sentAsWritten ?? []).filter((note) => note.kind === 'held');
  if (heldBack === undefined && taken.length === 0) return undefined;
  return {
    ...(heldBack !== undefined ? { heldBack } : {}),
    ...(taken.length > 0 ? { sentAsWritten: taken } : {}),
  };
}
