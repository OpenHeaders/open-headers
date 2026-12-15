/**
 * What to do on the other device, as numbered steps: each says one
 * thing to do, and may hold the value that step needs under it.
 */

import { theme } from 'antd';
import type React from 'react';

export interface ConnectStep {
  key: string;
  says: React.ReactNode;
  holds?: React.ReactNode;
}

/** A name as it stands on the other device's screen, set apart in a step's sentence. */
export const OnScreen: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <strong style={{ fontWeight: 600 }}>{children}</strong>
);

const ConnectSteps: React.FC<{ steps: readonly ConnectStep[] }> = ({ steps }) => {
  const { token } = theme.useToken();
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {steps.map((step, index) => (
        <li key={step.key} style={{ display: 'flex', gap: 12 }}>
          <span
            aria-hidden
            style={{
              flex: 'none',
              width: 22,
              height: 22,
              borderRadius: 11,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              fontWeight: 600,
              color: token.colorTextSecondary,
              background: token.colorFillSecondary,
            }}
          >
            {index + 1}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ lineHeight: '22px', color: token.colorText }}>{step.says}</div>
            {step.holds !== undefined && <div style={{ marginTop: 8 }}>{step.holds}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
};

export default ConnectSteps;
