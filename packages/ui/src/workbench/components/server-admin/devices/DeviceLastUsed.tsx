/** When a line was last used: how long ago over the day, or that it never was. */

import { theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatAgo } from '../../../../shared/awareness/format-ago';
import { formatDay } from '../section-chrome';
import type { DeviceEntry } from './device-entry';

const DeviceLastUsed: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { token } = theme.useToken();
  const { t, locale } = useLocale();
  if (entry.lastUsedAt === null) {
    return (
      <span style={{ color: token.colorTextSecondary }}>
        {t(
          entry.group === 'session'
            ? 'workbench.serverAdmin.devices.neverSeen'
            : 'workbench.serverAdmin.devices.neverUsed',
        )}
      </span>
    );
  }
  return (
    <div style={{ opacity: entry.state === 'revoked' ? 0.55 : 1 }}>
      <div style={{ color: token.colorText }}>{formatAgo(Date.now() - entry.lastUsedAt, locale)}</div>
      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{formatDay(locale, entry.lastUsedAt)}</div>
    </div>
  );
};

export default DeviceLastUsed;
