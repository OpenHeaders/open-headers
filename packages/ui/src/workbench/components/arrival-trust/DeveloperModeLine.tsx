import { Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

const { Text } = Typography;

/** What a trust frees while the workspace runs its scripts in Developer mode on this device. */
const DeveloperModeLine: React.FC = () => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <Text
      data-testid="oh-arrival-trust-developer"
      style={{
        fontSize: 11,
        color: token.colorWarning,
        background: token.colorWarningBg,
        borderRadius: token.borderRadiusSM,
        padding: '1px 6px',
        alignSelf: 'flex-start',
      }}
    >
      {t('workbench.editors.request.arrivalTrust.developerLine')}
    </Text>
  );
};

export default DeveloperModeLine;
