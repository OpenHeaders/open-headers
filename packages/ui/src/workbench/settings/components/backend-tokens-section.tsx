/**
 * Daemon "Known devices" admin surface (U3.4,
 * the unified-oracle model §4.2 step 4 + the data-plane topologies design §11.4).
 *
 * Visible whenever the desktop is the active back-end (it owns the
 * daemon). Pairing is the universal connection floor — every peer,
 * loopback or LAN, presents a paired token (WS-A1) — so device
 * management can't be gated on a non-loopback bind anymore. Each access
 * token is one device; the list highlights tokens whose peer is
 * connected right now and offers a per-device rotate (mint a
 * replacement, revoke the old one).
 *
 * The ledger is kind-grouped: operator credentials (`apiToken`) render
 * as paired devices; SSO login mints (`session`) render in their own
 * section — signed in / expires / last seen / connected — where revoke
 * is the operator's sign-out kill switch.
 *
 * This file composes the ledger's parts (`backend-tokens/`): the data
 * and the writes (`use-token-ledger`), what a write says when it lands
 * or is refused (`use-token-writes`), the line that makes a token, the
 * two lists, and the dialog that shows a made secret once.
 *
 * `BackendTokensLedger` is headerless — the Settings row places its own
 * heading above and hands in the one for the sessions block.
 * Administration draws the same ledger as a page of its own
 * (`server-admin/devices/`).
 */

import { Typography, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DeviceTokenList from './backend-tokens/DeviceTokenList';
import MintTokenForm from './backend-tokens/MintTokenForm';
import SessionTokenList from './backend-tokens/SessionTokenList';
import TokenSecretModal from './backend-tokens/TokenSecretModal';
import { useTokenLedger } from './backend-tokens/use-token-ledger';
import { useTokenWrites } from './backend-tokens/use-token-writes';
import PairDeviceModal from './pair-device-modal';

export const BackendTokensLedger: React.FC<{ sessionsHeading: React.ReactNode }> = ({ sessionsHeading }) => {
  const { token: themeToken } = theme.useToken();
  const t = useT();
  const ledger = useTokenLedger();
  const writes = useTokenWrites(ledger);
  const [pairOpen, setPairOpen] = useState(false);

  // Kind-grouped ledger: operator credentials (generate / pair / rotate)
  // versus SSO login sessions. Rows minted before the marker existed
  // carry no `kind` and read as devices.
  const deviceTokens = ledger.tokens.filter((row) => row.kind !== 'session');
  const sessionTokens = ledger.tokens.filter((row) => row.kind === 'session');
  const card: React.CSSProperties = {
    background: themeToken.colorBgContainer,
    border: `1px solid ${themeToken.colorBorderSecondary}`,
    borderRadius: 10,
    padding: 12,
  };

  return (
    <>
      <div className="settings-card" style={card}>
        <MintTokenForm
          bindableUsers={ledger.bindableUsers}
          spaced={deviceTokens.length > 0}
          onMint={writes.mint}
          onPair={() => setPairOpen(true)}
          onUsersOpen={() => void ledger.loadBindableUsers()}
        />
        {deviceTokens.length === 0 ? (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t('workbench.settings.backendTokens.empty')}
          </Typography.Text>
        ) : (
          <DeviceTokenList
            rows={deviceTokens}
            connectedIds={ledger.connectedIds}
            bindableUsers={ledger.bindableUsers}
            rotatingId={writes.rotatingId}
            onRotate={(row) => void writes.rotate(row)}
            onRevoke={(tokenId) => void writes.revoke(tokenId, 'device')}
          />
        )}
      </div>

      {sessionTokens.length > 0 && (
        <>
          {sessionsHeading}
          <div className="settings-card" style={card}>
            <SessionTokenList
              rows={sessionTokens}
              connectedIds={ledger.connectedIds}
              bindableUsers={ledger.bindableUsers}
              onRevoke={(tokenId) => void writes.revoke(tokenId, 'session')}
            />
          </div>
        </>
      )}

      <TokenSecretModal made={writes.made} onClose={writes.dismissMade} />

      <PairDeviceModal
        open={pairOpen}
        onClose={() => {
          setPairOpen(false);
          void ledger.refresh();
        }}
      />
    </>
  );
};
