/**
 * A page's ear for every workspace's "Not accepted" record.
 *
 * A workspace's mirror (`not-accepted-sync-mirror.ts`) hears its own
 * record alone. A host tells a record's write to each of its pages,
 * whichever workspace a page shows, so a page that says a refusal of
 * another workspace at once listens here.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { NOT_ACCEPTED_ENTITY_TYPE, type NotAcceptedEntry } from '@openheaders/core/sync';

export type NotAcceptedRecordListener = (workspaceId: string, entries: readonly NotAcceptedEntry[]) => void;

const NO_ENTRIES: readonly NotAcceptedEntry[] = [];

/** Hear each record as its host tells it again; a record told as gone holds no entry. Returns unsubscribe. */
export function onNotAcceptedRecordTold(listener: NotAcceptedRecordListener): () => void {
  return hostBridge.subscribe('syncBroadcast', (event) => {
    if (event.envelope.body.type !== NOT_ACCEPTED_ENTITY_TYPE) return;
    listener(event.envelope.workspaceId, event.notAcceptedPostState?.entries ?? NO_ENTRIES);
  });
}
