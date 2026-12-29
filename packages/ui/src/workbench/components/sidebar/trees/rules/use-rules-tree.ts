/**
 * useRulesTree — the Rules tree of the shown workspace: its rows, and
 * the face of any one of them.
 *
 * The rows are walked again when a piece of the data they are read from
 * changes, and a row that shows what it showed is kept. The face is
 * another function when what every row is drawn with changes — the
 * controls offered, the words, the tone — and at no press and no render
 * above: the actions pass through the door.
 */

import type { TreeNode as CoreTreeNode, Rule } from '@openheaders/core/types';
import type { PauseMarkers } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import type { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { useMemo } from 'react';
import type { RowOffers } from '../../../../offers/row-offers';
import { NO_ROWS } from '../../no-rows';
import { useKeptRows } from '../../rows/keep-rows';
import type { FaceOf, SidebarTree } from '../../rows/tree-row';
import { emptyBlockPlaces } from '../empty-block';
import { recordsByUid } from '../records-by-uid';
import { useLiveChildren } from '../use-live-children';
import { rulesFace } from './rule-face';
import { isRulesRow, type RulesRow, rulesRows } from './rule-rows';
import type { RulesTreeActions } from './rules-context';

export type { RulesTreeActions };

/** What the tree is read from: its rows are walked again when one of these changes, and at no other render. */
export interface RulesTreeData {
  /** What the person may do to a row of this tree — a row carries only the controls offered. */
  offers: RowOffers['rules'];
  /** Whether the Rules section is open: a folded section has no rows. */
  sectionOpen: boolean;
  rules: readonly Rule[];
  localCollectionTrees: readonly { uid: string; name: string; path: string; tree: CoreTreeNode[] }[];
  /** The workspace's rule collections, the list a write to a rule leaves as it stood. */
  localCollections: readonly { uid: string; path: string }[];
  pauseMarkers: PauseMarkers;
  pausedUids: ReadonlySet<string>;
  unresolvableRuleUids: ReadonlySet<string>;
  /** What a row reads its rule's references with, to say why an unresolved rule is one. */
  resolver: ReturnType<typeof useVariableResolver>;
  dirtyRuleUids?: ReadonlySet<string>;
  /**
   * Reveal-aware expansion predicate (owned by the frame): the kept
   * expansion normally; while a filter or search query is live, every
   * branch defaults OPEN and the user's in-reveal collapses override it —
   * so the caret and the children always agree.
   */
  isExpandedKey: (id: string) => boolean;
  filterText: string;
}

const NO_RULES_ROWS: readonly RulesRow[] = NO_ROWS;

export function useRulesTree(data: RulesTreeData, actions: RulesTreeActions): SidebarTree {
  const t = useT();
  const { dirtyTone } = useUiTheme();
  const act = useSteadyActions(actions);
  const childrenOf = useLiveChildren(data.localCollectionTrees);
  const lowerFilter = data.filterText.toLowerCase();

  const rulesByUid = useMemo(() => recordsByUid(data.rules), [data.rules]);
  // An empty container's block is as tall as what it offers: its buttons, or its title alone.
  const { collection, folder } = data.offers;
  const collectionBlock = emptyBlockPlaces({ buttons: collection.addRule || collection.addFolder, sentence: false });
  const folderBlock = emptyBlockPlaces({ buttons: folder.addRule || folder.addFolder, sentence: false });
  const walked = useMemo(
    () =>
      data.sectionOpen
        ? rulesRows({
            trees: data.localCollectionTrees,
            rulesByUid,
            pauseMarkers: data.pauseMarkers,
            pausedUids: data.pausedUids,
            unresolvableRuleUids: data.unresolvableRuleUids,
            dirtyRuleUids: data.dirtyRuleUids,
            isExpandedKey: data.isExpandedKey,
            lowerFilter,
            emptyPlaces: { collection: collectionBlock, folder: folderBlock },
          })
        : NO_RULES_ROWS,
    [
      data.sectionOpen,
      data.localCollectionTrees,
      rulesByUid,
      data.pauseMarkers,
      data.pausedUids,
      data.unresolvableRuleUids,
      data.dirtyRuleUids,
      data.isExpandedKey,
      lowerFilter,
      collectionBlock,
      folderBlock,
    ],
  );
  const rows = useKeptRows(walked);

  const faceOf = useMemo((): FaceOf => {
    const ctx = {
      offers: data.offers,
      t,
      dirtyTone,
      act,
      childrenOf,
      collections: data.localCollections,
      resolver: data.resolver,
    };
    return (row) => (isRulesRow(row) ? rulesFace(row, ctx) : null);
  }, [data.offers, t, dirtyTone, act, childrenOf, data.localCollections, data.resolver]);

  return useMemo(() => ({ rows, faceOf }), [rows, faceOf]);
}
