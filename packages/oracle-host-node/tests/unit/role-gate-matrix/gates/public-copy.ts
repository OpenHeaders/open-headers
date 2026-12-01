/** The public copy's plane — four channels, the two reads judged like the two writes. */

import {
  createPeerWorkspacePublicRpc,
  GET_WORKSPACE_PUBLIC_SHARE_CHANNEL,
  PREVIEW_WORKSPACE_PUBLIC_SHARE_CHANNEL,
  PUBLISH_WORKSPACE_PUBLIC_SHARE_CHANNEL,
  UNPUBLISH_WORKSPACE_PUBLIC_SHARE_CHANNEL,
} from '../../../../src/daemon/peer-workspace-public';
import { openSqliteDatabase } from '../../../../src/sync/sqlite-database';
import { SqlitePublishedSnapshotStore } from '../../../../src/sync/sqlite-published-snapshots';
import type { Gate } from '../gate';
import type { Rig } from '../rig';
import { verdictOf, verdictWhen } from '../verdict';

async function call(rig: Rig, type: string): Promise<unknown> {
  const db = openSqliteDatabase(':memory:');
  try {
    const plane = createPeerWorkspacePublicRpc({
      store: new SqlitePublishedSnapshotStore(db),
      publicWorkspacesEnabled: true,
    });
    return await plane.dispatch({ type, workspaceId: rig.workspaceId }, rig.peer);
  } finally {
    db.close();
  }
}

/** The reads write no audit row: the verdict is whether the plane answered "not an owner". */
function read(type: string): Gate {
  return async (rig) => {
    const answer = (await call(rig, type)) as { reason?: string };
    return verdictWhen(answer.reason !== 'not-owner');
  };
}

function write(type: string): Gate {
  return async (rig) => verdictOf(await rig.judged(() => call(rig, type)));
}

export const readThePublicCopysStatus = read(GET_WORKSPACE_PUBLIC_SHARE_CHANNEL);
export const previewThePublicCopy = read(PREVIEW_WORKSPACE_PUBLIC_SHARE_CHANNEL);
export const publishThePublicCopy = write(PUBLISH_WORKSPACE_PUBLIC_SHARE_CHANNEL);
export const unpublishThePublicCopy = write(UNPUBLISH_WORKSPACE_PUBLIC_SHARE_CHANNEL);
