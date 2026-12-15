/**
 * A token that was just made, with what to do with it: the token in its
 * own box, then — by what it connects — the three things to do on the
 * device, or the one command that hands it to a script. The token is
 * shown this once.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import CopyLine from './CopyLine';
import { type DeviceKind, takesCommand } from './device-kind';
import { serverAddressShown, serverUrlShown } from './server-address';
import { addressCard, offerSays, openSyncCard } from './step-card-parts';
import StepCards from './StepCards';
import TokenBox from './TokenBox';
import ValueBox, { MONOSPACE } from './ValueBox';

/** A token cut to its two ends: enough to know it by, in the card that says where it is pasted. */
function shortened(secret: string): string {
  return secret.length <= 16 ? secret : `${secret.slice(0, 8)}…${secret.slice(-5)}`;
}

const MadeTokenSteps: React.FC<{ secret: string; kind: DeviceKind }> = ({ secret, kind }) => {
  const t = useT();
  const { token } = theme.useToken();
  const host = getCurrentHost();
  const url = serverUrlShown(host);

  return (
    <div data-testid="server-admin-made-steps">
      <TokenBox secret={secret} />
      {takesCommand(kind) ? (
        <>
          <div style={{ fontWeight: 600, color: token.colorText, marginBottom: 8 }}>
            {t('workbench.serverAdmin.devices.steps.command')}
          </div>
          <CopyLine
            value={`oh connect --daemon ${url ?? '<server address>'} --token ${secret}`}
            testId="server-admin-made-command"
          />
          <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 10 }}>
            {t('workbench.serverAdmin.devices.steps.commandOr')}
          </div>
        </>
      ) : (
        <StepCards
          steps={[
            openSyncCard(t),
            addressCard(t, serverAddressShown(host)),
            {
              key: 'paste',
              title: t('workbench.serverAdmin.devices.cards.paste.title'),
              says: offerSays(t, 'token'),
              holds: (
                <ValueBox>
                  <code style={{ fontFamily: MONOSPACE, fontSize: 12 }}>{shortened(secret)}</code>
                </ValueBox>
              ),
            },
          ]}
        />
      )}
    </div>
  );
};

export default MadeTokenSteps;
