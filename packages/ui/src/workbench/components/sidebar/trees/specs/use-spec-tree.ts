/**
 * useSpecTree — the Specs list of the shown workspace: a row a spec with
 * its outline under it, and the face of any one of them. See
 * `useRulesTree` for when each is made again.
 */

import type { Spec } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { useMemo, useSyncExternalStore } from 'react';
import type { RowOffers } from '../../../../offers/row-offers';
import { getSpecLiveOutlines, subscribeSpecLiveOutlines } from '../../../specs/spec-live-outline';
import { NO_ROWS } from '../../no-rows';
import { useKeptRows } from '../../rows/keep-rows';
import type { FaceOf, SidebarTree } from '../../rows/tree-row';
import type { SpecOutlineReader } from '../../useSpecOutlines';
import { type SpecListActions, specsFace } from './spec-face';
import { isSpecsRow, type SpecsRow, specRows } from './spec-rows';

export type { SpecListActions };

/** What the list is read from — see `RulesTreeData`. */
export interface SpecListData {
  /** What the person may do to a spec's row and to a row of its files. */
  offers: RowOffers['specs'];
  specs: readonly Spec[];
  /** Whether the Specs section is open: a folded section has no rows, and no spec's text is read for one. */
  sectionOpen: boolean;
  /** A spec's outline groups — asked for a spec whose rows show, and for one whose row's end is read off its text. */
  outlineOf: SpecOutlineReader;
  /** Specs with a linked collection that has drifted — the row's badge; derived at read time, never cached. */
  driftedSpecUids: ReadonlySet<string>;
  /** Specs whose tab holds unsaved work — the row's dot. */
  dirtySpecUids?: ReadonlySet<string>;
  filterText: string;
  isExpandedKey: (id: string) => boolean;
}

const NO_SPEC_ROWS: readonly SpecsRow[] = NO_ROWS;

export function useSpecTree(data: SpecListData, actions: SpecListActions): SidebarTree {
  const t = useT();
  const { dirtyTone } = useUiTheme();
  const act = useSteadyActions(actions);
  const live = useSyncExternalStore(subscribeSpecLiveOutlines, getSpecLiveOutlines);
  const lowerFilter = data.filterText.toLowerCase();

  const walked = useMemo(
    () =>
      data.sectionOpen
        ? specRows({
            specs: data.specs,
            outlineOf: data.outlineOf,
            live,
            driftedSpecUids: data.driftedSpecUids,
            dirtySpecUids: data.dirtySpecUids,
            isExpandedKey: data.isExpandedKey,
            lowerFilter,
            t,
          })
        : NO_SPEC_ROWS,
    [
      data.sectionOpen,
      data.specs,
      data.outlineOf,
      live,
      data.driftedSpecUids,
      data.dirtySpecUids,
      data.isExpandedKey,
      lowerFilter,
      t,
    ],
  );
  const rows = useKeptRows(walked);

  const faceOf = useMemo((): FaceOf => {
    const ctx = { offers: data.offers, t, dirtyTone, act };
    return (row) => (isSpecsRow(row) ? specsFace(row, ctx) : null);
  }, [data.offers, t, dirtyTone, act]);

  return useMemo(() => ({ rows, faceOf }), [rows, faceOf]);
}
