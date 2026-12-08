/**
 * ArrivalTrustPress — the one press that trusts a held collection or
 * workspace on this device, with the line beside it where the surface
 * has one and what a failure says. The press asks the host through the grant's channel; the
 * record's own subscription then redraws whoever showed it, so nothing
 * here keeps the answer but a failure. Laid out by the box around it.
 */

import { Button, Typography } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type TrustTarget, trustTarget } from './trust-target';

const { Text } = Typography;

interface ArrivalTrustPressProps {
  target: TrustTarget;
  /** The line beside the button; a surface that says its own line above the press passes none. */
  note?: string;
}

const ArrivalTrustPress: React.FC<ArrivalTrustPressProps> = ({ target, note }) => {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);

  const trust = () => {
    setAsking(true);
    setFailed(false);
    void trustTarget(target).then((kept) => {
      setAsking(false);
      setFailed(!kept);
    });
  };

  return (
    <>
      {failed && (
        <Text role="alert" type="danger" style={{ fontSize: 12 }}>
          {t('workbench.editors.request.arrivalTrust.failed')}
        </Text>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        {note !== undefined && (
          <Text type="secondary" style={{ fontSize: 11, lineHeight: 1.4 }}>
            {note}
          </Text>
        )}
        <Button type="primary" size="small" loading={asking} onClick={trust} data-testid="oh-arrival-trust-grant">
          {target.kind === 'workspace'
            ? t('workbench.editors.request.arrivalTrust.trustWorkspace')
            : t('workbench.editors.request.arrivalTrust.trustCollection')}
        </Button>
      </div>
    </>
  );
};

export default ArrivalTrustPress;
