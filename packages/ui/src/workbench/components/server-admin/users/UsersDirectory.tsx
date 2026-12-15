/**
 * The directory itself: waiting while it is read, a sentence where it is
 * empty, and otherwise every user as a row, in the order the reader
 * chose.
 */

import { List, Segmented, Spin, Typography } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';
import { sortUsers, type UsersOrder } from './sort-users';
import UserRow from './UserRow';
import type { UserActions } from './use-user-actions';

const UsersDirectory: React.FC<{
  users: readonly DirectoryUser[] | null;
  actions: UserActions;
  workspaceName: (id: string) => string;
  workspaceOptions: ReadonlyArray<{ value: string; label: string }>;
  onEditPassword: (user: DirectoryUser) => void;
  onSetEmail: (user: DirectoryUser) => void;
  onEditGitEmail: (user: DirectoryUser) => void;
}> = ({ users, ...row }) => {
  const t = useT();
  const [order, setOrder] = useState<UsersOrder>('created');

  if (users === null) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
        <Spin size="small" />
      </div>
    );
  }
  if (users.length === 0) {
    return (
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t('workbench.serverAdmin.users.emptyDirectory')}
      </Typography.Text>
    );
  }
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
        <Segmented
          size="small"
          value={order}
          onChange={(value) => setOrder(value === 'lastSeen' ? 'lastSeen' : 'created')}
          options={[
            { value: 'created', label: t('workbench.serverAdmin.users.sortByCreated') },
            { value: 'lastSeen', label: t('workbench.serverAdmin.users.sortByLastSeen') },
          ]}
          data-testid="server-admin-users-sort"
        />
      </div>
      <List size="small" dataSource={sortUsers(users, order)} renderItem={(u) => <UserRow user={u} {...row} />} />
    </>
  );
};

export default UsersDirectory;
