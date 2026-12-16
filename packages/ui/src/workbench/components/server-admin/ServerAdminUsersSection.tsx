/**
 * Users domain tab body — the server's user directory: admission (users
 * + service accounts, with the seat and service-cap walls), the two
 * functional roles, per-workspace grants, passwords, git author email,
 * and deactivation.
 *
 * The page is laid out as an editor is: the editors' own header row —
 * what narrows the list where an editor's main field stands, Add user
 * where its main action stands, then Save and the ⋯ menu — over a
 * scrolling column that holds a bordered list, one line a user, as the
 * Paired devices page's lists are, whose row opens in place. It composes the pieces under `users/` over the page's model
 * (`UsersModel`), which holds the directory and the draft. A user's
 * roles wait in that draft until Save, as an editor's changes do; what
 * has a dialog or a confirm of its own is written at once. Rendering is
 * probe-gated for honesty of affordance only — the server re-gates every
 * call as the caller per frame.
 */

import { TeamOutlined, UserAddOutlined } from '@ant-design/icons';
import { Button, Spin, Typography, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import EditorHeader from '../shell/EditorHeader';
import ListGroup from './ListGroup';
import { AdministrationPageHead } from './page-head';
import { PageColumn } from './section-chrome';
import { useServerAdminIdentity } from './use-server-admin-status';
import AddUserDialog from './users/AddUserDialog';
import OpenUser from './users/OpenUser';
import UserFieldDialogs, { type OpenUserField } from './users/UserFieldDialogs';
import { useUsersModel } from './users/UsersModel';
import UsersTable from './users/UsersTable';
import UsersToolbar from './users/UsersToolbar';
import { listUsers, type UsersShown } from './users/users-view';

const PAGE_WIDTH = 960;

const ServerAdminUsersSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const { users, authMeta, serverWorkspaces, actions, header } = useUsersModel();
  // Who the server says the reader is: a desktop app's operator is no
  // directory user, and no row is theirs.
  const selfEmail = useServerAdminIdentity()?.email ?? null;
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState<UsersShown>('everyone');
  const [openUserId, setOpenUserId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [openField, setOpenField] = useState<OpenUserField | null>(null);

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-users"
    >
      <EditorHeader
        title={<UsersToolbar query={query} shown={shown} onQuery={setQuery} onShown={setShown} />}
        actions={
          <Button
            size="small"
            type="primary"
            icon={<UserAddOutlined />}
            style={{ fontSize: 11 }}
            onClick={() => setAdding(true)}
            data-testid="server-admin-add-open"
          >
            {t('workbench.serverAdmin.users.addUser')}
          </Button>
        }
        shell={header}
      />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <PageColumn maxWidth={PAGE_WIDTH}>
          <AdministrationPageHead
            trail={[t('workbench.serverAdmin.nav.organizationGroup'), t('workbench.serverAdmin.panel.users')]}
            title={t('workbench.serverAdmin.users.sectionTitle')}
            count={users?.length}
            description={t('workbench.serverAdmin.users.description')}
          />
          {users === null ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
              <Spin size="small" />
            </div>
          ) : users.length === 0 ? (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('workbench.serverAdmin.users.emptyDirectory')}
            </Typography.Text>
          ) : (
            <ListGroup
              title={t('workbench.serverAdmin.users.sectionTitle')}
              hint={t('workbench.serverAdmin.users.listHint')}
              icon={<TeamOutlined />}
              testId="server-admin-users-group"
            >
              <UsersTable
                users={listUsers(users, query, shown)}
                selfEmail={selfEmail}
                openUserId={openUserId}
                onToggle={(userId) => setOpenUserId((open) => (open === userId ? null : userId))}
                renderOpen={(user) => <OpenUser user={user} onOpenField={setOpenField} />}
              />
            </ListGroup>
          )}
        </PageColumn>
      </div>
      <AddUserDialog
        open={adding}
        authMeta={authMeta}
        workspaces={serverWorkspaces ?? []}
        onAdd={actions.addUser}
        onClose={() => setAdding(false)}
      />
      <UserFieldDialogs open={openField} actions={actions} onClose={() => setOpenField(null)} />
    </div>
  );
};

export default ServerAdminUsersSection;
