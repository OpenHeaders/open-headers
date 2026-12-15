/**
 * Users domain tab body — the server's user directory: admission (users
 * + service accounts, with the seat and service-cap walls), the two
 * functional roles, per-workspace grants, passwords, git author email,
 * and deactivation.
 *
 * The page composes the pieces under `users/`: the directory is read by
 * `useServerDirectory`, and every write is made by `useUserActions`.
 * Rendering is probe-gated for honesty of affordance only — the server
 * re-gates every call as the caller per frame.
 */

import { theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { SectionHeader } from './section-chrome';
import { useServerDirectory } from './use-server-directory';
import AddUserForm from './users/AddUserForm';
import UserFieldDialogs, { type OpenUserField } from './users/UserFieldDialogs';
import UsersDirectory from './users/UsersDirectory';
import { useUserActions } from './users/use-user-actions';

const ServerAdminUsersSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const { users, authMeta, refresh, workspaceName, workspaceOptions } = useServerDirectory(true);
  const actions = useUserActions(users, refresh);
  const [openField, setOpenField] = useState<OpenUserField | null>(null);

  return (
    <section style={{ marginBottom: 12 }}>
      <SectionHeader
        title={t('workbench.serverAdmin.users.sectionTitle')}
        hint={t('workbench.serverAdmin.users.sectionHint')}
      />
      <div
        className="settings-card"
        style={{
          background: token.colorBgContainer,
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 10,
          padding: 12,
        }}
      >
        <AddUserForm
          authMeta={authMeta}
          workspaceOptions={workspaceOptions}
          spaced={users !== null && users.length > 0}
          onAdd={actions.addUser}
        />
        <UsersDirectory
          users={users}
          actions={actions}
          workspaceName={workspaceName}
          workspaceOptions={workspaceOptions}
          onEditPassword={(user) => setOpenField({ field: 'password', user })}
          onSetEmail={(user) => setOpenField({ field: 'email', user })}
          onEditGitEmail={(user) => setOpenField({ field: 'gitEmail', user })}
        />
      </div>
      <UserFieldDialogs open={openField} actions={actions} onClose={() => setOpenField(null)} />
    </section>
  );
};

export default ServerAdminUsersSection;
