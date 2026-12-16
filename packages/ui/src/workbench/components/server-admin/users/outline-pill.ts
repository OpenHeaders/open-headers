/** The Account column's one look for a fact: a quiet outline pill, one tone for every fact. */

import type { GlobalToken } from 'antd/es/theme/interface';
import type React from 'react';

export function outlinePill(token: GlobalToken): React.CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    height: 20,
    padding: '0 9px',
    borderRadius: 999,
    border: `1px solid ${token.colorBorder}`,
    color: token.colorTextSecondary,
    fontSize: 11.5,
    fontWeight: 500,
    whiteSpace: 'nowrap',
  };
}
