/**
 * useTemplateTrees — the Templates section's two lists: the system
 * templates and the workspace's own, with the one face that draws a row
 * of either. See `useRulesTree` for when each is made again.
 */

import type { TreeNode as CoreTreeNode } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { useMemo } from 'react';
import type { RowOffers } from '../../../../offers/row-offers';
import { NO_ROWS } from '../../no-rows';
import { useKeptRows } from '../../rows/keep-rows';
import type { FaceOf, TreeRow } from '../../rows/tree-row';
import { type TemplateTreeActions, templatesFace } from './template-face';
import { isTemplatesRow, systemTemplateRows, type TemplatesRow, templateRows } from './template-rows';

export type { TemplateTreeActions };

/** What the two lists are read from — see `RulesTreeData`. */
export interface TemplateTreeData {
  /** What the person may do to a row of this tree — a row carries only the controls offered. */
  offers: RowOffers['templates'];
  /** Whether the Templates section is open: a folded section has no rows. */
  sectionOpen: boolean;
  templateCollectionTrees: readonly { uid: string; name: string; path: string; tree: CoreTreeNode[] }[];
  /** Reveal-aware expansion predicate — see `RulesTreeData`. */
  isExpandedKey: (id: string) => boolean;
  filterText: string;
}

export interface TemplateTrees {
  readonly systemRows: readonly TreeRow[];
  readonly rows: readonly TreeRow[];
  readonly faceOf: FaceOf;
}

const NO_TEMPLATE_ROWS: readonly TemplatesRow[] = NO_ROWS;

export function useTemplateTrees(data: TemplateTreeData, actions: TemplateTreeActions): TemplateTrees {
  const t = useT();
  const act = useSteadyActions(actions);
  const lowerFilter = data.filterText.toLowerCase();
  // Of the offers the system list reads one answer: whether a rule may be made from a template.
  const systemShown = data.sectionOpen && data.offers.ruleFromSystemTemplate;

  const systemWalked = useMemo(
    () => (systemShown ? systemTemplateRows({ isExpandedKey: data.isExpandedKey, lowerFilter, t }) : NO_TEMPLATE_ROWS),
    [systemShown, data.isExpandedKey, lowerFilter, t],
  );
  const systemRows = useKeptRows(systemWalked);

  const walked = useMemo(
    () =>
      data.sectionOpen
        ? templateRows({ trees: data.templateCollectionTrees, isExpandedKey: data.isExpandedKey, lowerFilter })
        : NO_TEMPLATE_ROWS,
    [data.sectionOpen, data.templateCollectionTrees, data.isExpandedKey, lowerFilter],
  );
  const rows = useKeptRows(walked);

  const faceOf = useMemo((): FaceOf => {
    const ctx = { offers: data.offers, t, act };
    return (row) => (isTemplatesRow(row) ? templatesFace(row, ctx) : null);
  }, [data.offers, t, act]);

  return useMemo(() => ({ systemRows, rows, faceOf }), [systemRows, rows, faceOf]);
}
