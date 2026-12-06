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
 *     with its token unread, and the snapshot names both.
 */

import type { SessionScriptKind } from '@openheaders/core/scripts';
import type { ExecutedHeldBack, HeldBackScript } from '@openheaders/core/types';
import type { SessionCredentialCarry } from '../session-credential';
import { notRun } from './leaf-hold';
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
 */
export function sessionUnderHold<K extends SessionScriptKind>(
  hold: SessionHold | null,
  composed: SessionScriptChains<K> | null,
  credential: SessionCredentialCarry | null,
): SessionUnderHold<K> {
  if (hold === null) return { chains: composed, credential, heldBack: undefined };
  const scripts: HeldBackScript[] = [];
  if (composed !== null) {
    for (const kind in composed) {
      for (const script of composed[kind]) scripts.push(notRun(kind, script));
    }
  }
  if (credential?.kind === 'oauth2') return { chains: null, credential: null, heldBack: { scripts, oauthToken: true } };
  return { chains: null, credential, heldBack: scripts.length > 0 ? { scripts } : undefined };
}
