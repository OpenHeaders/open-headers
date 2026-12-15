/**
 * The page's four counts. A press on one narrows the lists to it, and a
 * press again shows everything.
 */

import { LaptopOutlined, LinkOutlined, LoginOutlined, StopOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { DEVICES_COUNTS, type DevicesCount, type DevicesShown } from './devices-view';

const COUNT_WORDS: Record<DevicesCount, MessageKey> = {
  connected: 'workbench.serverAdmin.devices.countConnected',
  devices: 'workbench.serverAdmin.devices.groupDevices',
  sessions: 'workbench.serverAdmin.devices.groupSessions',
  ended: 'workbench.serverAdmin.devices.countEnded',
};

const COUNT_ICONS: Record<DevicesCount, React.ReactNode> = {
  connected: <LinkOutlined />,
  devices: <LaptopOutlined />,
  sessions: <LoginOutlined />,
  ended: <StopOutlined />,
};

const DevicesCounts: React.FC<{
  counts: Record<DevicesCount, number>;
  shown: DevicesShown;
  onShown: (shown: DevicesShown) => void;
}> = ({ counts, shown, onShown }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12, marginBottom: 16 }}>
      {DEVICES_COUNTS.map((count) => {
        const pressed = shown === count;
        return (
          <button
            key={count}
            type="button"
            onClick={() => onShown(pressed ? 'everything' : count)}
            aria-pressed={pressed}
            style={{
              textAlign: 'start',
              cursor: 'pointer',
              font: 'inherit',
              padding: '10px 14px 12px',
              borderRadius: 10,
              background: pressed ? token.colorPrimaryBg : token.colorBgContainer,
              border: `1px solid ${pressed ? token.colorPrimary : token.colorBorderSecondary}`,
            }}
            data-testid={`server-admin-devices-count-${count}`}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: token.colorTextSecondary }}>
              <span
                style={{
                  display: 'inline-flex',
                  color: count === 'connected' ? token.colorSuccess : token.colorTextTertiary,
                }}
              >
                {COUNT_ICONS[count]}
              </span>
              {t(COUNT_WORDS[count])}
            </div>
            <div style={{ fontSize: 22, lineHeight: '30px', fontWeight: 600, color: token.colorText }}>
              {counts[count]}
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default DevicesCounts;
