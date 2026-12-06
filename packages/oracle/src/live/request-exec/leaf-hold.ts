/**
 * Leaf hold — a send's reading of trust at arrival
 * (`@openheaders/core/arrival-trust`): whether this device holds the
 * leaf back, read ONCE where the send resolves, and what the held send
 * then does at its two seats.
 *
 *   - The resolver's seat: the send resolves through the held lookups
 *     and a resolver given no TOTP code and no secret manager's value
 *     (`buildResolver`'s `held`), and reads no OAuth token.
 *   - The chain's seat: {@link chainForSend} — the chain is composed as
 *     ever and none of it runs; the snapshot names what did not.
 *
 * The record is this device's and is read at each send, so a send for a
 * workspace that is not the active one reads its own. The rule is the
 * core's `isLeafHeld`; nothing here decides.
 */

import { isLeafHeld } from '@openheaders/core/arrival-trust';
import type { ExecutedHeldBack, ExecutedRequestSnapshot, HeldBackScript } from '@openheaders/core/types';
import { readArrivalTrust } from '../../entity/arrival-trust-store';
import { peekActiveWorkspaceId } from '../../workspace/extension-workspace-store';
import type { ChainScript, RequestScriptChain } from './script-chain';

/**
 * Whether this device holds a leaf back. `workspaceId: null` is the
 * runtime-Active workspace, as every store read of a send; with no
 * workspace there is no record and nothing held. `collectionUid` is the
 * leaf's collection off the tree index (`collectionUidForRequest`),
 * undefined for a scratch draft.
 */
export async function readLeafHeld(workspaceId: string | null, collectionUid: string | undefined): Promise<boolean> {
  const id = workspaceId ?? peekActiveWorkspaceId();
  if (id === null) return false;
  return isLeafHeld(await readArrivalTrust(id), collectionUid);
}

/** What a held send's resolution went without, beside the references it names itself. */
export interface HeldResolution {
  /** The send's auth is OAuth 2.0 and its token was not read. */
  oauthToken: boolean;
}

/** The chain of a send that runs no script. */
export const NO_SCRIPTS: RequestScriptChain = { pre: [], post: [] };

/** One script of a held leaf's chain as the snapshot names it — a session's hooks too (`session-hold.ts`). */
export function notRun(kind: HeldBackScript['kind'], script: ChainScript): HeldBackScript {
  return { kind, level: script.level, uid: script.uid, name: script.name };
}

export interface SendChain {
  /** The chain the send runs. */
  chain: RequestScriptChain;
  /** What the snapshot says a held send went without; `undefined` when there is nothing to say. */
  heldBack: ExecutedHeldBack | undefined;
}

/**
 * The chain a send runs, off the chain composed for it. `held: null` is
 * a send that is not held: the chain as composed. A held send runs none
 * of it, and `heldBack` names every script of it with what the
 * resolution went without.
 */
export function chainForSend(composed: RequestScriptChain, held: HeldResolution | null): SendChain {
  if (held === null) return { chain: composed, heldBack: undefined };
  const scripts = [
    ...composed.pre.map((script) => notRun('pre-request', script)),
    ...composed.post.map((script) => notRun('post-response', script)),
  ];
  if (scripts.length === 0 && !held.oauthToken) return { chain: NO_SCRIPTS, heldBack: undefined };
  const heldBack: ExecutedHeldBack = { scripts };
  if (held.oauthToken) heldBack.oauthToken = true;
  return { chain: NO_SCRIPTS, heldBack };
}

/** The snapshot with what the send went without — stamped on success and error alike. */
export function withHeldBack(
  snapshot: ExecutedRequestSnapshot,
  heldBack: ExecutedHeldBack | undefined,
): ExecutedRequestSnapshot {
  return heldBack === undefined ? snapshot : { ...snapshot, heldBack };
}
