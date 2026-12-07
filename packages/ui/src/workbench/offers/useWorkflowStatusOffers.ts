/**
 * useWorkflowStatusOffers — the Workflow Status window's own read of
 * what the person may do in the workspace it shows. The window stands
 * beside the tabs and takes no answer from one, so it asks for itself,
 * as the sidebar does.
 */

import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useMemo } from 'react';
import { type WorkflowStatusOffers, workflowStatusOffersOf } from './workflow-status-offers';

export function useWorkflowStatusOffers(workspaceId: string | null): WorkflowStatusOffers {
  const held = useHeldActs(workspaceId);
  return useMemo(() => workflowStatusOffersOf(held), [held]);
}
