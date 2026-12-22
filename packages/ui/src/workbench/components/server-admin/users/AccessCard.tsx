/**
 * A user's workspace access: a line a workspace with its role in a box
 * and a way to remove it, then a line that adds one more. Every change
 * here is to the page's draft, and waits for Save: a changed or an added
 * line carries the unsaved dot, and a removed one stays, struck through,
 * with the way to take the removal back. A deactivated record shows what
 * it held and changes nothing — the server refuses a change to it.
 */

import { Button, Select, Tag, Tooltip, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ModifiedDot from '../../../../shared/settings-rows/ModifiedDot';
import type { DirectoryUser } from '../use-server-directory';
import WorkspaceLabel from '../WorkspaceLabel';
import { WORKSPACE_OPTION_SEARCH, workspaceOptionsOf } from '../workspace-options';
import { type DirectoryRole, ROLE_LABELS, ROLE_VALUES } from './directory-roles';
import OpenCard from '../OpenCard';
import { useUsersModel } from './UsersModel';
import { isDeactivated } from './user-facts';
import { draftedGrants } from './users-draft';

const ROLE_BOX_WIDTH = 92;

const AccessCard: React.FC<{ user: DirectoryUser }> = ({ user }) => {
  const t = useT();
  const { token } = theme.useToken();
  const { draft, saving, serverWorkspaces, workspaceOf, wantRole, unwantRole } = useUsersModel();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [role, setRole] = useState<DirectoryRole>('viewer');

  const roleOptions = ROLE_VALUES.map((value) => ({ value, label: t(ROLE_LABELS[value]) }));
  const lines = draftedGrants(draft, user);
  const taken = new Set(lines.filter((grant) => grant.state !== 'removed').map((grant) => grant.workspaceId));
  const addable = workspaceOptionsOf((serverWorkspaces ?? []).filter((workspace) => !taken.has(workspace.id)));
  const locked = saving || isDeactivated(user);
  const rule = `1px solid ${token.colorBorderSecondary}`;

  function handleAdd(): void {
    if (!workspaceId) return;
    wantRole(user, workspaceId, role);
    setWorkspaceId(null);
  }

  return (
    <OpenCard title={t('workbench.serverAdmin.users.columnAccess')}>
      {lines.length === 0 && (
        <div style={{ padding: '5px 0', color: token.colorTextTertiary, borderBottom: rule }}>
          {t('workbench.serverAdmin.grants.none')}
        </div>
      )}
      {lines.map((grant) => {
        const removed = grant.state === 'removed';
        return (
          <div
            key={grant.workspaceId}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: rule }}
            data-testid={`server-admin-grant-${user.userId}-${grant.workspaceId}`}
            data-draft={grant.state}
          >
            <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <WorkspaceLabel
                workspace={workspaceOf(grant.workspaceId)}
                size={16}
                nameStyle={{
                  color: removed ? token.colorTextTertiary : token.colorText,
                  textDecoration: removed ? 'line-through' : undefined,
                }}
              />
              {grant.origin === 'idp' && (
                <Tooltip title={t('workbench.serverAdmin.grants.idpTooltip')}>
                  <Tag variant="filled" color="blue" style={{ marginInlineEnd: 0 }}>
                    IdP
                  </Tag>
                </Tooltip>
              )}
              {grant.state !== 'kept' && <ModifiedDot unsaved />}
            </span>
            {/* A role a newer server says stands in the box as it said it — never a refusal. */}
            <Select<string>
              size="small"
              style={{ width: ROLE_BOX_WIDTH }}
              value={grant.role}
              options={roleOptions}
              disabled={locked || removed}
              onChange={(next) => {
                const chosen = ROLE_VALUES.find((value) => value === next);
                if (chosen) wantRole(user, grant.workspaceId, chosen);
              }}
              data-testid={`server-admin-grant-role-${user.userId}-${grant.workspaceId}`}
            />
            {removed ? (
              <Button
                type="text"
                size="small"
                disabled={locked}
                onClick={() => unwantRole(user, grant.workspaceId)}
                data-testid={`server-admin-grant-undo-${user.userId}-${grant.workspaceId}`}
              >
                {t('workbench.serverAdmin.grants.undo')}
              </Button>
            ) : (
              <Button
                type="text"
                size="small"
                danger
                disabled={locked}
                onClick={() => wantRole(user, grant.workspaceId, null)}
                data-testid={`server-admin-grant-remove-${user.userId}-${grant.workspaceId}`}
              >
                {t('workbench.serverAdmin.grants.remove')}
              </Button>
            )}
          </div>
        );
      })}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 8 }}>
        <Select<string>
          size="small"
          placeholder={
            addable.length === 0
              ? t('workbench.serverAdmin.grants.everyWorkspace')
              : t('workbench.serverAdmin.grants.addPlaceholder')
          }
          style={{ flex: 1, minWidth: 0 }}
          value={workspaceId}
          options={addable}
          onChange={(next) => setWorkspaceId(next)}
          showSearch
          optionFilterProp={WORKSPACE_OPTION_SEARCH}
          disabled={locked || addable.length === 0}
          data-testid={`server-admin-grant-add-workspace-${user.userId}`}
        />
        <Select<DirectoryRole>
          size="small"
          style={{ width: ROLE_BOX_WIDTH }}
          value={role}
          options={roleOptions}
          onChange={(next) => setRole(next)}
          disabled={locked || addable.length === 0}
          data-testid={`server-admin-grant-add-role-${user.userId}`}
        />
        <Button
          size="small"
          onClick={handleAdd}
          disabled={locked || !workspaceId}
          data-testid={`server-admin-grant-add-${user.userId}`}
        >
          {t('workbench.serverAdmin.grants.add')}
        </Button>
      </div>
    </OpenCard>
  );
};

export default AccessCard;
