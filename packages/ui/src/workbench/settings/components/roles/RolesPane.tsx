/**
 * RolesPane — the Roles and permissions settings page: what each role
 * may do in the shown workspace and on the server that speaks for it,
 * read from the table every server enforces. The page changes nothing.
 *
 * A back end tells a host the acts the person holds and names no role,
 * so "your role" is the role whose bundle those acts are. A standing
 * that is no role's bundle gets no line and no mark, and the table reads
 * the same.
 */

import { workspaceRoleOfActs } from '@openheaders/core/identity';
import { theme } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useWorkspaces } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useHeldServerActs } from '@openheaders/ui/shared/permissions/useHeldServerActs';
import { useWorkbenchEditingScopeWorkspaceId } from '../../../hooks/EditingScopeWorkspaceContext';
import type { CategoryPaneProps } from '../../types';
import { Pane, PaneHeader, PaneSection } from '../pane-chrome';
import RoleTag from './RoleTag';
import RolesSummaryTable from './RolesSummaryTable';
import { columnsHeldWhole, SERVER_ROLES_SUMMARY, WORKSPACE_ROLES_SUMMARY } from './roles-summary';

const NO_COLUMN: ReadonlySet<string> = new Set();

const RolesPane: React.FC<CategoryPaneProps> = ({ category }) => {
  const { token } = theme.useToken();
  const t = useT();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const { workspaces } = useWorkspaces();
  const workspace = workspaces.find((candidate) => candidate.id === workspaceId) ?? null;
  const held = useHeldActs(workspaceId);
  const heldOnServer = useHeldServerActs();
  const [workspaceFolded, setWorkspaceFolded] = useState(false);
  const [serverFolded, setServerFolded] = useState(true);

  const ownRole = held.known ? workspaceRoleOfActs(held.holds) : null;
  const ownColumn = WORKSPACE_ROLES_SUMMARY.columns.find((column) => column.id === ownRole) ?? null;
  const ownColumns = useMemo(() => (ownRole === null ? NO_COLUMN : new Set<string>([ownRole])), [ownRole]);
  const orgId = workspace?.orgId ?? null;
  const ownServerColumns = useMemo(
    () =>
      orgId === null || !heldOnServer.known
        ? NO_COLUMN
        : columnsHeldWhole(SERVER_ROLES_SUMMARY, (act) => heldOnServer.holds(act, orgId)),
    [heldOnServer, orgId],
  );

  return (
    <Pane>
      <PaneHeader category={category} />

      {ownColumn !== null && workspace !== null && (
        <div
          data-testid="roles-own-role"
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
          <span>{t('workbench.settings.rolesPane.yourRole', { name: workspace.name })}</span>
          <RoleTag>{t(ownColumn.nameKey)}</RoleTag>
        </div>
      )}

      <PaneSection
        title={t('workbench.settings.rolesPane.inWorkspace')}
        collapsed={workspaceFolded}
        onToggle={() => setWorkspaceFolded((folded) => !folded)}
      >
        <RolesSummaryTable
          summary={WORKSPACE_ROLES_SUMMARY}
          mine={ownColumns}
          withLink
          testId="roles-summary-workspace"
        />
      </PaneSection>

      <PaneSection
        title={t('workbench.settings.rolesPane.onServer')}
        collapsed={serverFolded}
        onToggle={() => setServerFolded((folded) => !folded)}
      >
        <RolesSummaryTable summary={SERVER_ROLES_SUMMARY} mine={ownServerColumns} testId="roles-summary-server" />
      </PaneSection>
    </Pane>
  );
};

export default RolesPane;
