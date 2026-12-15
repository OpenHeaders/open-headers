import { Button, Select, Tag, Tooltip, Typography, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';
import { type DirectoryRole, isDirectoryRole, ROLE_LABELS, ROLE_VALUES } from './directory-roles';

/** Per-user grant editor — existing grants as revocable tags + an add row. */
const GrantsEditor: React.FC<{
  user: DirectoryUser;
  workspaceName: (id: string) => string;
  workspaceOptions: ReadonlyArray<{ value: string; label: string }>;
  onGrant: (userId: string, workspaceId: string, role: DirectoryRole) => Promise<void>;
  onRevokeGrant: (userId: string, workspaceId: string) => Promise<void>;
}> = ({ user, workspaceName, workspaceOptions, onGrant, onRevokeGrant }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [role, setRole] = useState<DirectoryRole>('viewer');
  const [busy, setBusy] = useState(false);

  const granted = new Set(user.grants.map((g) => g.workspaceId));
  const addable = workspaceOptions.filter((o) => !granted.has(o.value));

  async function handleAdd(): Promise<void> {
    if (!workspaceId) return;
    setBusy(true);
    try {
      await onGrant(user.userId, workspaceId, role);
      setWorkspaceId(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {user.grants.length === 0 && (
          <Typography.Text type="secondary" style={{ fontSize: 11 }}>
            {t('workbench.serverAdmin.grants.none')}
          </Typography.Text>
        )}
        {user.grants.map((g) => (
          <Tooltip
            key={g.workspaceId}
            title={g.origin === 'idp' ? t('workbench.serverAdmin.grants.idpTooltip') : undefined}
          >
            <Tag
              closable={user.deactivatedAt === null}
              onClose={(e) => {
                e.preventDefault();
                void onRevokeGrant(user.userId, g.workspaceId);
              }}
              color={g.origin === 'idp' ? 'blue' : undefined}
              style={{ marginInlineEnd: 0 }}
            >
              {/* Unknown roles from a newer server render verbatim —
                  the forward-tolerant decode law, never a refusal. */}
              {workspaceName(g.workspaceId)} · {isDirectoryRole(g.role) ? t(ROLE_LABELS[g.role]) : g.role}
              {g.origin === 'idp' ? ' · IdP' : ''}
            </Tag>
          </Tooltip>
        ))}
      </div>
      {user.deactivatedAt === null && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Select
            size="small"
            placeholder={t('workbench.serverAdmin.grants.workspacePlaceholder')}
            style={{ minWidth: 180 }}
            value={workspaceId}
            options={[...addable]}
            onChange={(v) => setWorkspaceId(v)}
            showSearch
            optionFilterProp="label"
            disabled={addable.length === 0}
          />
          <Select
            size="small"
            style={{ width: 90 }}
            value={role}
            options={ROLE_VALUES.map((r) => ({ value: r, label: t(ROLE_LABELS[r]) }))}
            onChange={(v) => setRole(v)}
          />
          <Button size="small" onClick={() => void handleAdd()} disabled={!workspaceId} loading={busy}>
            {t('workbench.serverAdmin.grants.grantCta')}
          </Button>
          {addable.length === 0 && user.grants.length > 0 && (
            <span style={{ fontSize: 11, color: token.colorTextTertiary }}>
              {t('workbench.serverAdmin.grants.everyWorkspace')}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default GrantsEditor;
