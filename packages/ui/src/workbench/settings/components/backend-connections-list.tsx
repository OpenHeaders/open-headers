/**
 * "Synced with" — band 2 of the Sync page (the Backup and Sync UX plan
 * §5.2): one row per `OH.backends` record, the place first, the state
 * second, the address as the tertiary line. The row's ⋯ carries
 * Connect / Disconnect, Rename, Change address… for a server, and
 * Remove; Auto-connect stays a checkbox.
 *
 * A row whose credential its place no longer takes says what brings it
 * back — "Sign-in needed" at a server, "Pairing needed" with the desktop
 * app — with the one primary that does it. That draws the row in
 * progress in the row's own place: the same way in as the first time.
 *
 * Life of a record: both verbs open the row in progress after the rows
 * (`backend-draft-row.tsx`) — Sign in to a server… on an address field,
 * Connect desktop app on the hand-off already out — and the record
 * exists only once that row landed. The desktop app's verb is drawn
 * until the desktop app has a row.
 *
 * Nothing on this page opens a dialog over Settings but Remove. Rename
 * turns the row's name into a field and touches no wire: a name is not
 * in a connection's shape. Change address… draws the row in progress in
 * the row's place, and the record keeps its address until the new one is
 * saved. **Connect is the probe gate** (`use-backend-enable-switch.ts`):
 * the row reads "Connecting…" while the gate's dial is out, and says
 * under itself why a Connect was turned down.
 *
 * Remove delegates to `backend-remove-flow.tsx`: a plain confirm for
 * records with no consumed Orgs, the Keep-local-copies / Discard outcome
 * dialog for bound records.
 */

import { CloseOutlined, MoreOutlined } from '@ant-design/icons';
import { Button, Checkbox, Dropdown, Input, type InputRef, theme } from 'antd';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  type BackendConnectionPatch,
  dismissBackendIdentityChange,
  getBackend,
  updateBackend,
} from '@openheaders/core/backends';
import { hostBridge } from '@openheaders/core/bridge';
import { getOrgBackendBindings, type IdentitySnapshot } from '@openheaders/core/identity';
import type { BackendIdentityChange, BackendOrgConflict } from '@openheaders/core/storage';
import type { BackendConnection, BackendSyncStatus, Org } from '@openheaders/core/types';
import {
  type BackendPlace,
  backendAddressText,
  backendPlace,
  desktopAppRecord,
  useBackends,
} from '../../../shared/backend';
import { getCurrentHost, type Host, viewerHostKind } from '../../../shared/host-vocabulary';
import { useBackendIdentityChanges } from '../../../shared/hooks/useBackendIdentityChanges';
import { useBackendOrgConflicts } from '../../../shared/hooks/useBackendOrgConflicts';
import { useBackendSyncStatus } from '../../../shared/hooks/useBackendSyncStatus';
import { useIdentitySnapshot } from '../../../shared/hooks/useIdentitySnapshot';
import { deriveBackendMode } from '../schema/backend';
import { BackendDraftRow } from './backend-draft-row';
import { BackendIcon, backendModeIcon } from './backend-icons';
import { useBackendRemove } from './backend-remove-flow';
import {
  beginAddressChange,
  beginDesktopRow,
  beginRepair,
  beginRow,
  dismissRowLanding,
  endRow,
  listedRecord,
  type RowLanding,
  setRowSurfaceMounted,
  useRowInProgress,
} from './backend-row-in-progress';
import { BackendRowStatusDot } from './backend-row-status-dot';
import { ConnectRefusalStrip, LandedStrip } from './backend-row-strip';
import { PaneSection } from './pane-chrome';
import { type BackendEnableSwitchHandle, useBackendEnableSwitch } from './use-backend-enable-switch';
import { useBackendRegistryWrite } from './use-backend-registry-write';
import { type BackendRowStatusApi, backendRowStatus, backendRowStatusLabel } from './use-backend-row-status';

