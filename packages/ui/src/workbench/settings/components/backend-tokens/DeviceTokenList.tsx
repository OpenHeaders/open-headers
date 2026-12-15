/**
 * The ledger's devices in its list look: one line a token, newest
 * first, with whether its peer is connected right now, the user it is
 * bound to, and a per-device rotate and revoke. A revoked token keeps
 * its line and says when.
 */

import { Button, List, Popconfirm, Tag, Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { formatTimestamp, shortenId } from './token-row-format';
import type { BindableUser, TokenRow } from './use-token-ledger';

const DeviceTokenList: React.FC<{
  rows: readonly TokenRow[];
  connectedIds: ReadonlySet<string>;
  bindableUsers: readonly BindableUser[];
  /** The token a rotation is being made for, if one is. */
  rotatingId: string | null;
  onRotate: (row: TokenRow) => void;
  onRevoke: (tokenId: string) => void;
}> = ({ rows, connectedIds, bindableUsers, rotatingId, onRotate, onRevoke }) => {
  const { token: themeToken } = theme.useToken();
  const t = useT();
  return (
    <List
      size="small"
      dataSource={[...rows].sort((a, b) => b.createdAt - a.createdAt)}
      renderItem={(row) => {
        const isRevoked = row.revokedAt !== null;
        const isConnected = !isRevoked && connectedIds.has(row.id);
        const boundUser = row.userId
          ? (bindableUsers.find((u) => u.userId === row.userId)?.displayName ?? shortenId(row.userId))
          : null;
        return (
          <List.Item
            data-testid={`backend-token-row-${row.id}`}
            actions={
              isRevoked
                ? [
                    <Tag key="revoked" color="default">
                      {t('workbench.settings.backendTokens.revokedTag', { when: formatTimestamp(row.revokedAt) })}
                    </Tag>,
                  ]
                : [
                    <Popconfirm
                      key="rotate"
                      title={t('workbench.settings.backendTokens.rotateConfirmTitle')}
                      description={t('workbench.settings.backendTokens.rotateConfirmBody')}
                      okText={t('workbench.settings.backendTokens.rotate')}
                      cancelText={t('shared.action.cancel')}
                      onConfirm={() => onRotate(row)}
                    >
                      <Button type="link" size="small" loading={rotatingId === row.id}>
                        {t('workbench.settings.backendTokens.rotate')}
                      </Button>
                    </Popconfirm>,
                    <Popconfirm
                      key="revoke"
                      title={t('workbench.settings.backendTokens.revokeConfirmTitle')}
                      description={t('workbench.settings.backendTokens.revokeConfirmBody')}
                      okText={t('workbench.settings.backendTokens.revoke')}
                      cancelText={t('shared.action.cancel')}
                      okButtonProps={{ danger: true }}
                      onConfirm={() => onRevoke(row.id)}
                    >
                      <Button type="link" size="small" danger data-testid={`backend-token-revoke-${row.id}`}>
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
                    {row.label || (
                      <Typography.Text type="secondary">{t('workbench.settings.backendTokens.unlabeled')}</Typography.Text>
                    )}
                  </span>
                  {isConnected && (
                    <Tag color="green" style={{ marginInlineEnd: 0 }}>
                      {t('workbench.settings.backendTokens.connectedTag')}
                    </Tag>
                  )}
                </span>
              }
              description={
                <span style={{ fontSize: 11, color: themeToken.colorTextTertiary }}>
                  {t('workbench.settings.backendTokens.meta.device', {
                    id: shortenId(row.id),
                    created: formatTimestamp(row.createdAt),
                    lastUsed: formatTimestamp(row.lastUsedAt),
                  })}
                  {boundUser && <> · {t('workbench.settings.backendTokens.meta.boundUser', { user: boundUser })}</>}
                </span>
              }
            />
          </List.Item>
        );
      }}
    />
  );
};

export default DeviceTokenList;
