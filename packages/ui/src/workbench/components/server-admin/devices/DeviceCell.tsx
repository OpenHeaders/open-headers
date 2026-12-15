/**
 * Who or what a line is: its mark, its name, and one quiet line under it
 * that leads with the brand mark of what it runs on. The line is whole
 * parts — one that does not fit is left out, never cut mid-word. A line
 * whose client said nothing is its name alone.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DeviceMark from './DeviceMark';
import type { DeviceEntry } from './device-entry';
import { deviceLine } from './device-line';
import { brandMark } from './device-marks';

const ONE_LINE: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

const DeviceCell: React.FC<{ entry: DeviceEntry }> = ({ entry }) => {
  const { token } = theme.useToken();
  const t = useT();
  const line = deviceLine(entry, t);
  const Brand = brandMark(entry.client);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        minWidth: 0,
        opacity: entry.state === 'revoked' ? 0.55 : 1,
      }}
    >
      <DeviceMark entry={entry} />
      {/* A name with no line under it keeps the room of one, so every row is as tall. */}
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0, flex: 1, minHeight: 42 }}>
        <div
          style={{ ...ONE_LINE, fontWeight: 500, color: line.name === null ? token.colorTextTertiary : token.colorText }}
        >
          {line.name ?? t('workbench.serverAdmin.devices.noLabel')}
        </div>
        {line.parts.length > 0 && (
          // One line of whole parts: a part that does not fit wraps under the line and is not seen.
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              height: 20,
              lineHeight: '20px',
              overflow: 'hidden',
              fontSize: 12,
              color: token.colorTextSecondary,
              minWidth: 0,
            }}
          >
            {line.parts.map((part, at) => (
              <span key={part} style={{ ...ONE_LINE, display: 'inline-flex', alignItems: 'center', maxWidth: '100%' }}>
                {at === 0 && Brand !== null && (
                  <span style={{ display: 'inline-flex', flex: 'none', color: token.colorText, marginInlineEnd: 5 }}>
                    <Brand style={{ fontSize: 12 }} />
                  </span>
                )}
                {at > 0 && <span style={{ margin: '0 5px' }}>·</span>}
                {part}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DeviceCell;
