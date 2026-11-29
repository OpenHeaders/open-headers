/**
 * The row in progress, drawn — the one connection being made in "Synced
 * with". A view over the flow in `backend-row-in-progress.ts`: every
 * press calls it, and it runs whether this row is on screen or not. All
 * that is kept here is what the person is typing under the row — the
 * pairing code or the token, and whether that panel is open.
 *
 * Esc in a field of the row ends the row and goes no further: Settings
 * closes on Esc, and must not close on this one.
 */

import { CloseOutlined, LoadingOutlined } from '@ant-design/icons';
import { hasCapability } from '@openheaders/core/capabilities';
import { backendAddressCandidates, wsUrlToHttpOrigin } from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import { Button, Input, Typography, theme } from 'antd';
import type React from 'react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { backendAddressText, urlHost } from '../../../shared/backend';
import type { Host } from '../../../shared/host-vocabulary';
import { openServerPage } from '../../../shared/workspace-org/server-page';
import { deriveBackendMode } from '../schema/backend';
import { BackendIcon, backendModeIcon } from './backend-icons';
import { rowEndingCopy } from './backend-row-endings';
import {
  type CredentialRefusal,
  cancelRowSignIn,
  connectRowWithToken,
  endRow,
  pairRowWithCode,
  type RowInProgress,
  recheckRow,
  reopenRowSignInPage,
  type ServerAddressCheck,
  setRowText,
  submitRow,
} from './backend-row-in-progress';
import { RowStrip, StatusLine } from './backend-row-strip';

const PAIRING_CODE_LENGTH = 6;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const MAIN_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 12px',
  minHeight: 52,
};
const ELLIPSIS: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const LINK_STYLE: React.CSSProperties = { flex: 'none', fontSize: 12 };
const LINKS_STYLE: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '4px 16px', marginTop: 8 };

type AddressRow = Exclude<RowInProgress, { phase: 'waiting' | 'syncing' }>;

export interface BackendDraftRowProps {
  row: RowInProgress;
  host: Host;
  /** The place a listed connection reads as; null when the list no longer holds it. */
  placeOf: (backendId: string) => string | null;
  /** "Show it in the list": the draft ends and that row is brought forward. */
  onShowRow: (backendId: string) => void;
  /** The desktop app's own verb, for an address that turns out to be the desktop app. */
  onConnectDesktopApp: () => void;
}

