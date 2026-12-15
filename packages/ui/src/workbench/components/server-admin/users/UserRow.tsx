/**
 * One row of the directory: who it is, when they were added and last
 * seen, their two organization roles, their workspace grants, and the
 * actions an administrator has on them. A deactivated record shows what
 * it held and offers nothing; a service account has no password and no
 * organization roles — it is data plane only.
 */

import { Button, List, Popconfirm, Tag, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatTimestamp } from '../section-chrome';
import type { DirectoryUser } from '../use-server-directory';
import GrantsEditor from './GrantsEditor';
import PersonalSeatTag from './PersonalSeatTag';
import RolesEditor from './RolesEditor';
import type { UserActions } from './use-user-actions';

const UserRow: React.FC<{
  user: DirectoryUser;
  actions: UserActions;
  workspaceName: (id: string) => string;
  workspaceOptions: ReadonlyArray<{ value: string; label: string }>;
  onEditPassword: (user: DirectoryUser) => void;
  onSetEmail: (user: DirectoryUser) => void;
  onEditGitEmail: (user: DirectoryUser) => void;
}> = ({ user: u, actions, workspaceName, workspaceOptions, onEditPassword, onSetEmail, onEditGitEmail }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const deactivated = u.deactivatedAt !== null;
  // Machine identity: no password, no server roles — data
  // plane only. Unknown kinds render as human rows (the
  // forward-tolerant law); the server refuses regardless.
  const isService = u.kind === 'service';
  return (
    <List.Item
      data-testid={`server-admin-user-${u.userId}`}
      actions={
        deactivated
          ? [
              <Tag key="deactivated" color="default">
                {t('workbench.serverAdmin.users.deactivatedOn', {
                  date: formatTimestamp(locale, u.deactivatedAt),
                })}
              </Tag>,
            ]
          : [
              ...(u.admission
                ? [
                    <Popconfirm
                      key="absorb"
                      title={t('workbench.serverAdmin.seat.absorbTitle')}
                      description={t('workbench.serverAdmin.seat.absorbDescription')}
                      okText={t('workbench.serverAdmin.seat.absorbOk')}
                      cancelText={t('workbench.serverAdmin.cancel')}
                      onConfirm={() => void actions.absorbSeat(u.userId)}
                    >
                      <Button type="link" size="small">
                        {t('workbench.serverAdmin.seat.absorbCta')}
                      </Button>
                    </Popconfirm>,
                  ]
                : []),
              // A User admitted without an email can sign
              // in by no route: the repair comes first, and
              // the password action says why it waits.
              ...(isService || u.email !== null
                ? []
                : [
                    <Button
                      key="email"
                      type="link"
                      size="small"
                      onClick={() => onSetEmail(u)}
                      data-testid={`server-admin-email-${u.userId}`}
                    >
                      {t('workbench.serverAdmin.email.setCta')}
                    </Button>,
                  ]),
              ...(isService
                ? []
                : [
                    <Tooltip
                      key="password"
                      title={u.email === null ? t('workbench.serverAdmin.password.needsEmail') : undefined}
                    >
                      <Button
                        type="link"
                        size="small"
                        disabled={u.email === null}
                        onClick={() => onEditPassword(u)}
                        data-testid={`server-admin-password-${u.userId}`}
                      >
                        {u.hasPassword
                          ? t('workbench.serverAdmin.password.resetCta')
                          : t('workbench.serverAdmin.password.setCta')}
                      </Button>
                    </Tooltip>,
                  ]),
              <Button
                key="gitEmail"
                type="link"
                size="small"
                onClick={() => onEditGitEmail(u)}
                data-testid={`server-admin-git-email-${u.userId}`}
              >
                {u.gitEmail !== null
                  ? t('workbench.serverAdmin.gitEmail.changeCta')
                  : t('workbench.serverAdmin.gitEmail.setCta')}
              </Button>,
              <Popconfirm
                key="deactivate"
                title={t('workbench.serverAdmin.deactivate.title')}
                description={t('workbench.serverAdmin.deactivate.description')}
                okText={t('workbench.serverAdmin.deactivate.cta')}
                cancelText={t('workbench.serverAdmin.cancel')}
                okButtonProps={{ danger: true }}
                onConfirm={() => void actions.deactivate(u.userId)}
              >
                <Button type="link" size="small" danger>
                  {t('workbench.serverAdmin.deactivate.cta')}
                </Button>
              </Popconfirm>,
            ]
      }
    >
      <List.Item.Meta
        title={
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13 }}>{u.displayName}</span>
            {isService && (
              <Tooltip title={t('workbench.serverAdmin.users.serviceExplainer')}>
                <Tag color="geekblue" style={{ marginInlineEnd: 0 }}>
                  {t('workbench.serverAdmin.users.serviceTag')}
                </Tag>
              </Tooltip>
            )}
            {u.email && (
              <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                {u.email}
              </Typography.Text>
            )}
            {u.admission && <PersonalSeatTag admission={u.admission} />}
          </span>
        }
        description={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 11, color: token.colorTextTertiary }}>
              {t('workbench.serverAdmin.users.addedOn', { date: formatTimestamp(locale, u.createdAt) })}
              {u.lastSeenAt !== undefined &&
                ` · ${
                  u.lastSeenAt === null
                    ? t(
                        isService
                          ? 'workbench.serverAdmin.users.neverSeenService'
                          : 'workbench.serverAdmin.users.neverSeen',
                      )
                    : t('workbench.serverAdmin.users.lastSeenOn', {
                        date: formatTimestamp(locale, u.lastSeenAt),
                      })
                }`}
            </span>
            {!isService && (
              <RolesEditor
                user={u}
                onSetDaemonAdmin={actions.setDaemonAdmin}
                onSetCreateWorkspaces={actions.setCreateWorkspaces}
              />
            )}
            <GrantsEditor
              user={u}
              workspaceName={workspaceName}
              workspaceOptions={workspaceOptions}
              onGrant={actions.grant}
              onRevokeGrant={actions.revokeGrant}
            />
          </div>
        }
      />
    </List.Item>
  );
};

export default UserRow;
