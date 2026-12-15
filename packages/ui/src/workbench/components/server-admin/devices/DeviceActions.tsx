/**
 * What a line offers: Rotate on a device — a new token is made, then
 * this one is revoked — and Revoke on every line, each behind a confirm
 * of its own. A revoked line offers nothing.
 */

import { StopOutlined, SyncOutlined } from '@ant-design/icons';
import { Button, Popconfirm } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { CONFIRM_LOOK } from '../users/UserCard';
import type { DeviceEntry } from './device-entry';

const DeviceActions: React.FC<{
  entry: DeviceEntry;
  rotating: boolean;
  onRotate: (entry: DeviceEntry) => void;
  onRevoke: (entry: DeviceEntry) => void;
}> = ({ entry, rotating, onRotate, onRevoke }) => {
  const t = useT();
  if (entry.state === 'revoked') return null;
  const session = entry.group === 'session';
  return (
    <span style={{ display: 'inline-flex', gap: 2, whiteSpace: 'nowrap' }}>
      {!session && (
        <Popconfirm
          title={t('workbench.settings.backendTokens.rotateConfirmTitle')}
          description={t('workbench.settings.backendTokens.rotateConfirmBody')}
          okText={t('workbench.settings.backendTokens.rotate')}
          cancelText={t('shared.action.cancel')}
          onConfirm={() => onRotate(entry)}
          styles={CONFIRM_LOOK}
        >
          <Button
            type="text"
            size="small"
            icon={<SyncOutlined />}
            loading={rotating}
            data-testid={`server-admin-device-rotate-${entry.id}`}
          >
            {t('workbench.settings.backendTokens.rotate')}
          </Button>
        </Popconfirm>
      )}
      <Popconfirm
        title={t(
          session
            ? 'workbench.settings.backendTokens.revokeSessionConfirmTitle'
            : 'workbench.settings.backendTokens.revokeConfirmTitle',
        )}
        description={t(
          session
            ? 'workbench.serverAdmin.devices.revokeSessionBody'
            : 'workbench.settings.backendTokens.revokeConfirmBody',
        )}
        okText={t('workbench.settings.backendTokens.revoke')}
        cancelText={t('shared.action.cancel')}
        okButtonProps={{ danger: true }}
        onConfirm={() => onRevoke(entry)}
        styles={CONFIRM_LOOK}
      >
        <Button
          type="text"
          size="small"
          danger
          icon={<StopOutlined />}
          data-testid={`server-admin-device-revoke-${entry.id}`}
        >
          {t('workbench.settings.backendTokens.revoke')}
        </Button>
      </Popconfirm>
    </span>
  );
};

export default DeviceActions;
