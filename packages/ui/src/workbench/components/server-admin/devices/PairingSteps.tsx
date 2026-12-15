/**
 * A pairing while its code waits: the three things to do on the other
 * device, the code under the last of them with the time it has left,
 * and one line that says the dialog is watching. The server's other
 * addresses and the link for a device with no box for a code stay
 * behind Advanced.
 */

import { QRCode, Spin, Tag, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import Advanced from './Advanced';
import CopyLine from './CopyLine';
import ConnectSteps from './ConnectSteps';
import { addressStep, credentialOffer, openSyncStep } from './connect-step-parts';
import { otherAddresses, pairingLinkShown, serverAddressShown } from './server-address';
import type { ActivePairing } from './use-pairing';

function remaining(expiresAt: number, now: number): string {
  const seconds = Math.max(0, Math.floor((expiresAt - now) / 1000));
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')}`;
}

/** A code in two halves, as it is read aloud. */
function spoken(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
}

const SmallTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = theme.useToken();
  return <div style={{ fontSize: 12, color: token.colorTextSecondary, marginBottom: 6 }}>{children}</div>;
};

const PairingSteps: React.FC<{ pairing: ActivePairing; deviceName: string; now: number }> = ({
  pairing,
  deviceName,
  now,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const host = getCurrentHost();
  const listening = { port: pairing.port, addresses: pairing.addresses };
  const address = serverAddressShown(host, listening);
  const others = otherAddresses(address, listening);
  const link = pairingLinkShown(host, pairing.code, pairing.links);

  const code = (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 12,
        padding: '10px 14px',
        borderRadius: 8,
        border: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <span
        style={{
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 30,
          fontWeight: 600,
          letterSpacing: 3,
          color: token.colorText,
        }}
        data-testid="server-admin-pair-code"
      >
        {spoken(pairing.code)}
      </span>
      <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
        {t('workbench.settings.backendTokens.pairModal.expiresIn', { remaining: remaining(pairing.expiresAt, now) })}
      </span>
    </div>
  );

  return (
    <div data-testid="server-admin-pair-steps">
      <div style={{ fontWeight: 600, color: token.colorText, margin: '4px 0 14px' }}>
        {t('workbench.serverAdmin.devices.steps.heading', { name: deviceName })}
      </div>
      <ConnectSteps
        steps={[
          openSyncStep(t),
          addressStep(t, address),
          {
            key: 'code',
            says: (
              <>
                {t('workbench.serverAdmin.devices.steps.code.lead')} {credentialOffer(t)}{' '}
                {t('workbench.serverAdmin.devices.steps.code.tail')}
              </>
            ),
            holds: code,
          },
        ]}
      />
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, color: token.colorTextSecondary }}
        role="status"
      >
        <Spin size="small" />
        <span style={{ fontSize: 12 }}>{t('workbench.serverAdmin.devices.pair.waiting')}</span>
      </div>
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
