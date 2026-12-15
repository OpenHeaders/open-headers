/**
 * A line's state as a dot and a word. One that ended says the day it
 * did under the word.
 */

import { Badge, theme } from 'antd';
import type React from 'react';
import type { MessageKey } from '@openheaders/i18n';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatDay } from '../section-chrome';
import type { DeviceEntry, DeviceState } from './device-entry';

const STATE_WORDS: Record<DeviceState, MessageKey> = {
  connected: 'workbench.serverAdmin.devices.stateConnected',
  idle: 'workbench.serverAdmin.devices.stateNotConnected',
  revoked: 'workbench.serverAdmin.devices.stateRevoked',
  expired: 'workbench.serverAdmin.devices.stateExpired',
};

const DeviceStatus: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { token } = theme.useToken();
  const { t, locale } = useLocale();
  const word = t(STATE_WORDS[entry.state]);
  const said =
    entry.state === 'connected' ? (
      <Badge status="success" text={word} />
    ) : entry.state === 'expired' ? (
      <Badge status="warning" text={word} />
    ) : (
      <Badge status="default" text={<span style={{ color: token.colorTextSecondary }}>{word}</span>} />
    );
  const endedAt = entry.state === 'revoked' ? entry.revokedAt : entry.state === 'expired' ? entry.expiresAt : null;
  return (
    <div data-testid={`server-admin-device-state-${entry.id}`} data-state={entry.state}>
      {said}
      {endedAt !== null && (
        <div style={{ fontSize: 12, color: token.colorTextSecondary, paddingInlineStart: 14 }}>
          {formatDay(locale, endedAt)}
        </div>
      )}
    </div>
  );
};

export default DeviceStatus;
