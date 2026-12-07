/**
 * Leaf hold — a send's reading of trust at arrival
 * (`@openheaders/core/arrival-trust`): whether this device holds the
 * leaf back, read ONCE where the send resolves, and what the held send
 * then does at its three seats.
 *
 *   - The resolver's seat: the send resolves through the held lookups
 *     and a resolver given no TOTP code and no secret manager's value
 *     (`buildResolver`'s `held`), and reads no OAuth token.
 *   - The settings' seat: {@link settingsUnderHold} — the two settings
 *     that name a vault entry (a client certificate, a proxy credential)
 *     name none, so the send goes without either and no transport is
 *     handed a reference it would take for a missing entry.
 *   - The chain's seat: {@link chainForSend} — the chain is composed as
 *     ever and none of it runs; the snapshot names what did not.
 *
 * The record is this device's and is read at each send, so a send for a
 * workspace that is not the active one reads its own. The rule is the
 * core's `isLeafHeld`; nothing here decides.
 */

import { isLeafHeld } from '@openheaders/core/arrival-trust';
import type {
  ExecutedHeldBack,
  ExecutedRequestSnapshot,
  HeldBackEntries,
  HeldBackScript,
} from '@openheaders/core/types';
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

/** The settings that name a vault entry by its name, not through a template. */
interface EntrySettings {
  clientCertificateRef?: string;
  proxyCredentialRef?: string;
}

/** A send that names no entry by a setting, and one that is not held. */
export const NO_ENTRIES: HeldBackEntries = {};

export interface SettingsUnderHold<S> {
  /** The settings the send's TLS and dial policies compose from. */
  settings: S;
  /** The entries a held send named and did not read. */
  entries: HeldBackEntries;
}

/**
 * The effective settings a send goes on with. `held: false` is a send
 * that is not held, and one whose realm reads no vault whether held or
 * not: the settings as resolved. A held send names neither entry — it
 * goes with no certificate, and to its proxy with no credential — and
 * `entries` keeps each name for the snapshot.
 */
export function settingsUnderHold<S extends EntrySettings>(held: boolean, settings: S): SettingsUnderHold<S> {
  if (!held) return { settings, entries: NO_ENTRIES };
  return {
    settings: { ...settings, clientCertificateRef: undefined, proxyCredentialRef: undefined },
    entries: {
      ...(settings.clientCertificateRef !== undefined ? { clientCertificate: settings.clientCertificateRef } : {}),
      ...(settings.proxyCredentialRef !== undefined ? { proxyCredential: settings.proxyCredentialRef } : {}),
    },
  };
}

/** What a held send's resolution went without, beside the references it names itself. */
export interface HeldResolution {
  /** The send's auth is OAuth 2.0 and its token was not read. */
  oauthToken: boolean;
  /** The entries its settings named and it did not read. */
  entries: HeldBackEntries;
}

/** The chain of a send that runs no script. */
export const NO_SCRIPTS: RequestScriptChain = { pre: [], post: [] };

/** One script of a held leaf's chain as the snapshot names it — a session's hooks too (`session-hold.ts`). */
export function notRun(kind: HeldBackScript['kind'], script: ChainScript): HeldBackScript {
  return { kind, level: script.level, uid: script.uid, name: script.name };
}

/**
 * What the snapshot says a held send or session went without — the one
 * shape for both; `undefined` when that is nothing.
 */
export function heldBackOf(
  scripts: HeldBackScript[],
  oauthToken: boolean,
  entries: HeldBackEntries,
): ExecutedHeldBack | undefined {
  const named = entries.clientCertificate !== undefined || entries.proxyCredential !== undefined;
  if (scripts.length === 0 && !oauthToken && !named) return undefined;
  return { scripts, ...(oauthToken ? { oauthToken: true } : {}), ...entries };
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
  return { chain: NO_SCRIPTS, heldBack: heldBackOf(scripts, held.oauthToken, held.entries) };
}

/** The snapshot with what the send went without — stamped on success and error alike. */
export function withHeldBack(
  snapshot: ExecutedRequestSnapshot,
  heldBack: ExecutedHeldBack | undefined,
): ExecutedRequestSnapshot {
  return heldBack === undefined ? snapshot : { ...snapshot, heldBack };
}
