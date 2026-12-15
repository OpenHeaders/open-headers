/**
 * What to do on the other device, as three cards side by side: each a
 * number and a short title, one sentence, and the value that step is
 * about. The cards share their rows, so the three sentences and the
 * three values stand on one line each however a sentence wraps.
 */

import { theme } from 'antd';
import type React from 'react';

export interface StepCard {
  key: string;
  title: string;
  says: React.ReactNode;
  holds: React.ReactNode;
}

/** A name as it stands on the other device's screen, set apart in a step's sentence. */
export const OnScreen: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <strong style={{ fontWeight: 600 }}>{children}</strong>
);

const StepCards: React.FC<{ steps: readonly StepCard[]; testId?: string }> = ({ steps, testId }) => {
  const { token } = theme.useToken();
  return (
    <ol className="oh-step-cards" data-testid={testId}>
      {steps.map((step, index) => (
        <li key={step.key} className="oh-step-card" data-testid={`server-admin-card-${step.key}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
            <span style={{ fontWeight: 600, lineHeight: '22px', color: token.colorText }}>{step.title}</span>
          </div>
          <div style={{ fontSize: 13, lineHeight: '20px', color: token.colorText }}>{step.says}</div>
          <div style={{ minWidth: 0 }}>{step.holds}</div>
        </li>
      ))}
    </ol>
  );
};

export default StepCards;
