/**
 * The rules file's row, as a list of one row or none: there while the
 * Specs section is open and a workspace is shown, kept by a filter that
 * its name holds.
 */

import type { TreeRow } from '../../rows/tree-row';

export const RULES_FILE_TREE = 'rules-file';

/** The row's id is its tab's, so the row is the selected one while its tab is in front. */
const RULES_FILE_ROW_ID = 'rules-file';

export interface RulesFileRow extends TreeRow {
  readonly tree: typeof RULES_FILE_TREE;
  readonly of: {
    /** Whether the shown workspace has a rules file; false until the page knows. */
    readonly fileExists: boolean;
  };
}

export function isRulesFileRow(row: TreeRow): row is RulesFileRow {
  return row.tree === RULES_FILE_TREE;
}

export function rulesFileRows(label: string, fileExists: boolean, lowerFilter: string): RulesFileRow[] {
  if (lowerFilter && !label.toLowerCase().includes(lowerFilter)) return [];
  return [
    {
      id: RULES_FILE_ROW_ID,
      tree: RULES_FILE_TREE,
      kind: 'leaf',
      label,
      depth: 0,
      expandable: false,
      of: { fileExists },
    },
  ];
}
