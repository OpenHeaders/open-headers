/**
 * useWorkbenchOffers — the shell's one read of what the person may do
 * in the shown workspace: the acts they hold, and the answers worked
 * out from them once and handed to every road that leads to a create,
 * to every open tab, to the cards on a `{{reference}}` and to a script's
 * "Save to Package Library".
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useCallback, useMemo } from 'react';
import type { RequestKind } from '../request-kind-menu';
import { type CreateOffers, createOffersOf, offersRequestWithNoPlace } from './create-offers';
import { type EditorOffers, editorOffersOf } from './editor-offers';
import { type SaveToPackageOffers, saveToPackageOffersOf } from './save-to-package-offers';
import { type VariableOffers, variableOffersOf } from './variable-offers';

export interface WorkbenchOffers {
  readonly heldActs: HeldActs;
  readonly createOffers: CreateOffers;
  readonly editorOffers: EditorOffers;
  readonly variableOffers: VariableOffers;
  readonly saveToPackageOffers: SaveToPackageOffers;
  /**
   * A request started from a "+" that names no place: which kinds that
   * "+" holds, and what the shell's own create answers before it writes.
   */
  readonly offersRequestKind: (kind: RequestKind) => boolean;
}

export function useWorkbenchOffers(workspaceId: string | null, hasRequestCollection: boolean): WorkbenchOffers {
  const heldActs = useHeldActs(workspaceId);
  const createOffers = useMemo(() => createOffersOf(heldActs), [heldActs]);
  const editorOffers = useMemo(() => editorOffersOf(heldActs), [heldActs]);
  const variableOffers = useMemo(() => variableOffersOf(heldActs), [heldActs]);
  const saveToPackageOffers = useMemo(() => saveToPackageOffersOf(heldActs), [heldActs]);
  const offersRequestKind = useCallback(
    (kind: RequestKind) => offersRequestWithNoPlace(createOffers, kind, hasRequestCollection),
    [createOffers, hasRequestCollection],
  );
  return { heldActs, createOffers, editorOffers, variableOffers, saveToPackageOffers, offersRequestKind };
}
