/**
 * A code that waits, on one line: that the dialog is watching, how much
 * of the code's time is left as a bar, and the time in numbers. Its
 * spinner turns slowly — it marks a wait of minutes, not a load.
 */

import { Spin, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { ActivePairing } from './use-pairing';

function remaining(expiresAt: number, now: number): string {
  const seconds = Math.max(0, Math.floor((expiresAt - now) / 1000));
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')}`;
}

/** The share of a code's time still left, from 1 down to 0. */
export function timeLeft(pairing: Pick<ActivePairing, 'startedAt' | 'expiresAt'>, now: number): number {
  const whole = pairing.expiresAt - pairing.startedAt;
  if (whole <= 0) return 0;
  return Math.min(1, Math.max(0, (pairing.expiresAt - now) / whole));
}

const PairingWait: React.FC<{ pairing: ActivePairing; now: number }> = ({ pairing, now }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        marginTop: 14,
        padding: '10px 12px',
        borderRadius: 8,
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorFillQuaternary,
        fontSize: 12,
        whiteSpace: 'nowrap',
        color: token.colorTextSecondary,
      }}
    >
      <Spin size="small" className="oh-slow-spin" />
      <span>{t('workbench.serverAdmin.devices.pair.waiting')}</span>
      <span
        aria-hidden
        style={{ flex: 1, height: 4, borderRadius: 2, background: token.colorFillSecondary, overflow: 'hidden' }}
      >
        <span
          style={{
            display: 'block',
            height: '100%',
            width: `${timeLeft(pairing, now) * 100}%`,
            borderRadius: 2,
            background: token.colorPrimary,
          }}
          data-testid="server-admin-pair-time-left"
        />
      </span>
      <span style={{ color: token.colorTextTertiary }}>
        {t('workbench.settings.backendTokens.pairModal.expiresIn', { remaining: remaining(pairing.expiresAt, now) })}
      </span>
    </div>
  );
};

export default PairingWait;
