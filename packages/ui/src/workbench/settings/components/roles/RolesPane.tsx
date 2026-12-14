/**
 * RolesPane — the Roles and permissions settings page: what each role
 * may do in the shown workspace and on the server that speaks for it,
 * read from the table every server enforces. The page changes nothing.
 *
 * A back end tells a host the acts the person holds and names no role,
 * so "your role" is the role whose bundle those acts are. A standing
 * that is no role's bundle gets no line and no mark, and the table reads
 * the same.
 *
 * The page lays the table out three ways behind the "View" switch at the
 * end of its first line; the choice is the person's setting, so the page
 * opens on the view they last read it in.
 */

import { type ServerAct, type WorkspaceAct, workspaceRoleOfActs } from '@openheaders/core/identity';
import { theme } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useWorkspaces } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useHeldServerActs } from '@openheaders/ui/shared/permissions/useHeldServerActs';
import { useOrgServesPublicCopies } from '@openheaders/ui/shared/workspace-org/use-org-public-copies';
import { useWorkbenchEditingScopeWorkspaceId } from '../../../hooks/EditingScopeWorkspaceContext';
import { useSetting } from '../../hooks';
import type { CategoryPaneProps } from '../../types';
import { Pane, PaneHeader, PaneSection } from '../pane-chrome';
import RoleTag from './RoleTag';
import RolesSide, { type RolesSideViews } from './RolesSide';
import RolesViewSwitch from './RolesViewSwitch';
import { columnsHeldWhole, SERVER_ROLE_COLUMNS, WORKSPACE_ROLE_COLUMNS } from './role-columns';
import { linkLineKey } from './role-link';
import { SERVER_ROLE_CARDS, WORKSPACE_ROLE_CARDS } from './roles-by-role';
import { SERVER_ROLES_PERMISSIONS, WORKSPACE_ROLES_PERMISSIONS } from './roles-permissions';
import { SERVER_ROLES_SUMMARY, WORKSPACE_ROLES_SUMMARY } from './roles-summary';

const NO_COLUMN: ReadonlySet<string> = new Set();

const WORKSPACE_VIEWS: RolesSideViews<WorkspaceAct> = {
  summary: WORKSPACE_ROLES_SUMMARY,
  permissions: WORKSPACE_ROLES_PERMISSIONS,
  cards: WORKSPACE_ROLE_CARDS,
};

const SERVER_VIEWS: RolesSideViews<ServerAct> = {
  summary: SERVER_ROLES_SUMMARY,
  permissions: SERVER_ROLES_PERMISSIONS,
  cards: SERVER_ROLE_CARDS,
};

const RolesPane: React.FC<CategoryPaneProps> = ({ category }) => {
  const { token } = theme.useToken();
  const t = useT();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const { workspaces } = useWorkspaces();
  const workspace = workspaces.find((candidate) => candidate.id === workspaceId) ?? null;
  const held = useHeldActs(workspaceId);
  const heldOnServer = useHeldServerActs();
  const [view, setView] = useSetting('roles.view');
  const [workspaceFolded, setWorkspaceFolded] = useState(false);
  const [serverFolded, setServerFolded] = useState(true);

  const ownRole = held.known ? workspaceRoleOfActs(held.holds) : null;
  const ownColumn = WORKSPACE_ROLE_COLUMNS.find((column) => column.id === ownRole) ?? null;
  const ownColumns = useMemo(() => (ownRole === null ? NO_COLUMN : new Set<string>([ownRole])), [ownRole]);
  const orgId = workspace?.orgId ?? null;
  const servesPublicCopies = useOrgServesPublicCopies(orgId);
  const ownServerColumns = useMemo(
    () =>
      orgId === null || !heldOnServer.known
        ? NO_COLUMN
        : columnsHeldWhole(SERVER_ROLE_COLUMNS, (act) => heldOnServer.holds(act, orgId)),
    [heldOnServer, orgId],
  );

  return (
    <Pane>
      <PaneHeader category={category} />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          columnGap: 6,
          rowGap: 4,
          padding: '3px 0',
          marginBottom: 14,
          fontSize: 13,
          color: token.colorText,
        }}
      >
        {ownColumn !== null && workspace !== null && (
          <span data-testid="roles-own-role" style={{ display: 'contents' }}>
            <span>{t('workbench.settings.rolesPane.yourRole', { name: workspace.name })}</span>
            <RoleTag>{t(ownColumn.nameKey)}</RoleTag>
          </span>
        )}
        <RolesViewSwitch view={view} onView={setView} />
      </div>

      <PaneSection
        title={t('workbench.settings.rolesPane.inWorkspace')}
        collapsed={workspaceFolded}
        onToggle={() => setWorkspaceFolded((folded) => !folded)}
      >
        <RolesSide
          side="workspace"
          view={view}
          views={WORKSPACE_VIEWS}
          mine={ownColumns}
          linkLine={linkLineKey(servesPublicCopies)}
        />
      </PaneSection>

      <PaneSection
        title={t('workbench.settings.rolesPane.onServer')}
        collapsed={serverFolded}
        onToggle={() => setServerFolded((folded) => !folded)}
      >
        <RolesSide side="server" view={view} views={SERVER_VIEWS} mine={ownServerColumns} />
      </PaneSection>
    </Pane>
  );
};

export default RolesPane;
