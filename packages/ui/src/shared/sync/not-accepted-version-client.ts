/**
 * Renderer-side entry point for the person's version of a "Not accepted"
 * entry's item.
 *
 * A page names the item and its host answers the item as it would read
 * with the entry's writes applied again. The host keeps nothing of it,
 * so this is a read: no role is asked beyond reading the workspace.
 *
 * A call that does not reach the host answers no version: nothing is
 * known of one.
 */

import { hostBridge } from '@openheaders/core/bridge';
import type { NotAcceptedVersionRead } from '@openheaders/core/protocol';
import type { NotAcceptedItem } from '@openheaders/core/sync';

export async function readNotAcceptedVersion(
  workspaceId: string,
  { itemType, itemId }: NotAcceptedItem,
): Promise<NotAcceptedVersionRead> {
  try {
    return await hostBridge.call('oh.sync.readNotAcceptedVersion', { workspaceId, itemType, itemId });
  } catch {
    return { found: false, reason: 'no-version' };
  }
}
