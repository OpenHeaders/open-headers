/**
 * A line of an open card: a name, what it does said under it, and its
 * control at the line's end. A name may be led by a mark of what it is
 * about, which keeps to the name's first line; a name whose value is a
 * draft not yet saved carries the unsaved dot.
 */

import { theme } from 'antd';
import type React from 'react';
import ModifiedDot from '../../../shared/settings-rows/ModifiedDot';

const NamedLine: React.FC<{
  name: string;
  says: string;
  mark?: React.ReactNode;
  unsaved?: boolean;
  children: React.ReactNode;
}> = ({ name, says, mark, unsaved, children }) => {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '5px 0' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: token.colorText }}>
          {mark !== undefined && (
            <span
              style={{
                display: 'inline-flex',
                flex: 'none',
                alignSelf: 'flex-start',
                alignItems: 'center',
                height: token.fontSize * token.lineHeight,
              }}
            >
              {mark}
            </span>
          )}
          {name}
          {unsaved === true && <ModifiedDot unsaved />}
        </div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{says}</div>
      </div>
      {children}
    </div>
  );
};

export default NamedLine;
