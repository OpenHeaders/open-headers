/**
 * A token that was just made, with what to do with it: copy it, then
 * the steps on the device it is for — or, for a service account and for
 * a token of nobody's, the one command that gives it to a script. The
 * token is shown this once.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import CopyLine from './CopyLine';
import ConnectSteps, { type ConnectStep } from './ConnectSteps';
import { addressStep, credentialOffer, openSyncStep } from './connect-step-parts';
import { serverAddressShown, serverUrlShown } from './server-address';

export interface MadeToken {
  secret: string;
  name: string;
  /** Whether it goes to a script: a service account's, or nobody's. */
  forScript: boolean;
}

const MadeTokenSteps: React.FC<{ made: MadeToken }> = ({ made }) => {
  const t = useT();
  const { token } = theme.useToken();
  const host = getCurrentHost();
  const address = serverAddressShown(host);
  const url = serverUrlShown(host);

  const copy: ConnectStep = {
    key: 'copy',
    says: t('workbench.serverAdmin.devices.steps.copyToken'),
    holds: <CopyLine value={made.secret} testId="server-admin-made-secret" />,
  };
  const steps: ConnectStep[] = made.forScript
    ? [
        copy,
        {
          key: 'command',
          says: t('workbench.serverAdmin.devices.steps.command'),
          holds: (
            <CopyLine
              value={`oh connect --daemon ${url ?? '<server address>'} --token ${made.secret}`}
              testId="server-admin-made-command"
            />
          ),
        },
      ]
    : [
        copy,
        openSyncStep(t, true),
        addressStep(t, address),
        {
          key: 'paste',
          says: (
            <>
              {t('workbench.serverAdmin.devices.steps.token.lead')} {credentialOffer(t)}{' '}
              {t('workbench.serverAdmin.devices.steps.token.tail')}
            </>
          ),
        },
      ];

  return (
    <div data-testid="server-admin-made-steps">
      <div style={{ fontWeight: 600, color: token.colorText, margin: '4px 0 14px' }}>
        {t('workbench.serverAdmin.devices.steps.headingToken', { name: made.name })}
      </div>
      <ConnectSteps steps={steps} />
      {made.forScript && (
        <div style={{ fontSize: 12, color: token.colorTextTertiary, margin: '12px 0 0 34px' }}>
          {t('workbench.serverAdmin.devices.steps.commandOr')}
        </div>
      )}
    </div>
  );
};

export default MadeTokenSteps;
