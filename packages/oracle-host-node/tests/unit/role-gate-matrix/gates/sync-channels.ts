/** The channels the engine's dispatcher answers a peer on — its gate table, and presence as a peer sends it. */

import { SYNC_AWARENESS_PRESENCE_TYPE, type SyncExtensionWorkspacePostState } from '@openheaders/core/protocol';
import type { Gate } from '../gate';
import { verdictOf, verdictWhen } from '../verdict';
import { dispatchAsPeer } from './sync-dispatch';

function channel(type: string, extra: Record<string, unknown> = {}): Gate {
  return async (rig) =>
    verdictOf(await rig.judged(() => dispatchAsPeer(rig, { type, workspaceId: rig.workspaceId, ...extra })));
}

export const readAKindOfItem = channel('oh.sync.snapshotRules');
export const readTheWorkspaceList = channel('oh.sync.snapshotExtensionWorkspaces');

export const readAWorkspacesRowOfTheList: Gate = async (rig) => {
  try {
    const { entries } = (await dispatchAsPeer(rig, { type: 'oh.sync.snapshotExtensionWorkspaces' })) as {
      entries: SyncExtensionWorkspacePostState[];
    };
    return verdictWhen(entries.some((entry) => entry.workspaces.some((ws) => ws.id === rig.workspaceId)));
  } catch {
    return 'deny';
  }
};

export const readTheActivityList = channel('oh.sync.listActivity');
export const readTheActivityMutes = channel('oh.sync.listActivityMutes');
export const markActivityRead = channel('oh.sync.markActivityRead');
export const muteAnActivityItem = channel('oh.sync.muteActivityEntity');
export const unmuteAnActivityItem = channel('oh.sync.unmuteActivityEntity');
export const revertAnActivityEntry = channel('oh.sync.revertActivity');

export const publishPresence = channel('oh.awareness.publish');
export const readPresence = channel('oh.awareness.snapshot');
export const sendPresenceAsAPeer = channel(SYNC_AWARENESS_PRESENCE_TYPE, { presence: [] });
