/**
 * The row in progress, drawn — the one connection being made in "Synced
 * with". A view over the flow in `backend-row-in-progress.ts`: every
 * press calls it, and it runs whether this row is on screen or not. All
 * that is kept here is what the person is typing under the row — the
 * pairing code or the token, and whether that panel is open.
 *
 * Two kinds of row: a server's, which starts on an address field, and
 * the desktop app's, which has none — the hand-off is already out when
 * it opens, and its fallback offers the code where that did not pair.
 *
 * A row that repairs a listed connection is drawn in that row's place,
 * under its own name and address, and has no field either: it reads
 * "Checking…" while its address is asked and the sign-in started, then
 * the wait, or the state word with the primary and the strip.
 *
 * A row that changes a listed server's address is drawn in that row's
 * place too, on a field holding the address it has, behind the dot of
 * the wire it still has, with "Save" as its primary.
 *
 * Esc in a field of the row ends the row and goes no further: Settings
 * closes on Esc, and must not close on this one.
 */

import { CloseOutlined, LoadingOutlined } from '@ant-design/icons';
import { hasCapability } from '@openheaders/core/capabilities';
import { backendAddressCandidates, type ProvidingBackendKind, wsUrlToHttpOrigin } from '@openheaders/core/identity';
import { WS_SERVER_URL } from '@openheaders/core/protocol';
import type { BackendConnection, BackendSyncStatus } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import { Button, Input, Typography, theme } from 'antd';
import type React from 'react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { backendAddressText, urlHost } from '../../../shared/backend';
import type { Host } from '../../../shared/host-vocabulary';
import { openServerPage } from '../../../shared/workspace-org/server-page';
import { deriveBackendMode, useNmIdentityRequired } from '../schema/backend';
import { BackendIcon, backendModeIcon } from './backend-icons';
import { rowEndingCopy } from './backend-row-endings';
import {
  type AddressChangeRowInProgress,
  type CredentialRefusal,
  cancelRowSignIn,
  connectRowWithToken,
  type DesktopAppRowInProgress,
  endRow,
  isAddressChange,
  isJoinableCheck,
  type JoinableAddressCheck,
  listedRecord,
  pairRowWithCode,
  type RowEnding,
  type RowInProgress,
  recheckRow,
  reopenRowSignInPage,
  type ServerRowInProgress,
  setRowText,
  submitRow,
  type UnfoundAddressCheck,
} from './backend-row-in-progress';
import { BackendRowStatusDot } from './backend-row-status-dot';
import { RowStrip, StatusLine } from './backend-row-strip';
import { backendRowStatus, backendRowStatusLabel } from './use-backend-row-status';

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

type AddressRow = Exclude<ServerRowInProgress, { phase: 'waiting' | 'syncing' }>;
/** A listed server's row between its tries — every phase of it has the record, and none is typed. */
type ListedServerRow = Exclude<AddressRow, { phase: 'typing' }>;
type LeadState = 'idle' | 'busy' | 'warning';

/** The listed connection a row is drawn in the place of, with the slot its wire reports. */
export interface ListedConnection {
  readonly record: BackendConnection;
  readonly slot: BackendSyncStatus | undefined;
}

/** What an answer that is no server offers: the row it names, or the desktop app's own verb. */
interface AnswerActions {
  /** The place a listed connection reads as; null when the list no longer holds it. */
  placeOf: (backendId: string) => string | null;
  /** "Show it in the list": the draft ends and that row is brought forward. */
  onShowRow: (backendId: string) => void;
  /** The desktop app's own verb, for an address that turns out to be the desktop app. */
  onConnectDesktopApp: () => void;
}

export interface BackendDraftRowProps extends AnswerActions {
  row: RowInProgress;
  host: Host;
  /** The listed connection the row belongs to; absent on a row that makes a new one. */
  listed?: ListedConnection;
}

