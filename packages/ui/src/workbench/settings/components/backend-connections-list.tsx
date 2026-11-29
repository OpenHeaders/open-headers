/**
 * "Synced with" — band 2 of the Sync page (the Backup and Sync UX plan
 * §5.2): one row per `OH.backends` record, the place first, the state
 * second, the address as the tertiary line. The row's ⋯ carries
 * Connect / Disconnect, Edit and Remove; Re-pair stays inline as the
 * one primary gesture a broken wire needs; Auto-connect stays a
 * checkbox.
 *
 * Life of a record: Sign in to a server… opens the row in progress
 * after the rows (`backend-draft-row.tsx`), and the record exists only
 * once its sign-in landed. Connect desktop app creates its record
 * disabled, pairs over native messaging first and opens the wizard
 * (`backend-wizard.tsx`) only as its fallback
 * (`use-connect-desktop-app.ts`); the row's Edit reopens the same wizard
 * on the place. **Connect is the probe gate** — off→on verifies
 * reachability + auth and hard-aborts without committing on failure, so
 * nothing connects until the probe passes; an enabled record's wizard
 * goes disable-first.
 *
 * Remove delegates to `backend-remove-flow.tsx`: a plain confirm for
 * records with no consumed Orgs, the Keep-local-copies / Discard outcome
 * dialog for bound records.
 */

import { CloseOutlined, MoreOutlined } from '@ant-design/icons';
import { Button, Checkbox, Dropdown, theme } from 'antd';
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
import type { BackendConnection, Org } from '@openheaders/core/types';
import { backendAddressText, backendPlace, useBackends } from '../../../shared/backend';
import { getCurrentHost, type Host, viewerHostKind } from '../../../shared/host-vocabulary';
import { useBackendIdentityChanges } from '../../../shared/hooks/useBackendIdentityChanges';
import { useBackendOrgConflicts } from '../../../shared/hooks/useBackendOrgConflicts';
import { useIdentitySnapshot } from '../../../shared/hooks/useIdentitySnapshot';
import { deriveBackendMode } from '../schema/backend';
import { BackendDraftRow } from './backend-draft-row';
import { BackendIcon, backendModeIcon } from './backend-icons';
import { backendDisplayLabel } from './backend-record-context';
import { useBackendRemove } from './backend-remove-flow';
import {
  beginRow,
  dismissRowLanding,
  endRow,
  type RowLanding,
  setRowSurfaceMounted,
  useRowInProgress,
} from './backend-row-in-progress';
import { BackendRowStatusDot } from './backend-row-status-dot';
import { LandedStrip } from './backend-row-strip';
import { BackendWizard, type BackendWizardTarget } from './backend-wizard';
import { PairPopover } from './pair-popover';
import { PaneSection } from './pane-chrome';
import { type BackendEnableSwitchHandle, useBackendEnableSwitch } from './use-backend-enable-switch';
import { useBackendRegistryWrite } from './use-backend-registry-write';
import { BACKEND_ROW_STATUS_LABEL, useBackendRowStatus } from './use-backend-row-status';
import { useConnectDesktopApp } from './use-connect-desktop-app';