/** The longest name a connection takes. */
const MAX_NAME_LENGTH = 64;

export const BackendConnectionsList: React.FC<{ host: Host }> = ({ host }) => {
  const { token } = theme.useToken();
  const t = useT();
  const backends = useBackends();
  const orgConflicts = useBackendOrgConflicts();
  const identityChanges = useBackendIdentityChanges();
  const identity = useIdentitySnapshot();
  const { snapshot: slots } = useBackendSyncStatus();
  const enableSwitch = useBackendEnableSwitch();
  const { row, pendingRecordId, landings } = useRowInProgress();
  const listRef = useRef<HTMLDivElement>(null);
  // The desktop-app verb exists where the desktop app is a place to join
  // — a browser viewer; the desktop app IS the desktop app — and until
  // it has a row, landed or in progress.
  const offersDesktopApp =
    viewerHostKind(host) === 'browser' &&
    desktopAppRecord(host, backends) === undefined &&
    row?.kind !== 'desktop-app';
  // The record of a row that is landing is the row's, not the list's
  // yet: it joins the rows once its join settled.
  const rows = backends.filter((record) => record.id !== pendingRecordId);
  // A row that belongs to a listed connection — repairing it, or changing
  // its address — is drawn in that row's place.
  const listed = listedRecord(row);
  const listedGone = listed !== null && !rows.some((record) => record.id === listed);

  // The record a row belonged to is gone from the list: the row has no place left to be drawn.
  useEffect(() => {
    if (listedGone) endRow();
  }, [listedGone]);

  // What becomes of the row is toasted only while this page is away; here the row says it.
  useEffect(() => {
    setRowSurfaceMounted(true);
    return () => setRowSurfaceMounted(false);
  }, []);

  const placeOf = (backendId: string): string | null => {
    const record = backends.find((candidate) => candidate.id === backendId);
    if (!record) return null;
    const place = backendPlace(
      host,
      record,
      consumedOrgs(identity, backendId).map((org) => org.name),
    );
    return place.name ?? t('workbench.settings.backendPane.connections.place.desktopApp');
  };

  const showRow = (backendId: string): void => {
    endRow();
    const shown = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-backend-id]') ?? []).find(
      (element) => element.dataset.backendId === backendId,
    );
    if (!shown) return;
    shown.scrollIntoView({ block: 'nearest' });
    if (typeof shown.animate !== 'function') return;
    const ring = `0 0 0 2px ${token.colorPrimary}`;
    shown.animate([{ boxShadow: ring }, { boxShadow: ring, offset: 0.8 }, { boxShadow: '0 0 0 2px transparent' }], {
      duration: 1600,
      easing: 'ease-out',
    });
  };

  const connectDesktopAppInstead = (): void => {
    endRow();
    beginDesktopRow();
  };

  return (
    <PaneSection title={t('workbench.settings.backendPane.connections.title')}>
      {(rows.length > 0 || row !== null) && (
        <div ref={listRef} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
          {rows.map((record) =>
            row !== null && record.id === listed ? (
              <BackendDraftRow
                key={record.id}
                row={row}
                host={host}
                listed={{ record, slot: slots[record.id] }}
                placeOf={placeOf}
                onShowRow={showRow}
                onConnectDesktopApp={connectDesktopAppInstead}
              />
            ) : (
              <ConnectionRow
                key={record.id}
                record={record}
                slot={slots[record.id]}
                orgConflicts={orgConflicts.filter((c) => c.backendId === record.id)}
                identityChange={identityChanges.find((c) => c.backendId === record.id) ?? null}
                landing={landings.find((landing) => landing.backendId === record.id && landing.joined) ?? null}
                enableSwitch={enableSwitch}
                rowOpen={row !== null}
                onRemoved={() => dismissRowLanding(record.id)}
              />
            ),
          )}
          {row !== null && listed === null && (
            <BackendDraftRow
              row={row}
              host={host}
              placeOf={placeOf}
              onShowRow={showRow}
              onConnectDesktopApp={connectDesktopAppInstead}
            />
          )}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {offersDesktopApp && (
          <Button size="small" disabled={row !== null} onClick={beginDesktopRow}>
            {t('workbench.settings.backendPane.connections.connectDesktop')}
          </Button>
        )}
        <Button size="small" disabled={row !== null} onClick={beginRow}>
          {t('workbench.settings.backendPane.connections.signInServer')}
        </Button>
      </div>
      {rows.length === 0 && row === null && (
        <div style={{ marginTop: 8, fontSize: 12, color: token.colorTextTertiary, lineHeight: 1.5 }}>
          {offersDesktopApp && <div>{t('workbench.settings.backendPane.connections.emptyDesktopLine')}</div>}
          <div>{t('workbench.settings.backendPane.connections.emptyServerLine')}</div>
        </div>
      )}
    </PaneSection>
  );
};

const ConnectionRow: React.FC<{
  record: BackendConnection;
  /** The wire's live slot; absent until it has spoken. */
  slot: BackendSyncStatus | undefined;
  orgConflicts: BackendOrgConflict[];
  identityChange: BackendIdentityChange | null;
  /**
   * The row landed a moment ago and has not been dismissed: its strip
   * says what joining brought — until its place stops taking the
   * credential, which the row then says instead.
   */
  landing: RowLanding | null;
  enableSwitch: BackendEnableSwitchHandle;
  /** A row is in progress somewhere in the list: no second one opens from here. */
  rowOpen: boolean;
  onRemoved: () => void;
}> = ({ record, slot, orgConflicts, identityChange, landing, enableSwitch, rowOpen, onRemoved }) => {
  const { token } = theme.useToken();
  const t = useT();
  const host = getCurrentHost();
  // A Connect at its gate has no wire yet to say it is connecting.
  const { status, detail }: BackendRowStatusApi =
    enableSwitch.connectingId === record.id
      ? { status: 'connecting', detail: null }
      : backendRowStatus(record, slot);
  const refusal = enableSwitch.refusalOf(record.id);
  const identity = useIdentitySnapshot();
  const orgs = consumedOrgs(identity, record.id);
  const write = useBackendRegistryWrite();
  const [renaming, setRenaming] = useState(false);

  const nameOf = (place: BackendPlace): string =>
    place.name ?? t('workbench.settings.backendPane.connections.place.desktopApp');
  const orgNames = orgs.map((org) => org.name);
  const place = backendPlace(host, record, orgNames);
  const placeText = nameOf(place);
  const statusLabel = t(backendRowStatusLabel(status, place.kind));
  const icon = backendModeIcon(deriveBackendMode(host, { ...record, enabled: true }));
  // The remove dialog and its toasts keep the record's own name: its label, else its address.
  const removal = useBackendRemove(record, record.label.trim() || record.url, orgs, onRemoved);

  const patch = (next: BackendConnectionPatch): void => {
    void write(() => updateBackend(record.id, next));
  };

  // The name a row reads as with no name of its own is not one to store: stored, it would stop following its place.
  const rename = (typed: string): void => {
    const label = typed === nameOf(backendPlace(host, { ...record, label: '' }, orgNames)) ? '' : typed;
    if (label !== record.label) patch({ label });
  };

  return (
    <div
      data-testid="synced-row"
      data-backend-id={record.id}
      style={{
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 10,
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
        <BackendRowStatusDot status={status} label={statusLabel} detail={detail} />
        <span style={{ flex: 'none', display: 'inline-flex' }} aria-hidden>
          <BackendIcon kind={icon} size={24} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          {renaming ? (
            <NameField name={placeText} onSave={rename} onLeave={() => setRenaming(false)} />
          ) : (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: token.colorText,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {placeText}
              </span>
              <span style={{ fontSize: 11, color: token.colorTextSecondary, whiteSpace: 'nowrap' }}>
                {statusLabel}
              </span>
            </div>
          )}
          <div
            style={{
              fontSize: 11,
              color: token.colorTextTertiary,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {backendAddressText(place.kind, record.url)}
          </div>
        </div>
        {status === 'auth-required' && (
          <Button size="small" type="primary" disabled={rowOpen} onClick={() => beginRepair(record.id)}>
            {t(
              place.kind === 'server'
                ? 'workbench.settings.backendPane.signInRow.repair.signInAgain'
                : 'workbench.settings.backendPane.signInRow.repair.pairAgain',
            )}
          </Button>
        )}
        <Checkbox checked={record.autoConnect} onChange={(e) => patch({ autoConnect: e.target.checked })}>
          <span style={{ fontSize: 12, color: token.colorTextSecondary }}>
            {t('workbench.settings.backendPane.connections.autoConnect')}
          </span>
        </Checkbox>
        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              {
                key: 'toggle',
                label: t(
                  record.enabled
                    ? 'workbench.settings.backendPane.connections.menu.disconnect'
                    : 'workbench.settings.backendPane.connections.menu.connect',
                ),
                disabled: enableSwitch.busy,
                onClick: () => {
                  void enableSwitch.setEnabled(record, !record.enabled);
                },
              },
              {
                key: 'rename',
                label: t('workbench.settings.backendPane.connections.menu.rename'),
                onClick: () => setRenaming(true),
              },
              ...(place.kind === 'server'
                ? [
                    {
                      key: 'address',
                      label: t('workbench.settings.backendPane.connections.menu.changeAddress'),
                      disabled: rowOpen,
                      onClick: () => {
                        beginAddressChange(record.id);
                      },
                    },
                  ]
                : []),
              { type: 'divider' as const },
              {
                key: 'remove',
                label: t('workbench.settings.backendPane.connections.menu.remove'),
                danger: true,
                onClick: removal.remove,
              },
            ],
          }}
        >
          <Button
            size="small"
            type="text"
            icon={<MoreOutlined />}
            data-testid="synced-row-menu"
            aria-label={t('workbench.settings.backendPane.rowMenuAria', { label: placeText })}
          />
        </Dropdown>
      </div>
      {orgConflicts.map((conflict) => (
        <OrgConflictNotice key={conflict.orgId} conflict={conflict} />
      ))}
      {identityChange && <IdentityChangeNotice change={identityChange} placeText={placeText} />}
      {refusal !== null && (
        <ConnectRefusalStrip
          refusal={refusal}
          host={host}
          kind={place.kind}
          url={record.url}
          onDismiss={() => enableSwitch.dismissRefusal(record.id)}
        />
      )}
      {landing && status !== 'auth-required' && (
        <LandedStrip record={record} landing={landing} kind={place.kind} placeText={placeText} />
      )}
      {removal.element}
    </div>
  );
};

/**
 * A row's name as a field, the way the sidebar renames in place: it
 * opens holding the name with all of it selected, Enter and a press
 * anywhere else save what it holds, and Esc leaves the name as it was.
 * Esc goes no further than the field: Settings closes on Esc, and must
 * not close on this one.
 */
const NameField: React.FC<{ name: string; onSave: (name: string) => void; onLeave: () => void }> = ({
  name,
  onSave,
  onLeave,
}) => {
  const t = useT();
  const [text, setText] = useState(name);
  const inputRef = useRef<InputRef>(null);
  // Enter saves and takes the field away, which blurs it: the name is saved once.
  const left = useRef(false);

  useEffect(() => {
    inputRef.current?.focus({ cursor: 'all' });
  }, []);

  const leave = (save: boolean): void => {
    if (left.current) return;
    left.current = true;
    if (save) onSave(text.trim());
    onLeave();
  };

  return (
    <Input
      ref={inputRef}
      size="small"
      value={text}
      maxLength={MAX_NAME_LENGTH}
      aria-label={t('workbench.settings.backendPane.connections.rename.label')}
      autoComplete="off"
      spellCheck={false}
      style={{ maxWidth: 260, fontSize: 12.5, fontWeight: 600 }}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => leave(true)}
      onPressEnter={() => leave(true)}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.nativeEvent.isComposing) return;
        e.stopPropagation();
        leave(false);
      }}
    />
  );
};

