/**
 * The directory in the Administration table (`AdminTable`), one line a
 * user: who it is and what stands out about the record, what they can
 * open at a glance, and when they were last seen — how long ago over
 * the day, as a device line says it was last used. The columns keep
 * their widths, and each sorts and filters. A press anywhere on a row opens that user under it, and
 * a press again closes it; one user is open at a time.
 */

import { theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatAgo } from '../../../../shared/awareness/format-ago';
import AdminTable, { type AdminRowAttributes } from '../AdminTable';
import type { AdminColumn } from '../admin-columns';
import { compareNames } from '../compare-names';
import type { ColumnFilter } from '../list-filter';
import { formatDay } from '../section-chrome';
import type { DirectoryUser } from '../use-server-directory';
import AccessSummary from './AccessSummary';
import UserCell from './UserCell';
import { isSelf, isServiceAccount, sentenceCase } from './user-facts';
import { useUsersModel } from './UsersModel';
import { isUserDrafted } from './users-draft';
import { compareAccess, compareLastSeen } from './users-view';

const userKey = (user: DirectoryUser): string => user.userId;

const UsersTable: React.FC<{
  users: readonly DirectoryUser[];
  selfEmail: string | null;
  openUserId: string | null;
  onToggle: (userId: string) => void;
  renderOpen: (user: DirectoryUser) => React.ReactNode;
  filterOf: (column: string) => ColumnFilter | undefined;
  /** What the list says when a search or a filter leaves it no user. */
  empty: React.ReactNode;
  /** Given while the list holds no user at all: what it says then. */
  none?: React.ReactNode;
}> = ({ users, selfEmail, openUserId, onToggle, renderOpen, filterOf, empty, none }) => {
  const { t, locale } = useLocale();
  const { draft } = useUsersModel();
  const { token } = theme.useToken();

  function lastSeen(user: DirectoryUser): React.ReactNode {
    // An older server's projection has no last-seen field: nothing is said rather than guessed.
    if (user.lastSeenAt === undefined) return <span style={{ color: token.colorTextSecondary }}>—</span>;
    if (user.lastSeenAt === null) {
      const never = isServiceAccount(user)
        ? 'workbench.serverAdmin.users.neverSeenService'
        : 'workbench.serverAdmin.users.neverSeen';
      return <span style={{ color: token.colorTextSecondary }}>{sentenceCase(t(never), locale)}</span>;
    }
    return (
      <div>
        <div style={{ color: token.colorText }}>{formatAgo(Date.now() - user.lastSeenAt, locale)}</div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{formatDay(locale, user.lastSeenAt)}</div>
      </div>
    );
  }

  function rowProps(user: DirectoryUser): AdminRowAttributes {
    return {
      className: 'oh-admin-row',
      tabIndex: 0,
      'aria-expanded': user.userId === openUserId,
      style: { cursor: 'pointer' },
      onClick: () => onToggle(user.userId),
      onKeyDown: (event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onToggle(user.userId);
      },
      'data-testid': `server-admin-user-${user.userId}`,
    };
  }

  const columns: AdminColumn<DirectoryUser>[] = [
    {
      key: 'user',
      title: t('workbench.serverAdmin.users.columnUser'),
      sorter: (a, b) => compareNames(a.displayName, b.displayName, locale),
      filter: filterOf('user'),
      render: (user) => (
        <UserCell user={user} isSelf={isSelf(user, selfEmail)} unsaved={isUserDrafted(draft, user.userId)} />
      ),
    },
    {
      key: 'access',
      title: t('workbench.serverAdmin.users.columnAccess'),
      width: 230,
      sorter: (a, b) => compareAccess(a, b, draft),
      filter: filterOf('access'),
      render: (user) => <AccessSummary user={user} />,
    },
    {
      key: 'lastSeen',
      title: t('workbench.serverAdmin.users.columnLastSeen'),
      width: 128,
      sorter: compareLastSeen,
      filter: filterOf('lastSeen'),
      render: (user) => lastSeen(user),
    },
  ];

  return (
    <AdminTable<DirectoryUser>
      rows={users}
      rowKey={userKey}
      columns={columns}
      onRow={rowProps}
      openKey={openUserId}
      renderOpen={renderOpen}
      empty={empty}
      none={none}
    />
  );
};

export default UsersTable;
