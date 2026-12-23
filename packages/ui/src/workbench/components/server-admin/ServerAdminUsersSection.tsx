/**
 * Users domain tab body — the server's user directory: admission (users
 * + service accounts, with the seat and service-cap walls), the two
 * functional roles, per-workspace grants, passwords, git author email,
 * and deactivation.
 *
 * The page is laid out as an editor is: the editors' own header row —
 * the search where an editor's main field stands, Add user where its
 * main action stands, then Save and the ⋯ menu — over the page's head
 * and a bordered list that takes the height left, one line a user, as a
 * Paired devices page is, whose columns sort and filter it and whose
 * row opens in place; a directory with no user keeps its box and says so
 * inside it (`EmptyList`). It
 * composes the pieces under `users/` over the page's model
 * (`UsersModel`), which holds the directory and the draft. A user's
 * roles wait in that draft until the tab's Save, as an editor's changes do; what
 * has a dialog or a confirm of its own is written at once. Rendering is
 * probe-gated for honesty of affordance only — the server re-gates every
 * call as the caller per frame.
 */

import { UserAddOutlined } from '@ant-design/icons';
import { Button, Spin, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import EditorHeader from '../shell/EditorHeader';
import EmptyList from './EmptyList';
import ListBox from './ListBox';
import ListSearch from './ListSearch';
import NoMatch from './NoMatch';
import { AdministrationPageHead } from './page-head';
import { ListPage } from './section-chrome';
import { SERVER_ADMIN_SECTION_MAP } from './sections';
import { useAdministrationSave } from './tab-save/AdministrationSave';
import { useListFilters } from './use-list-filters';
import { useServerAdminIdentity } from './use-server-admin-status';
import AddUserDialog from './users/AddUserDialog';
import OpenUser from './users/OpenUser';
import UserFieldDialogs, { type OpenUserField } from './users/UserFieldDialogs';
import { useUsersModel } from './users/UsersModel';
import UsersTable from './users/UsersTable';
import { userFilters } from './users/user-filters';
import { listUsers, searchUsers } from './users/users-view';

const ServerAdminUsersSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const { users, authMeta, serverWorkspaces, actions, draft } = useUsersModel();
  const header = useAdministrationSave();
  // Who the server says the reader is: a desktop app's operator is no
  // directory user, and no row is theirs.
  const selfEmail = useServerAdminIdentity()?.email ?? null;
  const [query, setQuery] = useState('');
  const [openUserId, setOpenUserId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [openField, setOpenField] = useState<OpenUserField | null>(null);
  const directory = listUsers(users ?? []);
  const { shown, filterOf, clear } = useListFilters(
    directory,
    searchUsers(directory, query),
    userFilters(directory, draft, Date.now(), t),
  );

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-users"
    >
      <EditorHeader
        title={
          <ListSearch
            query={query}
            onQuery={setQuery}
            placeholder={t('workbench.serverAdmin.users.searchPlaceholder')}
            testId="server-admin-users-search"
          />
        }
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
      <ListPage>
        <AdministrationPageHead
          trail={[t('workbench.serverAdmin.nav.organizationGroup'), t('workbench.serverAdmin.panel.users')]}
          title={t('workbench.serverAdmin.users.sectionTitle')}
          count={users?.length}
          shown={users === null ? undefined : shown.length}
          description={t('workbench.serverAdmin.users.description')}
        />
        {users === null ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : (
          <ListBox testId="server-admin-users-list">
            <UsersTable
              users={shown}
              selfEmail={selfEmail}
              openUserId={openUserId}
              onToggle={(userId) => setOpenUserId((open) => (open === userId ? null : userId))}
              renderOpen={(user) => <OpenUser user={user} onOpenField={setOpenField} />}
              filterOf={filterOf}
              empty={
                <NoMatch
                  says={t('workbench.serverAdmin.users.noMatch')}
                  onClear={() => {
                    setQuery('');
                    clear();
                  }}
                />
              }
              none={
                users.length === 0 ? (
                  <EmptyList
                    icon={SERVER_ADMIN_SECTION_MAP.get('users')?.icon}
                    title={t('workbench.serverAdmin.users.emptyDirectory')}
                    sentence={t('workbench.serverAdmin.users.emptyDirectoryHint')}
                  />
                ) : undefined
              }
            />
          </ListBox>
        )}
      </ListPage>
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
