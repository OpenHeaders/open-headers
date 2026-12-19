/**
 * The Environments list's rows: a row an environment, with the two
 * marks that say which one is active and which is the default.
 */

import type { TreeRow } from '../../rows/tree-row';

export const ENVIRONMENTS_TREE = 'environments';

export interface EnvironmentsRow extends TreeRow {
  readonly tree: typeof ENVIRONMENTS_TREE;
  readonly of: { readonly uid: string; readonly active: boolean; readonly isDefault: boolean };
}

export function isEnvironmentsRow(row: TreeRow): row is EnvironmentsRow {
  return row.tree === ENVIRONMENTS_TREE;
}

export interface EnvironmentRowsInput {
  environments: readonly { uid: string; name: string }[];
  activeEnvironmentId: string | null;
  defaultEnvironmentId: string | null;
  lowerFilter: string;
}

export function environmentRows(input: EnvironmentRowsInput): EnvironmentsRow[] {
  const rows: EnvironmentsRow[] = [];
  for (const environment of input.environments) {
    if (input.lowerFilter && !environment.name.toLowerCase().includes(input.lowerFilter)) continue;
    rows.push({
      id: `env-${environment.uid}`,
      tree: ENVIRONMENTS_TREE,
      kind: 'leaf',
      label: environment.name,
      depth: 0,
      expandable: false,
      of: {
        uid: environment.uid,
        active: environment.uid === input.activeEnvironmentId,
        isDefault: environment.uid === input.defaultEnvironmentId,
      },
    });
  }
  return rows;
}
