/**
 * `oh.sync.readNotAcceptedVersion`, answered: the item a frame names is
 * read out of it and handed to the host's own read (`../sync/refusal`).
 *
 * A frame that names no workspace or no item is answered as an item the
 * record does not list. Where the read itself fails, the item is
 * answered as one with no version.
 */

import type { NotAcceptedVersionRead } from '@openheaders/core/protocol';
import { logger } from '@openheaders/core/utils';
import { readNotAcceptedVersion } from '../sync/refusal';

export async function dispatchReadNotAcceptedVersion(
  message: Record<string, unknown>,
): Promise<NotAcceptedVersionRead> {
  const workspaceId = named(message.workspaceId);
  const itemType = named(message.itemType);
  const itemId = named(message.itemId);
  if (!workspaceId || !itemType || !itemId) return { found: false, reason: 'not-listed' };

  try {
    return await readNotAcceptedVersion(workspaceId, { itemType, itemId });
  } catch (err) {
    logger.info(
      'SyncRpc',
      `oh.sync.readNotAcceptedVersion failed: ${err instanceof Error ? err.message : String(err)}`,
    );
    return { found: false, reason: 'no-version' };
  }
}

function named(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}
