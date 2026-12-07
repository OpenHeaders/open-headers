/**
 * What a send's own snapshot says it went without because its leaf was
 * held back on this device: the scripts of its chain that did not run
 * and the OAuth 2.0 token not read (`heldBack`), and the references the
 * device would have answered (`sentAsWritten` under `kind: 'held'`).
 * Read off the snapshot alone, never off the record as it stands now:
 * it is that send's fact.
 */

import type { ExecutedHeldBack, HeldBackScript, SentAsWrittenReference } from '@openheaders/core/types';

export interface LeftOut {
  /** The chain's scripts, none of them run, in the order they would have. */
  scripts: readonly HeldBackScript[];
  /** The references held back, as written. */
  references: readonly string[];
  oauthToken: boolean;
}

/** `null` = the send went without nothing. */
export function leftOutOf(
  heldBack: ExecutedHeldBack | undefined,
  sentAsWritten: readonly SentAsWrittenReference[] | undefined,
): LeftOut | null {
  const scripts = heldBack?.scripts ?? [];
  const references = (sentAsWritten ?? []).filter((note) => note.kind === 'held').map((note) => note.reference);
  const oauthToken = heldBack?.oauthToken === true;
  if (scripts.length === 0 && references.length === 0 && !oauthToken) return null;
  return { scripts, references, oauthToken };
}