export const BackendDraftRow: React.FC<BackendDraftRowProps> = (props) => {
  const { token } = theme.useToken();
  const { row, host } = props;
  const rootRef = useRef<HTMLDivElement>(null);

  // Whole in view when it opens and whenever it grows — the person never hunts for it.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let height: number | null = null;
    const observer = new ResizeObserver(() => {
      if (root.offsetHeight === height) return;
      height = root.offsetHeight;
      root.scrollIntoView({ block: 'nearest' });
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return;
    e.stopPropagation();
    endRow();
  };

  return (
    <div
      ref={rootRef}
      data-testid="synced-draft-row"
      onKeyDown={onKeyDown}
      style={{
        background: token.colorBgContainer,
        border: `1px solid color-mix(in srgb, ${token.colorPrimary} 55%, ${token.colorBorderSecondary})`,
        borderRadius: 10,
        overflow: 'hidden',
        scrollMargin: 8,
      }}
    >
      {row.phase === 'waiting' ? (
        <WaitingRow row={row} host={host} />
      ) : row.phase === 'syncing' ? (
        <SyncingRow row={row} host={host} />
      ) : (
        <AddressFields {...props} row={row} />
      )}
    </div>
  );
};

/** The slot a listed row's status dot fills; the spinner is centred on the same spot. */
const Lead: React.FC<{ busy: boolean }> = ({ busy }) => {
  const { token } = theme.useToken();
  return (
    <span aria-hidden style={{ flex: 'none', width: 8, display: 'inline-flex', justifyContent: 'center' }}>
      {busy ? (
        <LoadingOutlined style={{ flex: 'none', fontSize: 14, color: token.colorPrimary }} />
      ) : (
        <span style={{ width: 8, height: 8, borderRadius: 999, background: token.colorTextQuaternary }} />
      )}
    </span>
  );
};

/** The glyph the connection's row will carry once its address answered; the plain server until then. */
const Glyph: React.FC<{ host: Host; url: string | null }> = ({ host, url }) => (
  <span style={{ flex: 'none', display: 'inline-flex' }} aria-hidden>
    <BackendIcon
      kind={url === null ? 'daemon' : backendModeIcon(deriveBackendMode(host, { url, enabled: true }))}
      size={24}
    />
  </span>
);

/** The row once the address is settled: the server's host as its name, what is happening, the address read back. */
const NamedLine: React.FC<{ host: Host; check: ServerAddressCheck; state: string; children?: ReactNode }> = ({
  host,
  check,
  state,
  children,
}) => {
  const { token } = theme.useToken();
  return (
    <div style={MAIN_STYLE}>
      <Lead busy />
      <Glyph host={host} url={check.url} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, overflow: 'hidden' }}>
          <span
            style={{
              flex: 'none',
              maxWidth: '100%',
              fontSize: 12.5,
              fontWeight: 600,
              color: token.colorText,
              ...ELLIPSIS,
            }}
          >
            {urlHost(check.url)}
          </span>
          <span role="status" style={{ minWidth: 0, fontSize: 11, color: token.colorTextSecondary, ...ELLIPSIS }}>
            {state}
          </span>
        </div>
        <div style={{ fontSize: 11, color: token.colorTextTertiary, ...ELLIPSIS }}>
          {backendAddressText('server', check.url)}
        </div>
      </div>
      {children}
    </div>
  );
};

const WaitingRow: React.FC<{ row: Extract<RowInProgress, { phase: 'waiting' }>; host: Host }> = ({ row, host }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { grant } = row;
  return (
    <>
      <NamedLine
        host={host}
        check={row.check}
        state={t(
          grant.kind === 'device'
            ? 'workbench.settings.backendPane.signInRow.waiting.code'
            : 'workbench.settings.backendPane.signInRow.waiting.window',
        )}
      >
        <Typography.Link style={LINK_STYLE} onClick={reopenRowSignInPage}>
          {t('workbench.settings.backendPane.signInRow.waiting.openAgain')}
        </Typography.Link>
        <Button size="small" onClick={cancelRowSignIn}>
          {t('shared.action.cancel')}
        </Button>
      </NamedLine>
      {grant.kind === 'device' && (
        <RowStrip>
          <div
            style={{
              textAlign: 'center',
              padding: '10px 16px',
              margin: '8px 0 2px',
              borderRadius: 10,
              border: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div
              style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4, color: token.colorTextTertiary }}
            >
              {t('workbench.settings.backendPane.signInRow.waiting.codeLabel')}
            </div>
            <div
              data-testid="draft-row-sign-in-code"
              style={{ fontFamily: MONO, fontSize: 28, fontWeight: 600, letterSpacing: 5 }}
            >
              {grant.code}
            </div>
          </div>
          <div style={{ marginTop: 8, fontSize: 12.5, color: token.colorTextSecondary }}>
            {t('workbench.settings.backendPane.signInRow.waiting.linkHint')}{' '}
            <Typography.Text
              data-testid="draft-row-sign-in-link"
              copyable={{ text: grant.link, tooltips: [t('shared.action.copy'), t('shared.toast.copiedToClipboard')] }}
              style={{ fontFamily: MONO, fontSize: 12, wordBreak: 'break-all' }}
            >
              {grant.link}
            </Typography.Text>
          </div>
        </RowStrip>
      )}
    </>
  );
};

const SyncingRow: React.FC<{ row: Extract<RowInProgress, { phase: 'syncing' }>; host: Host }> = ({ row, host }) => {
  const t = useT();
  return (
    <NamedLine
      host={host}
      check={row.check}
      state={
        row.person === null
          ? t('workbench.settings.backendPane.signInRow.syncing')
          : t('workbench.settings.backendPane.signInRow.syncingAs', { person: row.person })
      }
    />
  );
};