export const BackendDraftRow: React.FC<BackendDraftRowProps> = (props) => {
  const { token } = theme.useToken();
  const { row, host } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const forRecord = listedRecord(row);
  // A row drawn in a listed row's place keeps the name that row reads as.
  const listedName = forRecord === null ? undefined : (props.placeOf(forRecord) ?? undefined);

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
      {row.kind === 'desktop-app' ? (
        <DesktopAppRow row={row} host={host} name={listedName} />
      ) : isAddressChange(row) ? (
        props.listed !== undefined && <AddressChangeFields {...props} row={row} listed={props.listed} />
      ) : row.phase === 'waiting' ? (
        <WaitingRow row={row} host={host} name={listedName} />
      ) : row.phase === 'syncing' ? (
        <SyncingRow row={row} host={host} name={listedName} />
      ) : row.phase !== 'typing' && row.forRecord !== null ? (
        <ListedServerFields {...props} row={row} name={listedName} />
      ) : (
        <AddressFields {...props} row={row} />
      )}
    </div>
  );
};

/** The slot a listed row's status dot fills; the spinner is centred on the same spot. */
const Lead: React.FC<{ state: LeadState }> = ({ state }) => {
  const { token } = theme.useToken();
  return (
    <span aria-hidden style={{ flex: 'none', width: 8, display: 'inline-flex', justifyContent: 'center' }}>
      {state === 'busy' ? (
        <LoadingOutlined style={{ flex: 'none', fontSize: 14, color: token.colorPrimary }} />
      ) : (
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            background: state === 'warning' ? token.colorWarning : token.colorTextQuaternary,
          }}
        />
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

/**
 * The row once it is settled where it connects: the place as its name —
 * a server's host, the desktop app as the list names it, or the name a
 * listed row being repaired already reads as — what is happening, and
 * the address read back.
 */
const NamedLine: React.FC<{
  host: Host;
  kind: ProvidingBackendKind;
  url: string;
  name?: string;
  lead: LeadState;
  state: string;
  children?: ReactNode;
}> = ({ host, kind, url, name, lead, state, children }) => {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div style={MAIN_STYLE}>
      <Lead state={lead} />
      <Glyph host={host} url={url} />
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
            {name ??
              (kind === 'server' ? urlHost(url) : t('workbench.settings.backendPane.connections.place.desktopApp'))}
          </span>
          <span role="status" style={{ minWidth: 0, fontSize: 11, color: token.colorTextSecondary, ...ELLIPSIS }}>
            {state}
          </span>
        </div>
        <div style={{ fontSize: 11, color: token.colorTextTertiary, ...ELLIPSIS }}>
          {backendAddressText(kind, url)}
        </div>
      </div>
      {children}
    </div>
  );
};

const WaitingRow: React.FC<{
  row: Extract<ServerRowInProgress, { phase: 'waiting' }>;
  host: Host;
  name?: string;
}> = ({ row, host, name }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { grant } = row;
  return (
    <>
      <NamedLine
        host={host}
        kind="server"
        url={row.check.url}
        name={name}
        lead="busy"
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

const SyncingRow: React.FC<{
  row: Extract<ServerRowInProgress, { phase: 'syncing' }>;
  host: Host;
  name?: string;
}> = ({ row, host, name }) => {
  const t = useT();
  return (
    <NamedLine
      host={host}
      kind="server"
      url={row.check.url}
      name={name}
      lead="busy"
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

const TRY_AGAIN: MessageKey = 'workbench.settings.backendPane.signInRow.tryAgain';

/** The row's one primary, and the ✕ that ends the row. */
const RowActions: React.FC<{ primary: Primary }> = ({ primary }) => {
  const t = useT();
  return (
    <>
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
    </>
  );
};

/** What is typed under the row — the code or the token — and whether that panel is open. */
interface CredentialEntry {
  /** This host can exchange a pairing code; without that a token is the one thing to enter. */
  readonly canPair: boolean;
  readonly open: boolean;
  readonly byToken: boolean;
  readonly secret: string;
  readonly takesFocus: boolean;
  /** Six digits, or a token: there is something to pair with. */
  readonly ready: boolean;
  setSecret: (secret: string) => void;
  show: () => void;
  hide: () => void;
  /** From the code to the token, or back. */
  switchKind: () => void;
  /** Shut and empty, as before anything was typed. */
  reset: () => void;
  submit: () => void;
}

/** A refused token brings the row back from syncing, and its panel reopens on the token. */
function useCredentialEntry(
  refusal: CredentialRefusal | null,
  initial: { open: boolean; takesFocus: boolean },
): CredentialEntry {
  const canPair = hasCapability('pairWithCode');
  const [open, setOpen] = useState(initial.open);
  const [byToken, setByToken] = useState(!canPair || refusal === 'token');
  const [secret, setSecret] = useState('');
  const [takesFocus, setTakesFocus] = useState(initial.takesFocus);
  const ready = byToken ? secret.trim() !== '' : secret.length === PAIRING_CODE_LENGTH;
  return {
    canPair,
    open,
    byToken,
    secret,
    takesFocus,
    ready,
    setSecret,
    show: () => {
      setOpen(true);
      setTakesFocus(true);
    },
    hide: () => {
      setOpen(false);
      setSecret('');
    },
    switchKind: () => {
      setByToken(!byToken);
      setSecret('');
      setTakesFocus(true);
    },
    reset: () => {
      setOpen(false);
      setByToken(!canPair);
      setSecret('');
    },
    submit: () => {
      if (!ready) return;
      if (byToken) connectRowWithToken(secret);
      else void pairRowWithCode(secret);
    },
  };
}

/** "Pair", once the code or the token is whole. */
function pairPrimary(busy: boolean, entry: CredentialEntry): Primary {
  const label: MessageKey = 'workbench.settings.backendPane.signInRow.pair';
  if (busy) return { label, state: 'loading' };
  return entry.ready ? { label, state: 'on', run: entry.submit } : { label, state: 'off' };
}

/**
 * The one primary the row offers, by what the address answered and what
 * is in hand. A listed row being repaired signs in "again", and asks its
 * address again on every answer that is not its server. A server with
 * no administrator yet has no sign-in to offer: its primary pairs once
 * the code or the token is asked for.
 */
function primaryOf(row: AddressRow, entry: CredentialEntry | null): Primary {
  const listed = listedRecord(row) !== null;
  const signIn: MessageKey = listed
    ? 'workbench.settings.backendPane.signInRow.repair.signInAgain'
    : 'workbench.settings.backendPane.signInRow.signIn';
  if (row.phase === 'typing') return { label: signIn, state: 'off' };
  if (row.phase === 'checking') return { label: signIn, state: row.queued ? 'loading' : 'off' };
  if (row.phase === 'starting') return { label: signIn, state: 'loading' };
  const { check } = row;
  if (isJoinableCheck(check)) {
    if (row.signedIn) {
      return { label: 'workbench.settings.backendPane.signInRow.connectAgain', state: 'on', run: submitRow };
    }
    if (entry !== null) return pairPrimary(row.pairing, entry);
  }
  if (check.kind !== 'server') {
    const { kind } = check;
    const unfound = kind === 'silent' || kind === 'other' || kind === 'refused' || kind === 'throttled';
    return listed || unfound ? { label: TRY_AGAIN, state: 'on', run: submitRow } : { label: signIn, state: 'off' };
  }
  return { label: row.ending === null ? signIn : TRY_AGAIN, state: 'on', run: submitRow };
}

/**
 * What an answered server's row offers beside its page sign-in: the code
 * or the token. A server with no administrator yet offers it too — a
 * token minted on its own machine connects before anyone signs in there.
 */
interface ServerCredential {
  readonly entry: CredentialEntry;
  /** The panel is open — the row's primary pairs — with the server it pairs at. */
  readonly panel: {
    readonly server: JoinableAddressCheck;
    readonly busy: boolean;
    readonly refusal: CredentialRefusal | null;
  } | null;
  /** The panel is shut, and a link opens it. */
  readonly offered: boolean;
}

function useServerCredential(row: AddressRow): ServerCredential {
  const answered = row.phase === 'answered' ? row : null;
  const server = answered !== null && isJoinableCheck(answered.check) ? answered.check : null;
  const refusal = answered?.credentialRefusal ?? null;
  const entry = useCredentialEntry(refusal, { open: refusal !== null, takesFocus: false });
  if (answered === null || server === null || answered.signedIn) return { entry, panel: null, offered: false };
  // Only a server whose one way in is the code opens on it.
  const opensOnPanel = server.kind === 'server' && server.method.kind === 'code';
  if (!opensOnPanel && !entry.open) return { entry, panel: null, offered: true };
  return { entry, panel: { server, busy: answered.pairing, refusal }, offered: false };
}

const ServerCredentialBlock: React.FC<{ credential: ServerCredential }> = ({ credential }) => {
  const t = useT();
  const { entry, panel } = credential;
  if (panel !== null) {
    return (
      <CredentialPanel
        entry={entry}
        busy={panel.busy}
        refusal={panel.refusal}
        placeName={urlHost(panel.server.url)}
        back={
          panel.server.kind === 'server' && panel.server.method.kind !== 'code'
            ? { label: t('workbench.settings.backendPane.signInRow.credential.usePage'), run: entry.hide }
            : null
        }
      />
    );
  }
  if (!credential.offered) return null;
  return (
    <div style={LINKS_STYLE}>
      <Typography.Link style={LINK_STYLE} onClick={entry.show}>
        {t('workbench.settings.backendPane.signInRow.credential.offer')}
      </Typography.Link>
    </div>
  );
};

const AddressFields: React.FC<BackendDraftRowProps & { row: AddressRow }> = ({
  row,
  host,
  placeOf,
  onShowRow,
  onConnectDesktopApp,
}) => {
  const t = useT();
  const credential = useServerCredential(row);
  const { entry } = credential;
  const check = row.phase === 'answered' ? row.check : null;
  const primary = primaryOf(row, credential.panel === null ? null : entry);

  // Asked again when the person comes back from the server's page — not over a code or a token being typed.
  const awaitsAdministrator = check?.kind === 'unclaimed' && !entry.open;
  useEffect(() => {
    if (!awaitsAdministrator) return;
    window.addEventListener('focus', recheckRow);
    return () => window.removeEventListener('focus', recheckRow);
  }, [awaitsAdministrator]);

  const changeAddress = (text: string): void => {
    entry.reset();
    setRowText(text);
  };
  const onEnter = (): void => {
    if (row.phase === 'typing' || row.phase === 'checking') submitRow();
    else if (primary.state === 'on') primary.run();
  };

  return (
    <>
      <div style={MAIN_STYLE}>
        <Lead state="idle" />
        <Glyph host={host} url={check?.kind === 'server' ? check.url : null} />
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
        <RowActions primary={primary} />
      </div>
      <RowStrip>
        <AddressStatus
          row={row}
          host={host}
          placeOf={placeOf}
          onShowRow={onShowRow}
          onConnectDesktopApp={onConnectDesktopApp}
        />
        <ServerCredentialBlock credential={credential} />
      </RowStrip>
    </>
  );
};

/**
 * A listed server's row being signed in to again. Its address is the
 * record's, so there is no field: one line while that address is asked
 * and the sign-in started, then the state word with the primary and the
 * ✕, over what the address answered and how a try ended.
 */
const ListedServerFields: React.FC<BackendDraftRowProps & { row: ListedServerRow; name?: string }> = ({
  row,
  name,
  host,
  placeOf,
  onShowRow,
  onConnectDesktopApp,
}) => {
  const t = useT();
  const credential = useServerCredential(row);
  if (row.phase !== 'answered') {
    return (
      <NamedLine
        host={host}
        kind="server"
        url={row.text}
        name={name}
        lead="busy"
        state={t('workbench.settings.backendPane.signInRow.repair.checking')}
      />
    );
  }
  return (
    <>
      <NamedLine
        host={host}
        kind="server"
        url={row.text}
        name={name}
        lead="warning"
        state={t('workbench.settings.backendPane.signInRow.repair.signInNeeded')}
      >
        <RowActions primary={primaryOf(row, credential.panel === null ? null : credential.entry)} />
      </NamedLine>
      <RowStrip>
        <AddressStatus
          row={row}
          host={host}
          placeOf={placeOf}
          onShowRow={onShowRow}
          onConnectDesktopApp={onConnectDesktopApp}
        />
        <ServerCredentialBlock credential={credential} />
      </RowStrip>
    </>
  );
};

/**
 * A listed server's address being changed. The field holds the address
 * the record has; the dot is its wire's own, since that wire stays up at
 * the old address until the new one is saved. "Save" is on once the new
 * address answered as the same server.
 */
const AddressChangeFields: React.FC<
  BackendDraftRowProps & { row: AddressChangeRowInProgress; listed: ListedConnection }
> = ({ row, host, listed, placeOf, onShowRow, onConnectDesktopApp }) => {
  const t = useT();
  const { record, slot } = listed;
  const { status, detail } = backendRowStatus(record, slot);
  const place = placeOf(record.id) ?? urlHost(record.url);
  const saving = row.phase === 'address-saving';
  const save: MessageKey = 'shared.action.save';
  const primary: Primary = saving
    ? { label: save, state: 'loading' }
    : row.phase === 'address-answered' && row.answer.kind === 'same'
      ? { label: save, state: 'on', run: submitRow }
      : { label: save, state: 'off' };
  const connected = status === 'connected';

  return (
    <>
      <div style={MAIN_STYLE}>
        <BackendRowStatusDot status={status} label={t(backendRowStatusLabel(status, 'server'))} detail={detail} />
        <Glyph host={host} url={record.url} />
        <Input
          size="middle"
          autoFocus
          value={row.text}
          disabled={saving}
          status={row.phase === 'address-typing' && row.invalid ? 'error' : undefined}
          placeholder={t('workbench.settings.backendPane.signInRow.change.placeholder')}
          aria-label={t('workbench.settings.backendPane.signInRow.address.label')}
          autoComplete="off"
          spellCheck={false}
          style={{ flex: 1, minWidth: 0 }}
          onChange={(e) => setRowText(e.target.value)}
          onPressEnter={submitRow}
        />
        <RowActions primary={primary} />
      </div>
      {(row.phase !== 'address-typing' || row.invalid || connected) && (
        <RowStrip>
          <AddressChangeStatus
            row={row}
            host={host}
            place={place}
            placeOf={placeOf}
            onShowRow={onShowRow}
            onConnectDesktopApp={onConnectDesktopApp}
          />
        </RowStrip>
      )}
    </>
  );
};

/**
 * What the new address answered for the server it would move. Before
 * anything is asked it says the wire stays up, which the row draws only
 * for a wire that is.
 */
const AddressChangeStatus: React.FC<
  AnswerActions & { row: AddressChangeRowInProgress; host: Host; place: string }
> = ({ row, host, place, placeOf, onShowRow, onConnectDesktopApp }) => {
  const t = useT();
  const answers = t('workbench.settings.backendPane.signInRow.change.answers', { place });

  if (row.phase === 'address-typing') {
    return row.invalid ? (
      <InvalidAddressLine />
    ) : (
      <StatusLine
        tone="quiet"
        title={t('workbench.settings.backendPane.signInRow.change.staysConnected', { place })}
      />
    );
  }
  if (row.phase === 'address-checking') return <LookingLine text={row.text} />;
  if (row.phase === 'address-saving') return <StatusLine tone="success" title={answers} />;

  const { answer } = row;
  switch (answer.kind) {
    case 'same': {
      const notStored = rowEndingCopy('not-stored', host);
      return (
        <>
          <StatusLine tone="success" title={answers} />
          {answer.insecure && (
            <StatusLine tone="warning" title={t('workbench.settings.backendPane.signInRow.check.insecure')} />
          )}
          {row.notStored && <StatusLine tone={notStored.tone} title={t(notStored.title)} />}
        </>
      );
    }
    case 'current':
      return (
        <StatusLine
          tone="success"
          title={answers}
          detail={t('workbench.settings.backendPane.signInRow.change.current')}
        />
      );
    case 'different':
      return (
        <StatusLine
          tone="warning"
          title={t('workbench.settings.backendPane.signInRow.change.different.title')}
          detail={t('workbench.settings.backendPane.signInRow.change.different.detail')}
        />
      );
    case 'unwelcome': {
      // Nobody signed in just now: the blocked ending's own title says they did.
      if (answer.refusal === 'blocked') {
        return (
          <StatusLine
            tone="error"
            title={t('workbench.settings.backendPane.signInRow.change.blocked')}
            detail={t('workbench.settings.backendPane.signInRow.ending.blocked.detail')}
          />
        );
      }
      const copy = rowEndingCopy(answer.refusal, host);
      return (
        <StatusLine
          tone={copy.tone}
          title={t(copy.title, { host: urlHost(answer.url) })}
          detail={copy.detail === undefined ? undefined : t(copy.detail)}
        />
      );
    }
    case 'unfound':
      return (
        <UnfoundStatus
          check={answer.check}
          text={row.text}
          host={host}
          placeOf={placeOf}
          onShowRow={onShowRow}
          onConnectDesktopApp={onConnectDesktopApp}
        />
      );
  }
};

/** The desktop app's row: the hand-off out, or landing — and its fallback where the hand-off did not pair. */
const DesktopAppRow: React.FC<{ row: DesktopAppRowInProgress; host: Host; name?: string }> = ({
  row,
  host,
  name,
}) => {
  const t = useT();
  if (row.phase === 'fallback') return <DesktopFallback row={row} host={host} name={name} />;
  return (
    <NamedLine
      host={host}
      kind="desktop-app"
      url={WS_SERVER_URL}
      name={name}
      lead="busy"
      state={t(
        row.phase === 'hand-off'
          ? 'workbench.settings.backendPane.signInRow.desktop.pairing'
          : 'workbench.settings.backendPane.signInRow.syncing',
      )}
    />
  );
};

/**
 * The desktop app did not pair this browser: how the last try ended,
 * the hand-off to try again, and the code from the desktop app as the
 * other way in. A host with no hand-off has the code alone, so its panel
 * is open from the start. Under "Require verified pairing" there is no
 * code and no token, and the row says so.
 */
const DesktopFallback: React.FC<{
  row: Extract<DesktopAppRowInProgress, { phase: 'fallback' }>;
  host: Host;
  name?: string;
}> = ({ row, host, name }) => {
  const t = useT();
  const canHandOff = hasCapability('nmAutoPair');
  const verifiedOnly = useNmIdentityRequired(WS_SERVER_URL);
  const opens = !canHandOff || row.credentialRefusal !== null;
  const entry = useCredentialEntry(row.credentialRefusal, { open: opens, takesFocus: opens });
  const showPanel = !verifiedOnly && entry.open;
  const ending = row.ending === null ? null : rowEndingCopy(row.ending, host);
  const address = backendAddressText('desktop-app', WS_SERVER_URL);
  const primary: Primary = showPanel
    ? pairPrimary(row.pairing, entry)
    : canHandOff
      ? { label: TRY_AGAIN, state: 'on', run: submitRow }
      : { label: TRY_AGAIN, state: 'off' };

  return (
    <>
      <NamedLine
        host={host}
        kind="desktop-app"
        url={WS_SERVER_URL}
        name={name}
        lead="warning"
        state={t('workbench.settings.backendPane.signInRow.desktop.notPaired')}
      >
        <RowActions primary={primary} />
      </NamedLine>
      <RowStrip>
        {ending !== null && (
          <StatusLine
            tone={ending.tone}
            title={t(ending.title, { host: address })}
            detail={ending.detail === undefined ? undefined : t(ending.detail)}
          />
        )}
        {verifiedOnly ? (
          <StatusLine tone="quiet" title={t('workbench.settings.backendPane.signInRow.desktop.verifiedOnly')} />
        ) : showPanel ? (
          <CredentialPanel
            entry={entry}
            busy={row.pairing}
            refusal={row.credentialRefusal}
            placeName={address}
            codeLabel={t('workbench.settings.backendPane.signInRow.desktop.codeLabel')}
            back={
              canHandOff
                ? { label: t('workbench.settings.backendPane.signInRow.desktop.useHandOff'), run: submitRow }
                : null
            }
          />
        ) : (
          <div style={LINKS_STYLE}>
            <Typography.Link style={LINK_STYLE} onClick={entry.show}>
              {t('workbench.settings.backendPane.signInRow.desktop.useCode')}
            </Typography.Link>
          </div>
        )}
      </RowStrip>
    </>
  );
};

/**
 * What the address answered — one block per answer, and one more line
 * for a try that ended. A listed row already names its server, so its
 * answer is how a person signs in there, and nothing once a try ended.
 */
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
      <InvalidAddressLine />
    ) : (
      <StatusLine tone="quiet" title={t('workbench.settings.backendPane.signInRow.check.hint')} />
    );
  }
  if (row.phase === 'checking') {
    return (
      <LookingLine
        text={row.text}
        detail={row.queued ? t('workbench.settings.backendPane.signInRow.check.lookingQueued') : undefined}
      />
    );
  }

  const { check } = row;
  switch (check.kind) {
    case 'invalid':
      return null;
    case 'server': {
      const ending = row.phase === 'answered' ? row.ending : null;
      const signedIn = row.phase === 'answered' && row.signedIn;
      const method =
        check.method.kind === 'sso'
          ? t('workbench.settings.backendPane.signInRow.check.method.sso', { provider: check.method.provider })
          : check.method.kind === 'code'
            ? t('workbench.settings.backendPane.signInRow.check.method.code')
            : t('workbench.settings.backendPane.signInRow.check.method.password');
      return (
        <>
          {listedRecord(row) === null ? (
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
              detail={signedIn ? undefined : method}
            />
          ) : (
            ending === null && !signedIn && <StatusLine tone="quiet" title={method} />
          )}
          {check.insecure && (
            <StatusLine tone="warning" title={t('workbench.settings.backendPane.signInRow.check.insecure')} />
          )}
          <EndingLine ending={ending} host={host} url={check.url} />
        </>
      );
    }
    case 'unclaimed':
      return (
        <>
          <UnfoundStatus
            check={check}
            text={row.text}
            host={host}
            placeOf={placeOf}
            onShowRow={onShowRow}
            onConnectDesktopApp={onConnectDesktopApp}
          />
          <EndingLine ending={row.phase === 'answered' ? row.ending : null} host={host} url={check.url} />
        </>
      );
    default:
      return (
        <UnfoundStatus
          check={check}
          text={row.text}
          host={host}
          placeOf={placeOf}
          onShowRow={onShowRow}
          onConnectDesktopApp={onConnectDesktopApp}
        />
      );
  }
};

/** How the last try at a server ended. */
const EndingLine: React.FC<{ ending: RowEnding | null; host: Host; url: string }> = ({ ending, host, url }) => {
  const t = useT();
  if (ending === null) return null;
  const copy = rowEndingCopy(ending, host);
  return (
    <StatusLine
      tone={copy.tone}
      title={t(copy.title, { host: urlHost(url) })}
      detail={copy.detail === undefined ? undefined : t(copy.detail)}
    />
  );
};

const InvalidAddressLine: React.FC = () => {
  const t = useT();
  return (
    <StatusLine
      tone="error"
      title={t('workbench.settings.backendPane.signInRow.check.invalid.title')}
      detail={t('workbench.settings.backendPane.signInRow.check.invalid.detail')}
    />
  );
};

/** The address is being asked: the host it is asked at, as far as the text reads as one. */
const LookingLine: React.FC<{ text: string; detail?: string }> = ({ text, detail }) => {
  const t = useT();
  const asked = backendAddressCandidates(text)[0];
  return (
    <StatusLine
      tone="looking"
      title={t('workbench.settings.backendPane.signInRow.check.looking', {
        host: asked === undefined ? text.trim() : urlHost(asked),
      })}
      detail={detail}
    />
  );
};

/** An answer that is no server to connect to — one block per answer, with the one action it offers. */
const UnfoundStatus: React.FC<AnswerActions & { check: UnfoundAddressCheck; text: string; host: Host }> = ({
  check,
  text,
  host,
  placeOf,
  onShowRow,
  onConnectDesktopApp,
}) => {
  const t = useT();
  const showInList = (backendId: string): ReactNode => (
    <Button size="small" onClick={() => onShowRow(backendId)}>
      {t('workbench.settings.backendPane.signInRow.check.showInList')}
    </Button>
  );

  switch (check.kind) {
    case 'connected':
      return (
        <StatusLine
          tone="info"
          title={t('workbench.settings.backendPane.signInRow.check.connected.title', {
            place: placeOf(check.backendId) ?? text.trim(),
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

/** The pairing code or the token that was handed over, under the row. */
const CredentialPanel: React.FC<{
  entry: CredentialEntry;
  busy: boolean;
  refusal: CredentialRefusal | null;
  placeName: string;
  /** The code's label where it also says where the code comes from; the plain one otherwise. */
  codeLabel?: string;
  /** The way back to what the row offers first — the server's page, the desktop app's hand-off — if it has one. */
  back: { readonly label: string; readonly run: () => void } | null;
}> = ({ entry, busy, refusal, placeName, codeLabel, back }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { byToken, canPair } = entry;
  const shownRefusal = refusal !== null && (refusal === 'token') === byToken ? refusal : null;

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement) entry.submit();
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
        {byToken
          ? t('workbench.settings.backendPane.signInRow.credential.tokenLabel')
          : (codeLabel ?? t('workbench.settings.backendPane.signInRow.credential.codeLabel'))}
      </div>
      {byToken ? (
        <Input.Password
          size="middle"
          autoFocus={entry.takesFocus}
          value={entry.secret}
          placeholder={t('workbench.settings.backendPane.signInRow.credential.tokenPlaceholder')}
          aria-label={t('workbench.settings.backendPane.signInRow.credential.tokenLabel')}
          onChange={(e) => entry.setSecret(e.target.value)}
        />
      ) : (
        <Input.OTP
          size="middle"
          length={PAIRING_CODE_LENGTH}
          autoFocus={entry.takesFocus}
          disabled={busy}
          aria-label={t('workbench.settings.backendPane.signInRow.credential.codeLabel')}
          formatter={(text) => text.replace(/\D/g, '')}
          onInput={(cells) => entry.setSecret(cells.join(''))}
        />
      )}
      {shownRefusal !== null && <CredentialRefusalLine refusal={shownRefusal} placeName={placeName} />}
      {(canPair || back !== null) && (
        <div style={LINKS_STYLE}>
          {canPair && (
            <Typography.Link style={LINK_STYLE} onClick={entry.switchKind}>
              {t(
                byToken
                  ? 'workbench.settings.backendPane.signInRow.credential.useCode'
                  : 'workbench.settings.backendPane.signInRow.credential.useToken',
              )}
            </Typography.Link>
          )}
          {back !== null && (
            <Typography.Link style={LINK_STYLE} onClick={back.run}>
              {back.label}
            </Typography.Link>
          )}
        </div>
      )}
    </div>
  );
};

const CredentialRefusalLine: React.FC<{ refusal: CredentialRefusal; placeName: string }> = ({
  refusal,
  placeName,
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
          title={t('workbench.settings.backendPane.signInRow.check.silent.title', { host: placeName })}
        />
      );
    case 'error':
      return <StatusLine tone="error" title={t('workbench.settings.backendPane.pair.fail.generic')} />;
  }
};
