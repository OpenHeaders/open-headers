/**
 * Renderer-side entry point for a person's Apply again of "Not accepted"
 * entries.
 *
 * A page names items and its host does the rest: the entry's writes are
 * the host's to read from its own record, to mint fresh and to apply.
 * What those writes ask of the person is judged at the host's door, so a
 * surface offers the press only where it read that the person holds
 * them.
 *
 * A call that does not reach the host answers every named item as not
 * applied: nothing is known to have left the record.
 */

import { hostBridge } from '@openheaders/core/bridge';
import type { NotAcceptedApplyOutcome, NotAcceptedItem } from '@openheaders/core/sync';

export async function applyNotAcceptedAgain(
  workspaceId: string,
  entries: readonly NotAcceptedItem[],
): Promise<NotAcceptedApplyOutcome[]> {
  const items = entries.map(({ itemType, itemId }) => ({ itemType, itemId }));
  if (items.length === 0) return [];
  try {
    const { outcomes } = await hostBridge.call('oh.sync.applyNotAcceptedAgain', { workspaceId, items });
    return outcomes;
  } catch {
    return items.map((item) => ({ ...item, applied: false, reason: 'not-applied' }));
  }
}