export const BackendConnectionsList: React.FC<{ host: Host }> = ({ host }) => {
  const { token } = theme.useToken();
  const t = useT();
  const backends = useBackends();
  const orgConflicts = useBackendOrgConflicts();
  const identityChanges = useBackendIdentityChanges();
  const identity = useIdentitySnapshot();
  const enableSwitch = useBackendEnableSwitch();
  const [wizard, setWizard] = useState<BackendWizardTarget | null>(null);
  const { row, pendingRecordId, landings } = useRowInProgress();
  const listRef = useRef<HTMLDivElement>(null);
  // The desktop-app verb exists where the desktop app is a place to join
  // — a browser viewer; the desktop app IS the desktop app.
  const offersDesktopApp = viewerHostKind(host) === 'browser';
  const desktopApp = useConnectDesktopApp(enableSwitch, setWizard);
  // A record being added is the verb's, not the list's yet: the wizard
  // holds it (a cancel removes it), the desktop handoff does (paired,
  // then enabled), or the row in progress does until its join settled.
  // It joins the rows once it is connected or the wizard finishes
  // without connecting — never as an "Off" row behind a modal.
  const addingId = wizard?.mode === 'add' ? wizard.recordId : desktopApp.pendingRecordId;
  const rows = backends.filter((record) => record.id !== addingId && record.id !== pendingRecordId);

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

  return (
    <PaneSection title={t('workbench.settings.backendPane.connections.title')}>
      {(rows.length > 0 || row !== null) && (
        <div ref={listRef} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
          {rows.map((record) => (
            <ConnectionRow
              key={record.id}
              record={record}
              orgConflicts={orgConflicts.filter((c) => c.backendId === record.id)}
              identityChange={identityChanges.find((c) => c.backendId === record.id) ?? null}
              landing={landings.find((landing) => landing.backendId === record.id && landing.joined) ?? null}
              enableSwitch={enableSwitch}
              onEdit={(place) => setWizard({ recordId: record.id, mode: 'edit', place })}
              onRemoved={() => {
                setWizard(null);
                dismissRowLanding(record.id);
              }}
            />
          ))}
          {row !== null && (
            <BackendDraftRow
              row={row}
              host={host}
              placeOf={placeOf}
              onShowRow={showRow}
              onConnectDesktopApp={() => {
                endRow();
                void desktopApp.connect();
              }}
            />
          )}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {offersDesktopApp && (
          <Button
            size="small"
            loading={desktopApp.busy}
            disabled={row !== null}
            onClick={() => void desktopApp.connect()}
          >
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
      {wizard && <BackendWizard target={wizard} enableSwitch={enableSwitch} onClose={() => setWizard(null)} />}
      {enableSwitch.overlayElement}
    </PaneSection>
  );
};

const ConnectionRow: React.FC<{
  record: BackendConnection;
  orgConflicts: BackendOrgConflict[];
  identityChange: BackendIdentityChange | null;
  /** The row landed a moment ago and has not been dismissed: its strip says what joining brought. */
  landing: RowLanding | null;
  enableSwitch: BackendEnableSwitchHandle;
  onEdit: (place: string) => void;
  onRemoved: () => void;
}> = ({ record, orgConflicts, identityChange, landing, enableSwitch, onEdit, onRemoved }) => {
  const { token } = theme.useToken();
  const t = useT();
  const host = getCurrentHost();
  const { status, detail } = useBackendRowStatus(record);
  const identity = useIdentitySnapshot();
  const orgs = consumedOrgs(identity, record.id);
  const write = useBackendRegistryWrite();

  // Dialog titles and toasts keep the record's own name (label, else
  // its address); the row itself names the place.
  const label = backendDisplayLabel(record);
  const place = backendPlace(
    host,
    record,
    orgs.map((org) => org.name),
  );
  const placeText = place.name ?? t('workbench.settings.backendPane.connections.place.desktopApp');
  const icon = backendModeIcon(deriveBackendMode(host, { ...record, enabled: true }));
  const removal = useBackendRemove(record, label, orgs, onRemoved);

  const patch = (next: BackendConnectionPatch): void => {
    void write(() => updateBackend(record.id, next));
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
        <BackendRowStatusDot status={status} detail={detail} />
        <span style={{ flex: 'none', display: 'inline-flex' }} aria-hidden>
          <BackendIcon kind={icon} size={24} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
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
              {t(BACKEND_ROW_STATUS_LABEL[status])}
            </span>
          </div>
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
          <PairPopover
            url={record.url}
            onPaired={(next) => patch({ authToken: next })}
            buttonLabel={t('workbench.settings.backendPane.connections.repair')}
            buttonType="primary"
          />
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
                key: 'edit',
                label: t('workbench.settings.backendPane.connections.menu.edit'),
                onClick: () => onEdit(placeText),
              },
              { type: 'divider' },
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
      {landing && <LandedStrip record={record} landing={landing} placeText={placeText} />}
      {removal.element}
    </div>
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
