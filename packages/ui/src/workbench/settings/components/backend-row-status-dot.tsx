/**
 * The status dot every "Synced with" row leads with — colour by state,
 * the slot's live message (or the row's own state word) as its tooltip.
 */

import { Tooltip, theme } from 'antd';
import type React from 'react';
import type { BackendRowStatus } from './use-backend-row-status';

export const BackendRowStatusDot: React.FC<{
  status: BackendRowStatus;
  /** The state word the row reads beside its place. */
  label: string;
  detail: string | null;
}> = ({ status, label, detail }) => {
  const { token } = theme.useToken();
  const color: Record<BackendRowStatus, string> = {
    connected: token.colorSuccess,
    connecting: token.colorWarning,
    'auth-required': token.colorWarning,
    error: token.colorError,
    off: token.colorTextQuaternary,
  };
  return (
    <Tooltip title={detail ?? label}>
      <span
        role="status"
        aria-label={label}
        style={{
          flex: 'none',
          width: 8,
          height: 8,
          borderRadius: 999,
          background: color[status],
          display: 'inline-block',
        }}
      />
    </Tooltip>
  );
};
