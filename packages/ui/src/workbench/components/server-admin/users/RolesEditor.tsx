import { Checkbox, Tooltip } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';

/**
 * The two functional roles the resolver reads off a user's org
 * membership. Rendered as state beside the grants, not as actions among
 * them, because that is what they are — and because server-admin is
 * deliberately NOT workspace access: an admin still needs a grant to
 * read a workspace (the front-door plan §4.4). Deactivated records show
 * their roles read-only; the server refuses to change them.
 */
const RolesEditor: React.FC<{
  user: DirectoryUser;
  onSetDaemonAdmin: (userId: string, allowed: boolean) => Promise<void>;
  onSetCreateWorkspaces: (userId: string, allowed: boolean) => Promise<void>;
}> = ({ user, onSetDaemonAdmin, onSetCreateWorkspaces }) => {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const disabled = busy || user.deactivatedAt !== null;

  async function toggle(apply: Promise<void>): Promise<void> {
    setBusy(true);
    try {
      await apply;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
      <Tooltip title={t('workbench.serverAdmin.roles.daemonAdminTooltip')}>
        <Checkbox
          checked={user.isDaemonAdmin}
          disabled={disabled}
          onChange={(e) => void toggle(onSetDaemonAdmin(user.userId, e.target.checked))}
          data-testid={`server-admin-role-admin-${user.userId}`}
        >
          <span style={{ fontSize: 11 }}>{t('workbench.serverAdmin.roles.daemonAdmin')}</span>
        </Checkbox>
      </Tooltip>
      <Tooltip title={t('workbench.serverAdmin.roles.createWorkspacesTooltip')}>
        <Checkbox
          checked={user.mayCreateWorkspaces}
          disabled={disabled}
          onChange={(e) => void toggle(onSetCreateWorkspaces(user.userId, e.target.checked))}
          data-testid={`server-admin-role-create-${user.userId}`}
        >
          <span style={{ fontSize: 11 }}>{t('workbench.serverAdmin.roles.createWorkspaces')}</span>
        </Checkbox>
      </Tooltip>
    </div>
  );
};

export default RolesEditor;
