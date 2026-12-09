/**
 * ArrivalTrustBox — what a held collection or workspace says of itself
 * and the one press that trusts it on this device: a sentence, what it
 * carries, one button. The count is of everything the trust frees, and
 * its line says so: a collection's own scripts with its folders' and its
 * requests', a workspace's over all its collections. The press is
 * `ArrivalTrustPress`.
 */

import { Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ArrivalTrustPress from './ArrivalTrustPress';
import DeveloperModeLine from './DeveloperModeLine';
import type { TrustTarget } from './trust-target';

const { Text } = Typography;

interface ArrivalTrustBoxProps {
  target: TrustTarget;
  /** The workspace runs its scripts in Developer mode on this device. */
  developerMode: boolean;
  scriptCount: number;
}

const ArrivalTrustBox: React.FC<ArrivalTrustBoxProps> = ({ target, developerMode, scriptCount }) => {
  const { token } = theme.useToken();
  const t = useT();
  const ofWorkspace = target.kind === 'workspace';

  return (
    <div data-testid="oh-arrival-trust-box" style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 470 }}>
      <Text strong style={{ fontSize: 13 }}>
        {t('workbench.editors.request.arrivalTrust.title')}
      </Text>
      <Text type="secondary" style={{ fontSize: 12, lineHeight: 1.4 }}>
        {ofWorkspace
          ? t('workbench.editors.request.arrivalTrust.workspaceSentence')
          : t('workbench.editors.request.arrivalTrust.collectionSentence')}
      </Text>
      {developerMode && <DeveloperModeLine />}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          gap: '2px 12px',
          padding: '10px 12px',
          borderRadius: token.borderRadiusLG,
          border: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('workbench.editors.request.arrivalTrust.scriptsLabel')}
        </Text>
        <Text data-testid="oh-arrival-trust-scripts" style={{ fontSize: 12 }}>
          {scriptCount === 0
            ? t('workbench.editors.request.arrivalTrust.scriptsNone')
            : ofWorkspace
              ? t('workbench.editors.request.arrivalTrust.scriptCountWorkspace', { count: scriptCount })
              : t('workbench.editors.request.arrivalTrust.scriptCountCollection', { count: scriptCount })}
        </Text>
      </div>
      <ArrivalTrustPress target={target} note={t('workbench.editors.request.arrivalTrust.note')} />
    </div>
  );
};

export default ArrivalTrustBox;
