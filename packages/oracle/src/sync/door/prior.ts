/**
 * What an engine holds before a write lands — the one thing the mapping
 * from a write to its act reads beside the write itself (the Permissions
 * plan, section 5). A batch is applied by one engine, so a set member
 * its writes name is read from that engine's own sets.
 */

import type { PriorOfWrite } from '@openheaders/core/identity';
import type { LiveOrderedItem } from '@openheaders/core/sync';

/** The sets an engine holds, as the reader asks for them. */
export interface SetsHeld {
  liveOrderedSetItems(type: string, id: string, setPath: string): LiveOrderedItem[];
}

/**
 * A reader for one batch: each set its writes name is read once, however
 * many of its members the batch asks about.
 */
export function priorHeldBy(sets: SetsHeld): PriorOfWrite {
  const membersBySet = new Map<string, ReadonlyMap<string, unknown>>();
  return {
    setMember({ type, id, path, itemId }) {
      const set = JSON.stringify([type, id, path]);
      let members = membersBySet.get(set);
      if (members === undefined) {
        members = new Map(sets.liveOrderedSetItems(type, id, path).map((entry) => [entry.itemId, entry.item]));
        membersBySet.set(set, members);
      }
      return members.get(itemId);
    },
  };
}
