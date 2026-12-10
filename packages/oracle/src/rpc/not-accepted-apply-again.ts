/**
 * `oh.sync.applyNotAcceptedAgain`, answered: the items a frame names are
 * read out of it and handed to the host's own apply
 * (`../sync/refusal`), as the person the frame's writes are applied as.
 *
 * A frame that names no workspace or no item is answered with no
 * outcome. Where the apply itself fails, every named item is answered
 * as not applied: nothing is known to have left the record.
 */

import type { NotAcceptedApplyOutcome, NotAcceptedItem } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { applyNotAcceptedEntriesAgain } from '../sync/refusal';
import type { PersonWriteSource } from '../sync/write-source';

export interface ApplyNotAcceptedAgainResponse {
  outcomes: NotAcceptedApplyOutcome[];
}

export async function dispatchApplyNotAcceptedAgain(
  message: Record<string, unknown>,
  by: PersonWriteSource,
): Promise<ApplyNotAcceptedAgainResponse> {
  const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : null;
  const items = itemsNamed(message.items);
  if (!workspaceId || items.length === 0) return { outcomes: [] };

  try {
    return { outcomes: await applyNotAcceptedEntriesAgain(workspaceId, items, by) };
  } catch (err) {
    logger.info('SyncRpc', `oh.sync.applyNotAcceptedAgain failed: ${err instanceof Error ? err.message : String(err)}`);
    return { outcomes: items.map((item) => ({ ...item, applied: false, reason: 'not-applied' })) };
  }
}

function itemsNamed(value: unknown): NotAcceptedItem[] {
  if (!Array.isArray(value)) return [];
  const items: NotAcceptedItem[] = [];
  for (const one of value) {
    if (one === null || typeof one !== 'object' || !('itemType' in one) || !('itemId' in one)) continue;
    const { itemType, itemId } = one;
    if (typeof itemType === 'string' && typeof itemId === 'string') items.push({ itemType, itemId });
  }
  return items;
}
