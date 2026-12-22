/**
 * What a line was about, on one line: its name, why it was denied where
 * it was, then the server's own code for it — left out where the page
 * has no other name for the line than that code. Where the column is too
 * narrow for all three the code is cut first, then the reason: the open
 * line holds both whole.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type AuditLine, askedCode } from './audit-line';
import { MONO } from './audit-type';
import { eventName, reasonWords } from './audit-words';

const AuditEvent: React.FC<{ line: AuditLine }> = ({ line }) => {
  const { token } = theme.useToken();
  const t = useT();
  const reason = reasonWords(line.decision.reason, t);
  const name = eventName(line, t);
  const code = askedCode(line);
  return (
    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
      <span style={{ fontWeight: 500, color: token.colorText }}>{name}</span>
      {reason !== null && <span style={{ color: token.colorTextSecondary, marginInlineStart: 8 }}>— {reason}</span>}
      {code !== name && (
        <span style={{ fontFamily: MONO, fontSize: 11.5, color: token.colorTextTertiary, marginInlineStart: 8 }}>
          {code}
        </span>
      )}
    </span>
  );
};

export default AuditEvent;