type Primary =
  | { readonly label: MessageKey; readonly state: 'off' | 'loading' }
  | { readonly label: MessageKey; readonly state: 'on'; readonly run: () => void };

/** The one primary the row offers, by what the address answered and what is in hand. */
function primaryOf(row: AddressRow, pairing: { ready: boolean; run: () => void } | null): Primary {
  const signIn: MessageKey = 'workbench.settings.backendPane.signInRow.signIn';
  const tryAgain: MessageKey = 'workbench.settings.backendPane.signInRow.tryAgain';
  if (row.phase === 'typing') return { label: signIn, state: 'off' };
  if (row.phase === 'checking') return { label: signIn, state: row.queued ? 'loading' : 'off' };
  if (row.phase === 'starting') return { label: signIn, state: 'loading' };
  const { kind } = row.check;
  if (kind !== 'server') {
    const unfound = kind === 'silent' || kind === 'other' || kind === 'refused' || kind === 'throttled';
    return unfound ? { label: tryAgain, state: 'on', run: recheckRow } : { label: signIn, state: 'off' };
  }
  if (row.signedIn) {
    return { label: 'workbench.settings.backendPane.signInRow.connectAgain', state: 'on', run: submitRow };
  }
  if (pairing !== null) {
    const label: MessageKey = 'workbench.settings.backendPane.signInRow.pair';
    if (row.pairing) return { label, state: 'loading' };
    return pairing.ready ? { label, state: 'on', run: pairing.run } : { label, state: 'off' };
  }
  return { label: row.ending === null ? signIn : tryAgain, state: 'on', run: submitRow };
}

const AddressFields: React.FC<BackendDraftRowProps & { row: AddressRow }> = ({
  row,
  host,
  placeOf,
  onShowRow,
  onConnectDesktopApp,
}) => {
  const t = useT();
  const canPair = hasCapability('pairWithCode');
  const answered = row.phase === 'answered' ? row : null;
  const server = answered?.check.kind === 'server' ? answered.check : null;
  const refusal = answered?.credentialRefusal ?? null;
  // A token the server refused brings the row back from syncing: its panel reopens on the token.
  const [panelOpen, setPanelOpen] = useState(refusal !== null);
  const [byToken, setByToken] = useState(!canPair || refusal === 'token');
  const [secret, setSecret] = useState('');
  const [panelTakesFocus, setPanelTakesFocus] = useState(false);

  const credentialWanted = answered !== null && server !== null && !answered.signedIn;
  const showPanel = credentialWanted && (server.method.kind === 'code' || panelOpen);
  const secretReady = byToken ? secret.trim() !== '' : secret.length === PAIRING_CODE_LENGTH;
  const pair = (): void => {
    if (!secretReady) return;
    if (byToken) connectRowWithToken(secret);
    else void pairRowWithCode(secret);
  };
  const primary = primaryOf(row, showPanel ? { ready: secretReady, run: pair } : null);

  const awaitsAdministrator = answered?.check.kind === 'unclaimed';
  useEffect(() => {
    if (!awaitsAdministrator) return;
    window.addEventListener('focus', recheckRow);
    return () => window.removeEventListener('focus', recheckRow);
  }, [awaitsAdministrator]);

  const changeAddress = (text: string): void => {
    setPanelOpen(false);
    setByToken(!canPair);
    setSecret('');
    setRowText(text);
  };
  const onEnter = (): void => {
    if (row.phase === 'typing' || row.phase === 'checking') submitRow();
    else if (primary.state === 'on') primary.run();
  };

  return (
    <>
      <div style={MAIN_STYLE}>
        <Lead busy={false} />
        <Glyph host={host} url={server?.url ?? null} />
        <Input
          size="middle"
          autoFocus
          value={row.text}
          status={row.phase === 'typing' && row.invalid ? 'error' : undefined}
          placeholder={t('workbench.settings.backendPane.signInRow.address.placeholder')}
          aria-label={t('workbench.settings.backendPane.signInRow.address.label')}
          autoComplete="off"
          spellCheck={false}
          style={{ flex: 1, minWidth: 0 }}
          onChange={(e) => changeAddress(e.target.value)}
          onPressEnter={onEnter}
        />
        <Button
          type="primary"
          size="middle"
          loading={primary.state === 'loading'}
          disabled={primary.state === 'off'}
          onClick={primary.state === 'on' ? primary.run : undefined}
        >
          {t(primary.label)}
        </Button>
        <Button
          size="small"
          type="text"
          icon={<CloseOutlined />}
          aria-label={t('shared.action.cancel')}
          onClick={endRow}
        />
      </div>
      <RowStrip>
        <AddressStatus
          row={row}
          host={host}
          placeOf={placeOf}
          onShowRow={onShowRow}
          onConnectDesktopApp={onConnectDesktopApp}
        />
        {showPanel ? (
          <CredentialPanel
            byToken={byToken}
            canSwitch={canPair}
            pageSignIn={server.method.kind !== 'code'}
            busy={answered.pairing}
            takesFocus={panelTakesFocus}
            refusal={refusal}
            serverName={urlHost(server.url)}
            secret={secret}
            onSecret={setSecret}
            onSwitch={() => {
              setByToken(!byToken);
              setSecret('');
              setPanelTakesFocus(true);
            }}
            onUsePage={() => {
              setPanelOpen(false);
              setSecret('');
            }}
            onSubmit={pair}
          />
        ) : (
          credentialWanted && (
            <div style={LINKS_STYLE}>
              <Typography.Link
                style={LINK_STYLE}
                onClick={() => {
                  setPanelOpen(true);
                  setPanelTakesFocus(true);
                }}
              >
                {t('workbench.settings.backendPane.signInRow.credential.offer')}
              </Typography.Link>
            </div>
          )
        )}
      </RowStrip>
    </>
  );
};

