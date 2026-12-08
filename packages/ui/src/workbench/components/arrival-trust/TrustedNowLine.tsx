import { CheckCircleFilled } from '@ant-design/icons';
import { Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

const { Text } = Typography;

/**
 * What a surface says of a send that went without, once its leaf is
 * trusted: a success check and the line that says to try again — or,
 * under a session still open (`stillOpen`), to start it again.
 */
const TrustedNowLine: React.FC<{ testId: string; stillOpen?: boolean }> = ({ testId, stillOpen = false }) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div data-testid={testId} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <CheckCircleFilled aria-hidden style={{ color: token.colorSuccess, fontSize: 14 }} />
      <Text style={{ fontSize: 12, lineHeight: 1.4 }}>
        {t(
          stillOpen
            ? 'workbench.editors.request.arrivalTrust.trustedNowStart'
            : 'workbench.editors.request.arrivalTrust.trustedNow',
        )}
      </Text>
    </div>
  );
};

export default TrustedNowLine;
