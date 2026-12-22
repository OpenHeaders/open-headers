/**
 * role-look — the two marks every view of the Roles and permissions
 * pane draws the same: the faint wash on what is the reader's own, and
 * the faint dash where a role does nothing.
 */

import { theme } from 'antd';
import type React from 'react';

/** The wash a column or a card of the reader's own carries. */
export function useRoleWash(): string {
  const { token } = theme.useToken();
  return `color-mix(in srgb, ${token.colorPrimary} 7%, transparent)`;
}

export const RoleDash: React.FC = () => {
  const { token } = theme.useToken();
  return <span style={{ color: token.colorTextQuaternary }}>–</span>;
};