/** What the address answered — one block per answer, and one more line for a try that ended. */
const AddressStatus: React.FC<Omit<BackendDraftRowProps, 'row'> & { row: AddressRow }> = ({
  row,
  host,
  placeOf,
  onShowRow,
  onConnectDesktopApp,
}) => {
  const { token } = theme.useToken();
  const t = useT();

  if (row.phase === 'typing') {
    return row.invalid ? (
      <StatusLine
        tone="error"
        title={t('workbench.settings.backendPane.signInRow.check.invalid.title')}
        detail={t('workbench.settings.backendPane.signInRow.check.invalid.detail')}
      />
    ) : (
      <StatusLine tone="quiet" title={t('workbench.settings.backendPane.signInRow.check.hint')} />
    );
  }
  if (row.phase === 'checking') {
    const asked = backendAddressCandidates(row.text)[0];
    return (
      <StatusLine
        tone="looking"
        title={t('workbench.settings.backendPane.signInRow.check.looking', {
          host: asked === undefined ? row.text.trim() : urlHost(asked),
        })}
        detail={row.queued ? t('workbench.settings.backendPane.signInRow.check.lookingQueued') : undefined}
      />
    );
  }

  const { check } = row;
  const showInList = (backendId: string): ReactNode => (
    <Button size="small" onClick={() => onShowRow(backendId)}>
      {t('workbench.settings.backendPane.signInRow.check.showInList')}
    </Button>
  );

  switch (check.kind) {
    case 'invalid':
      return null;
    case 'server': {
      const ending = row.phase === 'answered' && row.ending !== null ? rowEndingCopy(row.ending, host) : null;
      const method =
        check.method.kind === 'sso'
          ? t('workbench.settings.backendPane.signInRow.check.method.sso', { provider: check.method.provider })
          : check.method.kind === 'code'
            ? t('workbench.settings.backendPane.signInRow.check.method.code')
            : t('workbench.settings.backendPane.signInRow.check.method.password');
      return (
        <>
          <StatusLine
            tone="success"
            title={
              <>
                {t('workbench.settings.backendPane.signInRow.check.server')}
                <span style={{ marginLeft: 6, fontFamily: MONO, fontSize: 11.5, color: token.colorTextTertiary }}>
                  {backendAddressText('server', check.url)}
                </span>
              </>
            }
            detail={row.phase === 'answered' && row.signedIn ? undefined : method}
          />
          {check.insecure && (
            <StatusLine tone="warning" title={t('workbench.settings.backendPane.signInRow.check.insecure')} />
          )}
          {ending !== null && (
            <StatusLine
              tone={ending.tone}
              title={t(ending.title, { host: urlHost(check.url) })}
              detail={ending.detail === undefined ? undefined : t(ending.detail)}
            />
          )}
        </>
      );
    }
    case 'connected':
      return (
        <StatusLine
          tone="info"
          title={t('workbench.settings.backendPane.signInRow.check.connected.title', {
            place: placeOf(check.backendId) ?? row.text.trim(),
          })}
          detail={t(
            host === 'desktop'
              ? 'workbench.settings.backendPane.signInRow.check.connected.detail.desktop'
              : 'workbench.settings.backendPane.signInRow.check.connected.detail.extension',
          )}
          action={showInList(check.backendId)}
        />
      );
    case 'desktop-app':
      return check.backendId === null ? (
        <StatusLine
          tone="info"
          title={t('workbench.settings.backendPane.signInRow.check.desktopApp.title')}
          detail={t('workbench.settings.backendPane.signInRow.check.desktopApp.offer')}
          action={
            <Button size="small" onClick={onConnectDesktopApp}>
              {t('workbench.settings.backendPane.connections.connectDesktop')}
            </Button>
          }
        />
      ) : (
        <StatusLine
          tone="info"
          title={t('workbench.settings.backendPane.signInRow.check.desktopApp.title')}
          detail={t('workbench.settings.backendPane.signInRow.check.desktopApp.listed')}
          action={showInList(check.backendId)}
        />
      );
    case 'unclaimed': {
      const page = wsUrlToHttpOrigin(check.url);
      return (
        <StatusLine
          tone="info"
          title={t('workbench.settings.backendPane.signInRow.check.unclaimed.title')}
          detail={t('workbench.settings.backendPane.signInRow.check.unclaimed.detail')}
          action={
            page !== null && (
              <Button size="small" onClick={() => openServerPage(page)}>
                {t('workbench.settings.backendPane.signInRow.openPlace', { place: urlHost(check.url) })}
              </Button>
            )
          }
        />
      );
    }
    case 'refused':
      return (
        <StatusLine
          tone="error"
          title={t('workbench.settings.backendPane.signInRow.check.refused.title', { host: urlHost(check.url) })}
          detail={t('workbench.settings.backendPane.signInRow.check.refused.detail')}
        />
      );
    case 'throttled':
      return (
        <StatusLine
          tone="warning"
          title={t('workbench.settings.backendPane.signInRow.check.throttled.title', { host: urlHost(check.url) })}
          detail={t('workbench.settings.backendPane.signInRow.check.throttled.detail')}
        />
      );
    case 'other':
      return (
        <StatusLine
          tone="error"
          title={t('workbench.settings.backendPane.signInRow.check.other.title', { host: urlHost(check.url) })}
          detail={t('workbench.settings.backendPane.signInRow.check.other.detail')}
        />
      );
    case 'silent':
      return (
        <StatusLine
          tone="error"
          title={t('workbench.settings.backendPane.signInRow.check.silent.title', { host: urlHost(check.url) })}
          detail={t('workbench.settings.backendPane.signInRow.check.silent.detail')}
        />
      );
  }
};

