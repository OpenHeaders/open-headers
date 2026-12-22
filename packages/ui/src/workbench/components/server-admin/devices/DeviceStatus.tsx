/**
 * A line's state as a dot and a word. One that ended says the day it
 * did under the word.
 */

import { Badge, theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatDay } from '../section-chrome';
import type { DeviceEntry } from './device-entry';
import { STATE_TONE, STATE_WORDS } from './device-state-words';

const DeviceStatus: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { token } = theme.useToken();
  const { t, locale } = useLocale();
  const word = t(STATE_WORDS[entry.state]);
  const tone = STATE_TONE[entry.state];
  const said = (
    <Badge
      status={tone}
      text={tone === 'default' ? <span style={{ color: token.colorTextSecondary }}>{word}</span> : word}
    />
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
