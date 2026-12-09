/**
 * useRuleSaveOffered — whether the DevTools panel offers the Save of a
 * rule that exists on the active workspace: the Save of a rule's window,
 * of a value's document and of a rule's document, each with its key.
 *
 * What the save asks is the standing every editor of the workbench
 * reads. Here a Save is drawn as before until the page knows the person
 * may not save: a document left open comes back, at a reload, a few
 * frames before the page knows, and a Save held back until then would
 * come in late for a person who holds it. A Save pressed in those frames
 * is judged as every write is.
 */

import { RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { useActiveWorkspaceId } from '@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId';
import { useSaveStanding } from '@openheaders/ui/shared/permissions/useSaveStanding';

export function useRuleSaveOffered(): boolean {
  return useSaveStanding(RULE_ENTITY_TYPE, true, useActiveWorkspaceId()) !== 'not-held';
}
