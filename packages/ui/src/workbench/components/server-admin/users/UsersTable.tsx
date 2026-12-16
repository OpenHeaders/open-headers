/**
 * The directory as a table, one line a user: who it is and what stands
 * out about the record, what they can open at a glance, and when they
 * were last seen — how long ago over the day, as a device line says it
 * was last used. The columns keep their widths. A press anywhere on a
 * row opens that user under it, and a press again closes it; one user
 * is open at a time.
 */

import { ConfigProvider, Table, theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatAgo } from '../../../../shared/awareness/format-ago';
import { formatDay } from '../section-chrome';
import type { DirectoryUser } from '../use-server-directory';
import AccessSummary from './AccessSummary';
import UserCell from './UserCell';
import { isSelf, isServiceAccount, sentenceCase } from './user-facts';
import { useUsersModel } from './UsersModel';
import { isUserDrafted } from './users-draft';
import { compareLastSeen } from './users-view';

type RowProps = React.HTMLAttributes<HTMLElement> & { 'data-testid': string };

// The head carries no band and no dividers. The table's own ground is left as it is: a sorted
// column is tinted over it, and over nothing it goes black. The row under the pointer is the
// Paired devices rows' grey (`.oh-admin-row` in editor.less).
const TABLE_LOOK = {
  components: { Table: { headerBg: 'transparent', headerSplitColor: 'transparent' } },
};

const UsersTable: React.FC<{
  users: readonly DirectoryUser[];
  selfEmail: string | null;
  openUserId: string | null;
  onToggle: (userId: string) => void;
  renderOpen: (user: DirectoryUser) => React.ReactNode;
}> = ({ users, selfEmail, openUserId, onToggle, renderOpen }) => {
  const { t, locale } = useLocale();
  const { draft } = useUsersModel();
  const { token } = theme.useToken();
  const heading = (text: string): React.ReactNode => <span style={{ fontWeight: 500 }}>{text}</span>;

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

  function rowProps(user: DirectoryUser): RowProps {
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

  return (
    <ConfigProvider theme={TABLE_LOOK}>
      <Table<DirectoryUser>
        size="middle"
        rowKey="userId"
        tableLayout="fixed"
        rowHoverable={false}
        pagination={false}
        dataSource={[...users]}
        locale={{ emptyText: t('workbench.serverAdmin.users.noMatch') }}
        onRow={rowProps}
        expandable={{
          showExpandColumn: false,
          expandedRowKeys: openUserId === null ? [] : [openUserId],
          expandedRowRender: renderOpen,
        }}
        columns={[
          {
            key: 'user',
            title: heading(t('workbench.serverAdmin.users.columnUser')),
            render: (_, user) => (
              <UserCell user={user} isSelf={isSelf(user, selfEmail)} unsaved={isUserDrafted(draft, user.userId)} />
            ),
          },
          {
            key: 'access',
            title: heading(t('workbench.serverAdmin.users.columnAccess')),
            width: 230,
            render: (_, user) => <AccessSummary user={user} />,
          },
          {
            key: 'lastSeen',
            title: heading(t('workbench.serverAdmin.users.columnLastSeen')),
            width: 120,
            sorter: compareLastSeen,
            sortDirections: ['ascend', 'descend'],
            render: (_, user) => lastSeen(user),
          },
        ]}
      />
    </ConfigProvider>
  );
};

export default UsersTable;