/**
 * The durable identity-change row under a backend's status line — the
 * host behind this record announced a different Org than the one it
 * was bound to (`OH.backendIdentityChanges`). Pending: the join is held
 * and Accept forgets the previous identity and re-dials the wire;
 * the row resolves on the join that follows. Replaced: the loopback
 * join already went through and the row only says so until dismissed.
 */
const IdentityChangeNotice: React.FC<{ change: BackendIdentityChange; placeText: string }> = ({
  change,
  placeText,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const [accepting, setAccepting] = useState(false);
  const pending = change.resolution === 'pending';

  const accept = async (): Promise<void> => {
    setAccepting(true);
    try {
      await hostBridge.call('oh.backendIdentity.accept', { backendId: change.backendId }).catch(() => null);
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div
      role={pending ? 'alert' : 'status'}
      data-testid={`backend-identity-${change.resolution}`}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '5px 8px 5px 30px',
        fontSize: 11,
        color: pending ? token.colorWarningText : token.colorTextSecondary,
        background: pending ? token.colorWarningBg : token.colorFillQuaternary,
        borderTop: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        {pending
          ? t('workbench.settings.backendPane.connections.identityChanged.pending', {
              next: change.nextOrgName,
              previous: change.previousOrgName,
            })
          : t('workbench.settings.backendPane.connections.identityChanged.replaced', { place: placeText })}
      </span>
      {pending ? (
        <Button size="small" type="primary" loading={accepting} onClick={() => void accept()}>
          {t('workbench.settings.backendPane.connections.identityChanged.accept')}
        </Button>
      ) : (
        <Button
          size="small"
          type="text"
          icon={<CloseOutlined />}
          aria-label={t('workbench.settings.backendPane.connections.identityChanged.dismiss')}
          onClick={() => void dismissBackendIdentityChange(change.backendId)}
        />
      )}
    </div>
  );
};

/**
 * One durable Org-conflict row under a backend's status line — this
 * backend's WELCOME claimed an Org another record already provides
 * (`OH.backendOrgConflicts`). Stays visible until the claim succeeds or
 * the record is removed; the provider's label resolves against the live
 * registry so a rename shows through and a removed provider degrades to
 * a neutral phrase.
 */
const OrgConflictNotice: React.FC<{ conflict: BackendOrgConflict }> = ({ conflict }) => {
  const { token } = theme.useToken();
  const t = useT();
  const provider = getBackend(conflict.boundBackendId);
  const providerLabel = provider
    ? provider.label.trim() || provider.url
    : t('workbench.settings.backendPane.connections.removedBackend');
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '5px 12px 5px 30px',
        fontSize: 11,
        color: token.colorWarningText,
        background: token.colorWarningBg,
        borderTop: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      {t('workbench.settings.backendPane.connections.orgConflict', { org: conflict.orgName, provider: providerLabel })}
    </div>
  );
};

/**
 * The Orgs this backend provides, resolved through the identity
 * snapshot's live bindings (`OH.joinedOrgs`, presence-filtered). The
 * snapshot hook re-hydrates on either identity slot, so a join arriving
 * over the wire updates the row without a reload.
 */
function consumedOrgs(snapshot: IdentitySnapshot | null, backendId: string): Org[] {
  if (!snapshot) return [];
  const orgs: Org[] = [];
  for (const [orgId, boundBackendId] of getOrgBackendBindings()) {
    if (boundBackendId !== backendId) continue;
    const org = snapshot.orgs.get(orgId);
    if (org) orgs.push(org);
  }
  return orgs;
}