/** The pairing code or the token an administrator handed over, under the row. */
const CredentialPanel: React.FC<{
  byToken: boolean;
  /** This host can exchange a pairing code; without that a token is the one thing to enter. */
  canSwitch: boolean;
  /** The server also takes a sign-in on its page, so there is a way back to it. */
  pageSignIn: boolean;
  busy: boolean;
  takesFocus: boolean;
  refusal: CredentialRefusal | null;
  serverName: string;
  secret: string;
  onSecret: (secret: string) => void;
  onSwitch: () => void;
  onUsePage: () => void;
  onSubmit: () => void;
}> = ({
  byToken,
  canSwitch,
  pageSignIn,
  busy,
  takesFocus,
  refusal,
  serverName,
  secret,
  onSecret,
  onSwitch,
  onUsePage,
  onSubmit,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const shownRefusal = refusal !== null && (refusal === 'token') === byToken ? refusal : null;

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement) onSubmit();
  };

  return (
    <div
      onKeyDown={onKeyDown}
      style={{
        marginTop: 10,
        padding: '10px 12px',
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 8,
        background: token.colorBgContainer,
      }}
    >
      <div style={{ marginBottom: 5, fontSize: 12, color: token.colorTextSecondary }}>
        {t(
          byToken
            ? 'workbench.settings.backendPane.signInRow.credential.tokenLabel'
            : 'workbench.settings.backendPane.signInRow.credential.codeLabel',
        )}
      </div>
      {byToken ? (
        <Input.Password
          size="middle"
          autoFocus={takesFocus}
          value={secret}
          placeholder={t('workbench.settings.backendPane.signInRow.credential.tokenPlaceholder')}
          aria-label={t('workbench.settings.backendPane.signInRow.credential.tokenLabel')}
          onChange={(e) => onSecret(e.target.value)}
        />
      ) : (
        <Input.OTP
          size="middle"
          length={PAIRING_CODE_LENGTH}
          autoFocus={takesFocus}
          disabled={busy}
          aria-label={t('workbench.settings.backendPane.signInRow.credential.codeLabel')}
          formatter={(text) => text.replace(/\D/g, '')}
          onInput={(cells) => onSecret(cells.join(''))}
        />
      )}
      {shownRefusal !== null && <CredentialRefusalLine refusal={shownRefusal} serverName={serverName} />}
      {(canSwitch || pageSignIn) && (
        <div style={LINKS_STYLE}>
          {canSwitch && (
            <Typography.Link style={LINK_STYLE} onClick={onSwitch}>
              {t(
                byToken
                  ? 'workbench.settings.backendPane.signInRow.credential.useCode'
                  : 'workbench.settings.backendPane.signInRow.credential.useToken',
              )}
            </Typography.Link>
          )}
          {pageSignIn && (
            <Typography.Link style={LINK_STYLE} onClick={onUsePage}>
              {t('workbench.settings.backendPane.signInRow.credential.usePage')}
            </Typography.Link>
          )}
        </div>
      )}
    </div>
  );
};

const CredentialRefusalLine: React.FC<{ refusal: CredentialRefusal; serverName: string }> = ({
  refusal,
  serverName,
}) => {
  const t = useT();
  switch (refusal) {
    case 'unknown':
    case 'expired':
    case 'consumed':
      return (
        <StatusLine
          tone="error"
          title={t('workbench.settings.backendPane.signInRow.credential.codeRefused')}
          detail={t('workbench.settings.backendPane.signInRow.credential.refusedDetail')}
        />
      );
    case 'token':
      return (
        <StatusLine
          tone="error"
          title={t('workbench.settings.backendPane.signInRow.credential.tokenRefused')}
          detail={t('workbench.settings.backendPane.signInRow.credential.refusedDetail')}
        />
      );
    case 'unreachable':
      return (
        <StatusLine
          tone="error"
          title={t('workbench.settings.backendPane.signInRow.check.silent.title', { host: serverName })}
        />
      );
    case 'error':
      return <StatusLine tone="error" title={t('workbench.settings.backendPane.pair.fail.generic')} />;
  }
};
