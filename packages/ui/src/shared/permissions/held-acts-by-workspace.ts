/**
 * Every act of several workspaces answered at once, as the page's
 * identity mirror stands — what a list of workspaces asks before it
 * offers each one as the place of a press.
 *
 * The answers travel as a key, as one workspace's do (`held-acts`): for
 * each workspace, in the order of the ids, its own key. Two readings
 * with the same answers give the same key, so a surface that follows the
 * key draws again only when an answer changed. A workspace that was not
 * asked about, or whose answer is not known yet, reads as nothing held.
 */

import { type HeldActs, type HeldActsInput, heldActsKey, heldActsOfKey } from './held-acts';

export interface HeldActsByWorkspace {
  /** The answers as one string: equal keys are equal answers. */
  readonly key: string;
  /** The acts held on a workspace. */
  of(workspaceId: string): HeldActs;
}

export interface HeldActsByWorkspaceInput extends Pick<HeldActsInput, 'snapshot' | 'ownRealm'> {
  readonly workspaceIds: readonly string[];
}

const BETWEEN_WORKSPACES = ' ';
const AFTER_A_WORKSPACE_ID = '=';
const NOTHING_HELD = heldActsOfKey('');

export function heldActsByWorkspaceKey({ snapshot, ownRealm, workspaceIds }: HeldActsByWorkspaceInput): string {
  return [...new Set(workspaceIds)]
    .sort()
    .map((workspaceId) => `${workspaceId}${AFTER_A_WORKSPACE_ID}${heldActsKey({ snapshot, ownRealm, workspaceId })}`)
    .join(BETWEEN_WORKSPACES);
}

export function heldActsByWorkspaceOfKey(key: string): HeldActsByWorkspace {
  const heldById = new Map<string, HeldActs>();
  if (key !== '') {
    for (const ofAWorkspace of key.split(BETWEEN_WORKSPACES)) {
      const cut = ofAWorkspace.lastIndexOf(AFTER_A_WORKSPACE_ID);
      heldById.set(ofAWorkspace.slice(0, cut), heldActsOfKey(ofAWorkspace.slice(cut + 1)));
    }
  }
  return { key, of: (workspaceId) => heldById.get(workspaceId) ?? NOTHING_HELD };
}
