/**
 * The foot of the audit log's list: that older lines are being read
 * while they are, and that the log ends here once a list read in more
 * than one part has reached its end. A log that fits in its first part
 * has no foot.
 */

import { Spin, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { AUDIT_PART_LINES } from './audit-query';

const AuditFoot: React.FC<{ lines: number; more: boolean; reading: boolean }> = ({ lines, more, reading }) => {
  const t = useT();
  const { token } = theme.useToken();
  const says = more && reading && lines > 0 ? 'reading' : !more && lines > AUDIT_PART_LINES ? 'end' : null;
  if (says === null) return null;
  return (
    <div
      style={{
        display: 'flex',
        flex: 'none',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        padding: '8px 0 4px',
        fontSize: 12,
        color: token.colorTextTertiary,
      }}
      data-testid="server-admin-audit-foot"
      data-says={says}
    >
      {says === 'reading' && <Spin size="small" />}
      {t(says === 'reading' ? 'workbench.serverAdmin.audit.readingOlder' : 'workbench.serverAdmin.audit.endOfLog')}
    </div>
  );
};

export default AuditFoot;
