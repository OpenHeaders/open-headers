/**
 * How a dialog's work ended, said in its body: the mark of what was
 * being connected with what happened at its corner, one line of what
 * happened and one of what follows — and, under them, whatever the end
 * has to show.
 */

import { CheckCircleFilled, ClockCircleFilled } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import type { DeviceKind } from './device-kind';
import KindMark from './KindMark';

const DialogOutcome: React.FC<{
  tone: 'success' | 'warning';
  kind: DeviceKind;
  title: string;
  says: string;
  testId: string;
  children?: React.ReactNode;
}> = ({ tone, kind, title, says, testId, children }) => {
  const { token } = theme.useToken();
  const corner =
    tone === 'success' ? (
      <CheckCircleFilled style={{ color: token.colorSuccess }} />
    ) : (
      <ClockCircleFilled style={{ color: token.colorWarning }} />
    );
  return (
    <div data-testid={testId}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 6 }}>
        <KindMark kind={kind} size={56} corner={corner} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: token.colorText }}>{title}</div>
          <div style={{ fontSize: 13, color: token.colorTextSecondary }}>{says}</div>
        </div>
      </div>
      {children}
    </div>
  );
};

export default DialogOutcome;
