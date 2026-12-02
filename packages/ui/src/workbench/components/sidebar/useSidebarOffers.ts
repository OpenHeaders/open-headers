/**
 * useSidebarOffers — what the sidebar offers the person looking at the
 * shown workspace: the one read of the acts they hold, turned once into
 * what a row carries and what may be made. The sidebar hands the two
 * down; no builder, menu or row asks for itself.
 *
 * Both are the same objects until an answer changes, so a tree built
 * from them is built again only then.
 */

import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useMemo } from 'react';
import { type CreateOffers, createOffersOf } from '../../offers/create-offers';
import { type RowOffers, rowOffersOf } from '../../offers/row-offers';

export interface SidebarOffers {
  readonly rows: RowOffers;
  readonly creates: CreateOffers;
}

export function useSidebarOffers(workspaceId: string | null): SidebarOffers {
  const held = useHeldActs(workspaceId);
  return useMemo(() => ({ rows: rowOffersOf(held), creates: createOffersOf(held) }), [held]);
}
