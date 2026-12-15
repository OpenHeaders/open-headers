/**
 * A pairing while its code waits: what is being paired, the three
 * things to do on the other device side by side — the code in the last,
 * with a button that copies it — and one line that says the dialog is
 * watching and how long the code has. The server's other addresses and
 * the link for a device with no box for a code stay behind Advanced.
 */

import { QRCode, Tag, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import Advanced from './Advanced';
import CopyLine from './CopyLine';
import PairingWait from './PairingWait';
import { otherAddresses, pairingLinkShown, serverAddressShown } from './server-address';
import { addressCard, offerSays, openSyncCard } from './step-card-parts';
import StepCards from './StepCards';
import type { ActivePairing } from './use-pairing';
import ValueBox, { MONOSPACE } from './ValueBox';

/** A code in two halves, as it is read aloud. */
function spoken(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
}

const SmallTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = theme.useToken();
  return <div style={{ fontSize: 12, color: token.colorTextSecondary, marginBottom: 6 }}>{children}</div>;
};

const PairingSteps: React.FC<{ pairing: ActivePairing; now: number }> = ({ pairing, now }) => {
  const t = useT();
  const { token } = theme.useToken();
  const host = getCurrentHost();
  const listening = { port: pairing.port, addresses: pairing.addresses };
  const address = serverAddressShown(host, listening);
  const others = otherAddresses(address, listening);
  const link = pairingLinkShown(host, pairing.code, pairing.links);

  return (
    <div data-testid="server-admin-pair-steps">
      <StepCards
        steps={[
          openSyncCard(t),
          addressCard(t, address),
          {
            key: 'code',
            title: t('workbench.serverAdmin.devices.cards.code.title'),
            says: offerSays(t, 'code'),
            holds: (
              <ValueBox copies={pairing.code} copyTestId="server-admin-pair-code-copy">
                <span
                  style={{
                    fontFamily: MONOSPACE,
                    fontSize: 22,
                    lineHeight: 1,
                    fontWeight: 600,
                    letterSpacing: 2,
                    color: token.colorText,
                  }}
                  data-testid="server-admin-pair-code"
                >
                  {spoken(pairing.code)}
                </span>
              </ValueBox>
            ),
          },
        ]}
      />
      <PairingWait pairing={pairing} now={now} />
      <Advanced testId="server-admin-pair-advanced">
        {others.length > 0 && (
          <div>
            <SmallTitle>{t('workbench.serverAdmin.devices.pair.otherAddresses')}</SmallTitle>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {others.map((entry) => (
                <div key={entry.address} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <CopyLine value={entry.address} />
                  </div>
                  <Tag style={{ marginInlineEnd: 0, minWidth: 64, textAlign: 'center' }}>
                    {entry.iface ?? t('workbench.serverAdmin.devices.pair.thisComputer')}
                  </Tag>
                </div>
              ))}
            </div>
          </div>
        )}
        {link !== null && (
          <div>
            <SmallTitle>{t('workbench.serverAdmin.devices.pair.linkSays')}</SmallTitle>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <CopyLine value={link} testId="server-admin-pair-link" />
              </div>
              <QRCode value={link} size={88} bordered={false} />
            </div>
          </div>
        )}
      </Advanced>
    </div>
  );
};

export default PairingSteps;
