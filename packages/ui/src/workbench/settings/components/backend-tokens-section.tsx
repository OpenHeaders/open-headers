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
 * and the writes (`use-token-ledger`), the line that makes a token, the
 * two lists, and the dialog that shows a made secret once. What a write
 * says when it lands or is refused is said here.
 *
 * `BackendTokensLedger` is the headerless body — the caller places its
 * own heading above and hands in the one for the sessions block, so the
 * same ledger reads as a card section in the admin console and as a
 * settings row on the Backend › Server page.
 */

import { App as AntApp, Typography, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DeviceTokenList from './backend-tokens/DeviceTokenList';
import MintTokenForm from './backend-tokens/MintTokenForm';
import SessionTokenList from './backend-tokens/SessionTokenList';
import TokenSecretModal, { type MadeSecret } from './backend-tokens/TokenSecretModal';
import { type TokenRow, useTokenLedger } from './backend-tokens/use-token-ledger';
import PairDeviceModal from './pair-device-modal';

export const BackendTokensLedger: React.FC<{ sessionsHeading: React.ReactNode }> = ({ sessionsHeading }) => {
  const { token: themeToken } = theme.useToken();
  const { message } = AntApp.useApp();
  const t = useT();
  const ledger = useTokenLedger();
  const [rotatingId, setRotatingId] = useState<string | null>(null);
  const [made, setMade] = useState<MadeSecret | null>(null);
  const [pairOpen, setPairOpen] = useState(false);

  async function handleMint(input: { label?: string; userId?: string }): Promise<boolean> {
    const result = await ledger.mint(input);
    if (!result.ok) {
      message.error(t('workbench.settings.backendTokens.mintFailed', { message: result.error }));
      return false;
    }
    setMade({ secret: result.secret, tokenId: result.tokenId, rotated: false });
    return true;
  }

  async function handleRevoke(tokenId: string, successNote: string): Promise<void> {
    const result = await ledger.revoke(tokenId);
    if (result.ok) message.success(successNote);
    else message.error(t('workbench.settings.backendTokens.revokeFailed', { message: result.error }));
  }

  async function handleRotate(row: TokenRow): Promise<void> {
    setRotatingId(row.id);
    try {
      const result = await ledger.rotate(row);
      if (result.ok) setMade({ secret: result.secret, tokenId: result.tokenId, rotated: true });
      else message.error(t('workbench.settings.backendTokens.rotateFailed', { message: result.error }));
    } finally {
      setRotatingId(null);
    }
  }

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
          onMint={handleMint}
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
            rotatingId={rotatingId}
            onRotate={(row) => void handleRotate(row)}
            onRevoke={(tokenId) => void handleRevoke(tokenId, t('workbench.settings.backendTokens.revokedDevice'))}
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
              onRevoke={(tokenId) => void handleRevoke(tokenId, t('workbench.settings.backendTokens.revokedSession'))}
            />
          </div>
        </>
      )}

      <TokenSecretModal made={made} onClose={() => setMade(null)} />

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

const SectionHeader: React.FC<{ title: string; blurb: string; top?: number }> = ({ title, blurb, top = 0 }) => {
  const { token } = theme.useToken();
  return (
    <header style={{ margin: `${top}px 0 6px`, padding: '0 2px' }}>
      <h3
        style={{
          margin: 0,
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: 0.3,
          textTransform: 'uppercase',
          color: token.colorTextSecondary,
        }}
      >
        {title}
      </h3>
      <div style={{ fontSize: 11, color: token.colorTextTertiary, marginTop: 1 }}>{blurb}</div>
    </header>
  );
};

/** The ledger as a titled card section — the admin console's Devices tab and the MCP pane. */
const BackendTokensSection: React.FC = () => {
  const t = useT();
  return (
    <section style={{ marginBottom: 12 }}>
      <SectionHeader
        title={t('workbench.settings.backendTokens.sectionTitle')}
        blurb={t('workbench.settings.backendTokens.sectionBlurb')}
      />
      <BackendTokensLedger
        sessionsHeading={
          <SectionHeader
            title={t('workbench.settings.backendTokens.ssoTitle')}
            blurb={t('workbench.settings.backendTokens.ssoBlurb')}
            top={12}
          />
        }
      />
    </section>
  );
};

export default BackendTokensSection;
