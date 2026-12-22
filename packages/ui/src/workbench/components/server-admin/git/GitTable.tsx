/**
 * The server's workspaces in the Administration table (`AdminTable`),
 * one line a workspace: what it is and the folder it is bound to, its
 * branch, the work that waits to be committed, how it stands against
 * its remote, and when it was last committed to. Each column sorts and
 * filters. A press anywhere on a row opens that workspace under it, and
 * a press again closes it; one workspace is open at a time.
 */

import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import AdminTable, { type AdminRowAttributes } from '../AdminTable';
import type { AdminColumn } from '../admin-columns';
import { compareNames } from '../compare-names';
import type { ColumnFilter } from '../list-filter';
import BranchCell from './BranchCell';
import ChangesCell from './ChangesCell';
import { type GitRow, rowIdOf } from './git-row';
import { compareBranch, compareChanges, compareLastCommit, compareRemote } from './git-view';
import LastCommitCell from './LastCommitCell';
import RemoteCell from './RemoteCell';
import WorkspaceCell from './WorkspaceCell';

const GitTable: React.FC<{
  rows: readonly GitRow[];
  openId: string | null;
  onToggle: (workspaceId: string) => void;
  renderOpen: (row: GitRow) => React.ReactNode;
  filterOf: (column: string) => ColumnFilter | undefined;
  /** What the list says when a search or a filter leaves it no workspace. */
  empty: React.ReactNode;
  /** Given while the list holds no workspace at all: what it says then. */
  none?: React.ReactNode;
}> = ({ rows, openId, onToggle, renderOpen, filterOf, empty, none }) => {
  const { t, locale } = useLocale();

  function rowProps(row: GitRow): AdminRowAttributes {
    const id = rowIdOf(row);
    return {
      className: 'oh-admin-row',
      tabIndex: 0,
      'aria-expanded': id === openId,
      style: { cursor: 'pointer' },
      onClick: () => onToggle(id),
      onKeyDown: (event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onToggle(id);
      },
      'data-testid': `server-admin-git-row-${id}`,
    };
  }

  const columns: AdminColumn<GitRow>[] = [
    {
      key: 'workspace',
      title: t('workbench.serverAdmin.git.workspaceLabel'),
      sorter: (a, b) => compareNames(a.workspace.name, b.workspace.name, locale),
      filter: filterOf('workspace'),
      render: (row) => <WorkspaceCell row={row} />,
    },
    {
      key: 'branch',
      title: t('workbench.serverAdmin.git.columnBranch'),
      width: 160,
      sorter: (a, b) => compareBranch(a, b, locale),
      filter: filterOf('branch'),
      render: (row) => <BranchCell row={row} />,
    },
    {
      key: 'changes',
      title: t('workbench.serverAdmin.git.columnChanges'),
      width: 136,
      sorter: compareChanges,
      filter: filterOf('changes'),
      render: (row) => <ChangesCell row={row} />,
    },
    {
      key: 'remote',
      title: t('workbench.serverAdmin.git.columnRemote'),
      width: 190,
      sorter: compareRemote,
      filter: filterOf('remote'),
      render: (row) => <RemoteCell row={row} />,
    },
    {
      key: 'lastCommit',
      title: t('workbench.serverAdmin.git.columnLastCommit'),
      width: 160,
      sorter: compareLastCommit,
      filter: filterOf('lastCommit'),
      render: (row) => <LastCommitCell row={row} />,
    },
  ];

  return (
    <AdminTable<GitRow>
      rows={rows}
      rowKey={rowIdOf}
      columns={columns}
      onRow={rowProps}
      openKey={openId}
      renderOpen={renderOpen}
      empty={empty}
      none={none}
    />
  );
};

export default GitTable;
