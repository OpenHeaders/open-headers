/**
 * What the Git columns filter by: whether a workspace has a folder, the
 * branch checked out, whether work waits to be committed, how the
 * branch stands against its remote, and when the last commit was made.
 * The keys are the table's columns'.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { ListFilters } from '../list-filter';
import { momentFilter } from '../moment-filter';
import { type GitRow, lastCommitAt, remoteStateOf, repoOf } from './git-row';

export function gitFilters(rows: readonly GitRow[], now: number, t: Translate): ListFilters<GitRow> {
  const branches = [...new Set(rows.flatMap((row) => repoOf(row)?.branch ?? []))].sort();
  return {
    workspace: {
      values: [
        { value: 'bound', label: t('workbench.serverAdmin.git.withFolder') },
        { value: 'unbound', label: t('workbench.serverAdmin.git.noFolder') },
      ],
      has: (row, value) => (row.folder === null) === (value === 'unbound'),
    },
    branch: {
      values: branches.map((name) => ({ value: name, label: name })),
      has: (row, value) => repoOf(row)?.branch === value,
    },
    changes: {
      values: [
        { value: 'dirty', label: t('workbench.serverAdmin.git.uncommittedChanges') },
        { value: 'clean', label: t('workbench.serverAdmin.git.clean') },
      ],
      has: (row, value) => {
        const status = repoOf(row);
        return status !== null && (status.dirtyFiles ?? 0) > 0 === (value === 'dirty');
      },
    },
    remote: {
      values: [
        { value: 'sync', label: t('workbench.serverAdmin.git.inSync') },
        { value: 'ahead', label: t('workbench.serverAdmin.git.filterAhead') },
        { value: 'behind', label: t('workbench.serverAdmin.git.filterBehind') },
        { value: 'none', label: t('workbench.serverAdmin.git.noRemote') },
      ],
      // A branch both ahead and behind is listed under each.
      has: (row, value) => {
        const status = repoOf(row);
        if (status === null) return false;
        const state = remoteStateOf(status);
        return state === value || (state === 'diverged' && (value === 'ahead' || value === 'behind'));
      },
    },
    lastCommit: momentFilter(lastCommitAt, now, t),
  };
}
