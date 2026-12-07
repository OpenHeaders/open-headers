/**
 * usePlaceOffers — what the places of a request offer the person, in
 * the workspace the editing surface sits in. The place reader's facts
 * are gathered by each of its callers — an editor, a mock's tab, a run
 * the page keeps — and this is one of them, so it is asked beside the
 * workspace's server, about the same workspace.
 */

import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useMemo } from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../hooks/EditingScopeWorkspaceContext';
import { type PlaceOffers, placeOffersOf } from './place-offers';

export function usePlaceOffers(): PlaceOffers {
  const held = useHeldActs(useWorkbenchEditingScopeWorkspaceId());
  return useMemo(() => placeOffersOf(held), [held]);
}
