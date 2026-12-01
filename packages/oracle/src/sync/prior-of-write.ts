/**
 * What this host holds before a write lands — the one thing the mapping
 * from a write to its act reads beside the write itself (the Permissions
 * plan, section 5). A set member is read from the engine of the scope the
 * write names: the workspace's own, or the workspace list's.
 */

import type { PriorOfWrite } from '@openheaders/core/identity';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import { getGlobalOracle } from './global-service';
import type { EntityOracle } from './oracle';
import { getOracleForWorkspace } from './service/accessors';

export type EngineOfScope = (scope: string) => EntityOracle | null;

/**
 * A reader for one batch: each set its writes name is read once, however
 * many of its members the batch asks about. A scope with no engine yet
 * holds nothing.
 */
export function priorHeldBy(engineOf: EngineOfScope): PriorOfWrite {
  const membersBySet = new Map<string, ReadonlyMap<string, unknown>>();
  return {
    setMember({ workspaceId, type, id, path, itemId }) {
      const set = JSON.stringify([workspaceId, type, id, path]);
      let members = membersBySet.get(set);
      if (members === undefined) {
        const live = engineOf(workspaceId)?.liveOrderedSetItems(type, id, path) ?? [];
        members = new Map(live.map((entry) => [entry.itemId, entry.item]));
        membersBySet.set(set, members);
      }
      return members.get(itemId);
    },
  };
}

function engineHeldHere(scope: string): EntityOracle | null {
  return scope === EXTENSION_WORKSPACE_GLOBAL_SCOPE ? getGlobalOracle() : getOracleForWorkspace(scope);
}

/** A reader over this host's own engines, for one batch. */
export function priorHeldHere(): PriorOfWrite {
  return priorHeldBy(engineHeldHere);
}
