/**
 * The ledger's sign-in sessions in its list look: one line a session,
 * newest first, by its user — signed in, expires, last seen, connected —
 * where revoke is the operator's sign-out kill switch (the same
 * persist-before-evict path as a device's).
 */

import { Button, List, Popconfirm, Tag, Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { formatTimestamp, shortenId } from './token-row-format';
import type { BindableUser, TokenRow } from './use-token-ledger';

const SessionTokenList: React.FC<{
  rows: readonly TokenRow[];
  connectedIds: ReadonlySet<string>;
  bindableUsers: readonly BindableUser[];
  onRevoke: (tokenId: string) => void;
}> = ({ rows, connectedIds, bindableUsers, onRevoke }) => {
  const { token: themeToken } = theme.useToken();
  const t = useT();
  return (
    <List
      size="small"
      dataSource={[...rows].sort((a, b) => b.createdAt - a.createdAt)}
      renderItem={(s) => {
        const isRevoked = s.revokedAt !== null;
        const isExpired = !isRevoked && s.expiresAt !== undefined && s.expiresAt <= Date.now();
        const isConnected = !isRevoked && !isExpired && connectedIds.has(s.id);
        const sessionUser = s.userId
          ? (bindableUsers.find((u) => u.userId === s.userId)?.displayName ?? shortenId(s.userId))
          : null;
        return (
          <List.Item
            data-testid={`backend-session-row-${s.id}`}
            actions={
              isRevoked
                ? [
                    <Tag key="revoked" color="default">
                      {t('workbench.settings.backendTokens.revokedTag', { when: formatTimestamp(s.revokedAt) })}
                    </Tag>,
                  ]
                : [
                    <Popconfirm
                      key="revoke"
                      title={t('workbench.settings.backendTokens.revokeSessionConfirmTitle')}
                      description={t('workbench.settings.backendTokens.revokeSessionConfirmBody')}
                      okText={t('workbench.settings.backendTokens.revoke')}
                      cancelText={t('shared.action.cancel')}
                      okButtonProps={{ danger: true }}
                      onConfirm={() => onRevoke(s.id)}
                    >
                      <Button type="link" size="small" danger data-testid={`backend-session-revoke-${s.id}`}>
                        {t('workbench.settings.backendTokens.revoke')}
                      </Button>
                    </Popconfirm>,
                  ]
            }
          >
            <List.Item.Meta
              title={
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 13 }}>
                    {sessionUser ?? s.label ?? (
                      <Typography.Text type="secondary">{t('workbench.settings.backendTokens.unbound')}</Typography.Text>
                    )}
                  </span>
                  {isConnected && (
                    <Tag color="green" style={{ marginInlineEnd: 0 }}>
                      {t('workbench.settings.backendTokens.connectedTag')}
                    </Tag>
                  )}
                  {isExpired && (
                    <Tag color="orange" style={{ marginInlineEnd: 0 }}>
                      {t('workbench.settings.backendTokens.expiredTag')}
                    </Tag>
                  )}
                </span>
              }
              description={
                <span style={{ fontSize: 11, color: themeToken.colorTextTertiary }}>
                  {t('workbench.settings.backendTokens.meta.session', {
                    signedIn: formatTimestamp(s.createdAt),
                    expires: formatTimestamp(s.expiresAt),
                    lastSeen: formatTimestamp(s.lastUsedAt),
                    id: shortenId(s.id),
                  })}
                </span>
              }
            />
          </List.Item>
        );
      }}
    />
  );
};

export default SessionTokenList;
