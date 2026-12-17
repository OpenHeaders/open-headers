/**
 * What a line offers: Rotate on a device — a new token is made, then
 * this one is revoked — and Revoke on every line, each behind a confirm
 * of its own. A revoked line offers nothing.
 *
 * The two are quiet until their row is under the pointer, holds the
 * keyboard's focus or is open (`.oh-device-row` in editor.less); they
 * stay while one of their confirms is asking or a rotation is being
 * made. A press on them is not a press on the row.
 */

import { StopOutlined, SyncOutlined } from '@ant-design/icons';
import { Button, Popconfirm, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { CONFIRM_LOOK } from '../users/UserCard';
import type { DeviceEntry } from './device-entry';

type Asking = 'rotate' | 'revoke' | null;

const DeviceActions: React.FC<{
  entry: DeviceEntry;
  rotating: boolean;
  onRotate: (entry: DeviceEntry) => void;
  onRevoke: (entry: DeviceEntry) => void;
}> = ({ entry, rotating, onRotate, onRevoke }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [asking, setAsking] = useState<Asking>(null);
  if (entry.state === 'revoked') return null;
  const session = entry.group === 'session';
  const asks = (which: Exclude<Asking, null>) => (open: boolean) => setAsking(open ? which : null);
  return (
    <span
      className="oh-device-row-actions"
      data-held={asking !== null || rotating}
      // On the page's own ground, the row's height: in a narrow pane they stand over the end of the cell before them.
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        alignSelf: 'stretch',
        position: 'relative',
        zIndex: 1,
        gap: 2,
        whiteSpace: 'nowrap',
        backgroundColor: token.colorBgContainer,
      }}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      {!session && (
        <Popconfirm
          title={t('workbench.settings.backendTokens.rotateConfirmTitle')}
          description={t('workbench.settings.backendTokens.rotateConfirmBody')}
          okText={t('workbench.settings.backendTokens.rotate')}
          cancelText={t('shared.action.cancel')}
          onConfirm={() => onRotate(entry)}
          onOpenChange={asks('rotate')}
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
        onOpenChange={asks('revoke')}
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
