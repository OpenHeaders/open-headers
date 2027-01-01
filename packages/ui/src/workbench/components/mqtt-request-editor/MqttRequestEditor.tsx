/**
 * MqttRequestEditor — tab body for one MqttRequest entity; the
 * ORCHESTRATOR over the editor's modules, one concern per file:
 *
 *   - `useMqttSessionPlane` — Connect/Disconnect on the
 *     `executeMqttRequest` channel (node hosts + `mqttPageSession`
 *     page-realm surfaces, honesty gates included), the live session
 *     feed, publish + live Subscribe riders, Save Response.
 *   - `useMqttComposeAids` — the AsyncAPI specLink census and its
 *     compose aids (example picker, channel browser).
 *   - `useMqttSavedSelection` — the Saved-messages selection plane:
 *     the compose is the selected row's editor and user edits write
 *     through to it (the bound draft setter every tab rides).
 *   - `MqttTargetRow` — version + scheme + URL header title (the
 *     version knob locks while a session is in flight).
 *   - `mqtt-tab-items.tsx` — the tab catalog with its live labels off
 *     the two unsaved readings (`mqtt-section-unsaved.ts` per tab,
 *     `mqtt-settings-unsaved.ts` per knob), both slices of the same
 *     projection the dirty fingerprint reads.
 *   - `MqttMessageTab` (compose bar + collapsible Saved-messages
 *     rail) / `MqttTopicsTab` / `MqttAuthTab` / `MqttLastWillTab` /
 *     `MqttSpecTab` / `MqttSettingsTab` — the compose tabs (Docs and
 *     the CONNECT user-properties grid ride shared components inline).
 *   - `compose.ts` — ENCODING→language map, scheme surgery, the
 *     compose publish wire.
 *
 * This file keeps what genuinely spans them: the draft + derived-dirty
 * reprime + prefill hand-off, the ⌘/Ctrl+Enter chord plane, the editor
 * shell/save, the header (target row + Connect/Disconnect morph), the
 * compose/session Allotment split with the always-attached session
 * pane.
 *
 * 3.1.1 renders every 5.0-only surface disabled-honest (the encode-
 * strict codec law surfaced at the editor). Dirty derives from
 * form-vs-canonical equality via `useReprime` (never setDirty); saves
 * flow through the RequestsContext's `updateMqttRequest`.
 *
 * The editor takes the LIVE entity — `MqttRequestEditorTab` resolves
 * the tab's uid and renders the not-found panel in its place when the
 * request is gone — so every hook here runs on every render.
 */

import { CaretRightOutlined, ReloadOutlined } from '@ant-design/icons';
import { resolveExecutionPlacePreference } from '@openheaders/core/execution-place';
import { collectMqttTemplateGroups } from '@openheaders/core/live';
import { MQTT_REQUEST_ENTITY_TYPE } from '@openheaders/core/sync';
import type { MqttRequest as MqttRequestEntity } from '@openheaders/core/types';
import { ShortcutHintTitle, ShortcutKbd } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider } from '@openheaders/ui/shared/awareness';
import { handedItemOf, useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import { stableStringify } from '@openheaders/ui/shared/forms';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { isMac } from '@openheaders/ui/shared/platform';
import { Allotment } from 'allotment';
import { App, Button, ConfigProvider, Tabs, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import DocsTab from '../request-editor/DocsTab';
import KeyValueTable from '../request-editor/KeyValueTable';
import ScriptsTab from '../request-editor/ScriptsTab';
import { ResponseLeafProvider } from '../../hooks/ResponseLeafContext';
import ScriptsTabTag from '../request-editor/ScriptsTabTag';
import { ancestorScriptLevels } from '../request-container/ancestry';
import type { OpenContainerScripts } from '../script-editor/AncestorScriptsLine';
import { scriptSlotValuesOf, withScriptSlot } from '../script-editor/script-slots';
import ExecutionPlaceControl from '../../execution-place/ExecutionPlaceControl';
import { useOwnExecutionPlace } from '../../execution-place/local-place';
import { PlaceRequiredHint } from '../../execution-place/PlaceRequiredHint';
import { sendOfferedAt } from '../../offers/send-offers';
import { useSettingValue } from '../../settings/hooks';
import EditorHeader from '../shell/EditorHeader';
import { composePublishWire } from './compose';
import {
  buildMqttRequestUpdates,
  canonicalMqttRequestProjection,
  draftFromMqttRequest,
  type MqttDraft,
  mqttDraftEntity,
  payloadEncodingError,
  propertiesToDraft,
} from './draft';
import { unsavedMessageProperties, unsavedTopicOptionsByRow } from './mqtt-gear-unsaved';
import { subscribeMqttPrefill } from './mqtt-prefill-bus';
import { unsavedMqttSections } from './mqtt-section-unsaved';
import { mqttUnresolvedSections } from './mqtt-section-unresolved';
import { anyOwnMqttSetting, unsavedMqttSettingKeys } from './mqtt-settings-unsaved';
import { buildMqttTabItems } from './mqtt-tab-items';
import { findRequestAncestry, resolveInheritedAuthFor, settingsChainOf } from '../request-container/ancestry';
import {
  type InheritedSettingsView,
  inheritedSettingsViewFor,
  NO_INHERITED_SETTINGS,
} from '../shared/inherited-settings/inherited-settings';
import MqttAuthTab from './MqttAuthTab';
import MqttLastWillTab from './MqttLastWillTab';
import MqttMessageTab from './MqttMessageTab';
import MqttSessionPane from './MqttSessionPane';
import MqttSettingsTab from './MqttSettingsTab';
import MqttSpecTab from './MqttSpecTab';
import SessionLock from '../shared/SessionLock';
import { useUnresolvedTemplateGroups } from '../shared/unresolved-template-groups';
import { useUnsavedWork } from '../shared/use-unsaved-work';
import { type AutoSuggestionContextValue, SuggestionContextProvider } from '../template-input';
import MqttTargetRow from './MqttTargetRow';
import VersionGateLine from './VersionGateLine';
import MqttTopicsTab from './MqttTopicsTab';
import { useMqttComposeAids } from './useMqttComposeAids';
import { useMqttSavedSelection } from './useMqttSavedSelection';
import { useMqttSessionPlane } from './useMqttSessionPlane';

const { Text } = Typography;

const CONNECT_SHORTCUT = isMac ? '⌘↵' : 'Ctrl+Enter';

export interface MqttRequestEditorProps {
  /** The live request — resolved by the tab; the editor never renders without one. */
  entity: MqttRequestEntity;
  workspaceId: string | null;
  /** "Save Response" landed — open the minted example's viewer tab. */
  onOpenMqttResponseExample?: (uid: string, name: string, mqttRequestUid: string) => void;
  /** Opens a container's Authorization section — the Auth tab's
   *  "Edit in …" opener under Inherit. */
  onOpenContainerAuth?: (kind: 'collection' | 'folder', uid: string, name: string) => void;
  /** Opens a container's Scripts section — the Scripts tab's "Runs
   *  after …" level links. */
  onOpenContainerScripts?: OpenContainerScripts;
  /** Opens a container's Settings section — the Settings rows'
   *  "Inherited from … · Edit in parent" line. */
  onOpenContainerSettings?: (kind: 'collection' | 'folder', uid: string, name: string) => void;
  /** Open the Package Library tab (the Scripts tab's Packages popover footer). */
  onOpenPackageLibrary?: () => void;
  /** Whether the person may make a spec — the Spec tab's import and the spec made there. */
  mayCreateSpec: boolean;
  /** Whether the person may save a response as an example — the session pane's Save Response. */
  maySaveResponse: boolean;
  /** What the workspace's server answers the person for a send — read only where the session opens at it. */
  maySendAtServer: boolean;
  /** Handed in while no collection holds the request: Save hands the
   *  request over as the form stands, to be given a place. */
  onSaveUnsaved?: (request: MqttRequestEntity) => void;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

const MqttRequestEditor: React.FC<MqttRequestEditorProps> = ({
  entity,
  workspaceId,
  onOpenMqttResponseExample,
  onOpenContainerAuth,
  onOpenContainerScripts,
  onOpenContainerSettings,
  onOpenPackageLibrary,
  mayCreateSpec,
  maySaveResponse,
  maySendAtServer,
  onSaveUnsaved,
  onDirtyChange,
  registerSaveRef,
}) => {
  const { token } = theme.useToken();
  const { message: toast } = App.useApp();
  const t = useT();
  const { collections, collectionTrees, folders, updateMqttRequest } = useRequests();
  const unsaved = onSaveUnsaved !== undefined;

  const [draft, rawSetDraft] = useState<MqttDraft>(() => draftFromMqttRequest(entity));

  // What Inherit resolves to, and from which level — read off the
  // trees (the containment projection), never a stored path. The
  // ancestry itself feeds the Auth tab's Inherited group.
  const ancestry = useMemo(
    () => findRequestAncestry(collectionTrees, collections, folders, entity.uid),
    [entity.uid, collectionTrees, collections, folders],
  );
  const inheritedAuth = useMemo(
    () => resolveInheritedAuthFor(ancestry, draft.auth.type === 'inherit' ? draft.auth : {}, draft.url),
    [ancestry, draft.auth, draft.url],
  );
  // The ancestor levels whose slots run ahead of this request's, per
  // kind — the Scripts tab's "Runs after …" line.
  const ancestorScripts = useMemo(() => ancestorScriptLevels(ancestry), [ancestry]);
  // The Settings tab's ancestor plane — the chain's knobs as the rows'
  // placeholders (a switch's effective state) with their source line,
  // off the same tree-read ancestry; the session plane reads the
  // effective verification off it too. Explicit wins on the plane.
  const inheritedSettings = useMemo<InheritedSettingsView>(
    () =>
      ancestry
        ? inheritedSettingsViewFor('mqtt', settingsChainOf(ancestry), 'request', onOpenContainerSettings)
        : { ...NO_INHERITED_SETTINGS, onOpenSource: onOpenContainerSettings },
    [ancestry, onOpenContainerSettings],
  );
  // The variable plane's scope — every TemplateInput and Monaco buffer
  // below classifies `{{collection.X}}` against the owning collection
  // (the executor resolves it through the same tree index); without
  // the provider the fields paint a resolvable reference red.
  const suggestionContext = useMemo<AutoSuggestionContextValue>(
    () => ({ collectionId: ancestry?.collection.uid, request: true }),
    [ancestry],
  );
  const [activeTab, setActiveTab] = useState('message');

  // Saved-messages selection plane: the compose is the selected row's
  // editor. Every USER edit below rides the bound setter (compose
  // edits write through to the selected row); sync repopulates stay
  // RAW — reprime must never fabricate edits.
  const savedSelection = useMqttSavedSelection(draft, rawSetDraft);
  const setDraft = savedSelection.setBoundDraft;

  // Structural projection of the draft — ONE projection feeds the
  // dirty fingerprint AND every per-knob / per-section unsaved
  // comparison below, so they can never disagree.
  const draftUpdates = useMemo(() => buildMqttRequestUpdates(draft), [draft]);
  const formFingerprint = useMemo(() => stableStringify(draftUpdates), [draftUpdates]);
  // The resolvability reading — the core scan over the same projection
  // (the executor's field list under the version lens), one resolver
  // pass per keystroke; it feeds the tab dots, the target row's error
  // status and the lifecycle flag the footer pill and the Variable
  // Scope panel read.
  const templateGroups = useMemo(() => collectMqttTemplateGroups(draftUpdates), [draftUpdates]);
  const { unresolvedGroups, hasUnresolvedRefs, hasNoValueRefs, noValueInRun } = useUnresolvedTemplateGroups(
    templateGroups,
    ancestry?.collection.uid,
  );

  // Last-primed entity — the saved side of every unsaved comparison
  // (per-knob settings dots, per-section tab tones). Advances on every
  // prime, so the salmon tones clear the moment a save echoes back;
  // null before the first prime reads all-clean.
  const [savedEntity, setSavedEntity] = useState<MqttRequestEntity | null>(null);

  const reprime = useReprime({
    liveEntity: entity,
    scope: { entityType: MQTT_REQUEST_ENTITY_TYPE, entityId: entity.uid },
    enabled: true,
    formFingerprint,
    signature: (e: MqttRequestEntity) => stableStringify(canonicalMqttRequestProjection(e)),
    populate: (e: MqttRequestEntity) => rawSetDraft(draftFromMqttRequest(e)),
    onPrimed: setSavedEntity,
    handed: handedItemOf(MQTT_REQUEST_ENTITY_TYPE),
  });
  const { isDirty, nothingTyped } = useUnsavedWork(unsaved, entity.name, reprime.isDirty);

  // Saved side of the unsaved comparisons, in the same projection as
  // `draftUpdates`; the two readings the tab labels and the Settings
  // rows wear.
  const savedUpdates = useMemo(
    () => (savedEntity ? canonicalMqttRequestProjection(savedEntity) : null),
    [savedEntity],
  );
  const unsavedSettings = useMemo(
    () => (savedUpdates ? unsavedMqttSettingKeys(draftUpdates, savedUpdates) : undefined),
    [draftUpdates, savedUpdates],
  );
  const unsavedSections = useMemo(
    () => (savedUpdates ? unsavedMqttSections(draftUpdates, savedUpdates) : undefined),
    [draftUpdates, savedUpdates],
  );
  // The three gear popovers' per-knob readings (the Message bar's and
  // the Last Will bar's properties, the Topics rows' options), on the
  // same projection as the two readings above.
  const unsavedGears = useMemo(
    () =>
      savedUpdates
        ? {
            publish: unsavedMessageProperties(draftUpdates.publishProperties, savedUpdates.publishProperties),
            will: unsavedMessageProperties(draftUpdates.lastWill?.properties, savedUpdates.lastWill?.properties),
            topics: unsavedTopicOptionsByRow(draftUpdates.topics, savedUpdates.topics),
          }
        : undefined,
    [draftUpdates, savedUpdates],
  );
  // The request's own place on this device — kept at once by the place
  // button and the Settings tab's Runs on row, no part of the draft.
  const place = useOwnExecutionPlace(workspaceId, entity.uid);
  const tabItems = useMemo(
    () =>
      buildMqttTabItems({
        draft,
        t,
        unsaved: unsavedSections,
        unresolved: mqttUnresolvedSections(unresolvedGroups),
        unsavedSettings,
        ownSettings: anyOwnMqttSetting(draftUpdates) || place.own !== undefined,
        scriptsExtra: <ScriptsTabTag workspaceId={workspaceId} collectionUid={ancestry?.collection.uid} />,
      }),
    [
      draft,
      t,
      unsavedSections,
      unresolvedGroups,
      unsavedSettings,
      draftUpdates,
      place.own,
      workspaceId,
      ancestry?.collection.uid,
    ],
  );

  const v5 = draft.protocolVersion === '5.0';
  // The gear popovers' way out on 3.1.1 — flips the target row's
  // version, so every 5.0 surface wakes at once.
  const switchToV5 = useCallback(() => setDraft((d) => ({ ...d, protocolVersion: '5.0' })), [setDraft]);

  // "Open in Request" prefill — a saved example's captured request
  // block lands as unsaved draft edits (the gRPC prefill flow; the
  // version knob rides along as the capture's fact).
  useEffect(() => {
    return subscribeMqttPrefill(entity.uid, (captured) => {
      setDraft((d) => ({
        ...d,
        url: captured.url,
        protocolVersion: captured.protocolVersion,
        topic: captured.topic,
        payload: captured.payload,
        payloadFormat: captured.payloadFormat,
        qos: captured.qos,
        retain: captured.retain,
        publishProperties: propertiesToDraft(captured.publishProperties),
        topics: captured.topics.map((row) => ({ ...row })),
        clientId: captured.clientId ?? '',
        sslVerification: captured.sslVerification,
        timeoutMs: captured.timeoutMs,
      }));
    });
  }, [entity.uid, setDraft]);

  // ── Session plane + compose aids ─────────────────────────────────
  // The request's own place is this device's pick (the HTTP editor's twin).
  const globalPlace = useSettingValue('requests.executionPlace');
  const session = useMqttSessionPlane({
    preference: resolveExecutionPlacePreference(place.own, globalPlace),
    entity,
    draft,
    inherited: inheritedSettings,
    workspaceId,
    v5,
    onOpenMqttResponseExample,
    maySaveResponse,
    maySendAtServer,
  });
  // A session the workspace's server would refuse the person is not
  // offered: no Connect, and no other road into it.
  const maySend = sendOfferedAt(session.executionPlace, maySendAtServer);
  const onExampleApplied = useCallback(() => setActiveTab('message'), []);
  const aids = useMqttComposeAids({ specLink: draft.specLink, workspaceId, setDraft, onApplied: onExampleApplied });

  const encodingError = payloadEncodingError(draft.payload, draft.payloadFormat);

  // Live subscribed-topics count for the session pane's summary
  // affordance — SUBACK-granted rows plus live toggles, the honest
  // live state (never the draft's switch positions).
  const subscribedTopicsCount = useMemo(() => {
    let count = 0;
    for (const mark of session.liveSubs.values()) if (mark.subscribed) count++;
    return count;
  }, [session.liveSubs]);
  const handleShowTopics = useCallback(() => setActiveTab('topics'), []);

  // ⌘/Ctrl+Enter connects from anywhere in the editor — the same gate
  // as the Connect button, and the same MORPH: while the session is
  // in flight the chord disconnects. ⌘/Ctrl+Shift+Enter publishes the
  // compose — a dead key outside an open session or on a malformed
  // payload. Capture phase so the chords win inside Monaco too. Where
  // no session is offered the chord stays the focused field's own.
  const handleEditorKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== 'Enter') return;
      if (e.shiftKey) {
        if (!session.sessionOpen || encodingError !== null) return;
        e.preventDefault();
        e.stopPropagation();
        void session.handlePublish(composePublishWire(draft));
        return;
      }
      if (!maySend) return;
      e.preventDefault();
      e.stopPropagation();
      if (session.inFlight) {
        session.handleDisconnect();
        return;
      }
      if (session.connectDisabledReason !== null) return;
      void session.handleConnect();
    },
    [session, encodingError, draft, maySend],
  );

  // ── Save ─────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (onSaveUnsaved !== undefined) {
      onSaveUnsaved(mqttDraftEntity(entity, draft));
      return;
    }
    if (!isDirty) return;
    const result = await updateMqttRequest(entity.uid, buildMqttRequestUpdates(draft));
    if (result.ok) return;
    if (result.reason === 'not-found') {
      toast.error(t('workbench.editors.mqtt.toast.deletedOtherTab'));
    } else {
      toast.error(
        result.message
          ? t('workbench.editors.mqtt.toast.updateFailedDetail', { message: result.message })
          : t('workbench.editors.mqtt.toast.updateFailed'),
      );
    }
  }, [entity, isDirty, draft, onSaveUnsaved, updateMqttRequest, toast, t]);

  const handleSaveSync = useCallback(() => {
    void handleSave();
  }, [handleSave]);

  const shell = useEditorShell({
    entityType: MQTT_REQUEST_ENTITY_TYPE,
    entityId: unsaved ? null : entity.uid,
    isDirty,
    nothingTyped,
    isUnresolved: hasUnresolvedRefs,
    hasNoValue: hasNoValueRefs,
    noValueInRun,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });
  const [placeOpen, setPlaceOpen] = useState(false);

  // Header consolidates the full target row (the WS editor's
  // discipline): version + scheme + URL in the title slot, Connect in
  // the actions slot next to the standardized Save. Where a session
  // cannot run, Connect stays a visible DISABLED affordance with the
  // honest gate copy — never a hidden button.
  // The target row and the Connect-time tabs freeze while the session
  // is in flight — their values were snapshotted at Connect (topics
  // stay live: subscriptions ride the open session).
  const headerTitle = (
    <SessionLock locked={session.inFlight}>
      <MqttTargetRow draft={draft} setDraft={setDraft} inFlight={session.inFlight} />
    </SessionLock>
  );

  // Connect morphs while the session is in flight — the Invoke→Stop
  // treatment verbatim: solid on the darkened error token with the
  // square stop glyph; Connect carries the caret the Invoke button
  // wears. The label stays HONEST across the phases: Cancel while the
  // attempt is still connecting, Disconnect once the session is
  // actually open — and between auto-reconnect attempts, where a
  // session is being resumed (all close the same send).
  const inFlightLabel =
    session.sessionOpen || session.reconnecting
      ? t('workbench.editors.mqtt.connect.disconnect')
      : t('workbench.editors.mqtt.connect.cancel');
  const placeBlocked = session.executionPlace.state !== 'ready';
  const primaryAction = session.inFlight ? (
    <>
      {session.reconnecting ? (
        <Tooltip placement="bottom" title={t('workbench.editors.mqtt.connect.reconnectNowHint')}>
          <Button
            size="small"
            icon={<ReloadOutlined />}
            onClick={session.handleReconnectNow}
            style={{ fontSize: 11 }}
            data-testid="mqtt-reconnect-now-button"
          >
            {t('workbench.editors.mqtt.connect.reconnectNow')}
          </Button>
        </Tooltip>
      ) : null}
      <Tooltip
        placement="bottom"
        title={<ShortcutHintTitle label={CONNECT_SHORTCUT}>{inFlightLabel}</ShortcutHintTitle>}
      >
        <ConfigProvider theme={{ token: { colorError: token.colorErrorActive } }}>
          <Button
            size="small"
            type="primary"
            danger
            icon={
              <span
                aria-hidden="true"
                style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: 'currentcolor' }}
              />
            }
            onClick={session.handleDisconnect}
            style={{ fontSize: 11 }}
            data-testid="mqtt-connect-button"
          >
            {inFlightLabel}
          </Button>
        </ConfigProvider>
      </Tooltip>
    </>
  ) : (
    <PlaceRequiredHint
      active={placeBlocked}
      resolution={session.executionPlace}
      reason={session.connectDisabledReason ?? ''}
      onChoose={() => setPlaceOpen(true)}
    >
      <Tooltip
        placement="bottom"
        title={
          placeBlocked ? null : (session.connectDisabledReason ?? (
            <ShortcutHintTitle label={CONNECT_SHORTCUT}>{t('workbench.editors.mqtt.connect.label')}</ShortcutHintTitle>
          ))
        }
      >
        <span style={{ display: 'inline-flex' }}>
          <Button
            size="small"
            type="primary"
            icon={<CaretRightOutlined />}
            disabled={session.connectDisabledReason !== null}
            onClick={() => void session.handleConnect()}
            style={{ fontSize: 11 }}
            data-testid="mqtt-connect-button"
          >
            {t('workbench.editors.mqtt.connect.label')}
          </Button>
        </span>
      </Tooltip>
    </PlaceRequiredHint>
  );

  const headerActions = maySend ? primaryAction : undefined;
  const headerTrailing = (
    <ExecutionPlaceControl
      resolution={session.executionPlace}
      roster={session.executionPlace.roster}
      preference={place.own ?? 'auto'}
      onPick={(role) => place.pick(role ?? undefined)}
      open={placeOpen}
      onOpenChange={setPlaceOpen}
    />
  );

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <SuggestionContextProvider value={suggestionContext}>
        {/* tabIndex -1: clicks on non-focusable space inside the editor
          keep focus within so the ⌘/Ctrl+Enter chord always reaches the
          capture handler. */}
        <div
          tabIndex={-1}
          onKeyDownCapture={handleEditorKeyDown}
          style={{
            display: 'flex',
            flexDirection: 'column',
            background: token.colorBgContainer,
            height: '100%',
            outline: 'none',
          }}
        >
          <EditorHeader
            title={headerTitle}
            actions={headerActions}
            trailing={headerTrailing}
            shell={shell.headerProps}
          />

          {/* Compose / session split — the WS editor's stacked Allotment
            discipline: the sash bounds the compose surface, and the
            session pane is always attached (empty-state hint before the
            first connect). */}
          <div style={{ flex: 1, minHeight: 0 }}>
            <Allotment vertical proportionalLayout separator>
              <Allotment.Pane minSize={220} preferredSize="55%">
                <div style={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ padding: '0 12px' }}>
                    {/* Every label reserves its hover-revealed (i) slot, so
                      antd's 32px gutter on top reads as dead space; half
                      of it keeps the bar compact without the slot. */}
                    <ConfigProvider theme={{ components: { Tabs: { horizontalItemGutter: 16 } } }}>
                      <Tabs
                        activeKey={activeTab}
                        onChange={setActiveTab}
                        size="small"
                        tabBarStyle={{ marginBottom: 0 }}
                        items={tabItems}
                      />
                    </ConfigProvider>
                  </div>
                  <div
                    style={{
                      flex: 1,
                      overflow: 'auto',
                      overscrollBehavior: 'none',
                      padding: '0 12px',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <div style={{ padding: '10px 0', flex: '1 0 auto', display: 'flex', flexDirection: 'column' }}>
                      {activeTab === 'docs' && (
                        <DocsTab
                          value={draft.description}
                          onChange={(description) => setDraft((d) => ({ ...d, description }))}
                        />
                      )}
                      {activeTab === 'message' && (
                        <MqttMessageTab
                          draft={draft}
                          setDraft={setDraft}
                          v5={v5}
                          sessionOpen={session.sessionOpen}
                          encodingError={encodingError}
                          selectedSavedUid={savedSelection.selectedSavedUid}
                          onSelectSavedMessage={savedSelection.selectSavedMessage}
                          aids={aids}
                          onPublish={(message) => void session.handlePublish(message)}
                          unsavedProperties={unsavedGears?.publish}
                          onSwitchToV5={switchToV5}
                        />
                      )}
                      {activeTab === 'topics' && (
                        <MqttTopicsTab
                          rows={draft.topics}
                          onChange={(topics) => setDraft((d) => ({ ...d, topics }))}
                          v5={v5}
                          sessionOpen={session.sessionOpen}
                          liveSubs={session.liveSubs}
                          onLiveToggle={(row, subscribe) => void session.handleLiveSubscriptionToggle(row, subscribe)}
                          unsavedOptions={unsavedGears?.topics}
                          onSwitchToV5={switchToV5}
                        />
                      )}
                      <SessionLock locked={session.inFlight}>
                      {activeTab === 'auth' && (
                        <MqttAuthTab
                          auth={draft.auth}
                          inheritedFrom={inheritedAuth}
                          ancestry={ancestry}
                          url={draft.url}
                          onOpenContainerAuth={onOpenContainerAuth}
                          onChange={(auth) => setDraft((d) => ({ ...d, auth }))}
                        />
                      )}
                      {activeTab === 'properties' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="mqtt-user-props">
                          {/* On 3.1.1 the gears' gate line leads the tab too —
                            why the grid is inert and the switch out — and the
                            dimmed grid wears the not-allowed cursor (the inner
                            box drops pointer events, so the cursor lives on the
                            outer one). */}
                          {!v5 && <VersionGateLine onSwitchToV5={switchToV5} testId="mqtt-user-props-v5-gate" />}
                          <div style={v5 ? undefined : { cursor: 'not-allowed' }}>
                            <div style={v5 ? undefined : { opacity: 0.55, pointerEvents: 'none' }} aria-disabled={!v5}>
                            <KeyValueTable
                              rows={draft.userProperties}
                              onChange={(userProperties) => setDraft((d) => ({ ...d, userProperties }))}
                              keyPlaceholder={t('workbench.editors.mqtt.userProps.keyPlaceholder')}
                              valuePlaceholder={t('workbench.editors.mqtt.userProps.valuePlaceholder')}
                            />
                            </div>
                          </div>
                        </div>
                      )}
                      {activeTab === 'lastwill' && (
                        <MqttLastWillTab
                          draft={draft}
                          setDraft={setDraft}
                          v5={v5}
                          unsavedProperties={unsavedGears?.will}
                          onSwitchToV5={switchToV5}
                        />
                      )}
                      </SessionLock>
                      {activeTab === 'spec' && (
                        <MqttSpecTab
                          aids={aids}
                          workspaceId={workspaceId}
                          mayCreateSpec={mayCreateSpec}
                          onLinkSpec={(specUid) => setDraft((d) => ({ ...d, specLink: { specUid } }))}
                          onUnlinkSpec={() => setDraft((d) => ({ ...d, specLink: undefined }))}
                        />
                      )}
                      {/* The session's hooks — edited live: a saved slot
                        takes effect on the NEXT Connect (the chain composes
                        at the dial), so the tab never locks. */}
                      {activeTab === 'scripts' && (
                        <ScriptsTab
                          scope="request"
                          requestKind="mqtt"
                          scripts={scriptSlotValuesOf(draft)}
                          onScriptChange={(kind, value) => setDraft((d) => withScriptSlot(d, kind, value))}
                          workspaceId={workspaceId}
                          onOpenPackageLibrary={onOpenPackageLibrary}
                          ancestorScripts={ancestorScripts}
                          onOpenContainerScripts={onOpenContainerScripts}
                          unsaved={unsavedSections?.scripts}
                        />
                      )}
                      {activeTab === 'settings' && (
                        <SessionLock locked={session.inFlight}>
                          <MqttSettingsTab
                            draft={draft}
                            setDraft={setDraft}
                            place={place}
                            v5={v5}
                            inherited={inheritedSettings}
                            unsaved={unsavedSettings}
                          />
                        </SessionLock>
                      )}
                    </div>
                  </div>
                </div>
              </Allotment.Pane>
              <Allotment.Pane minSize={120}>
                {session.live !== null || session.snapshot !== null ? (
                  <ResponseLeafProvider workspaceId={workspaceId} collectionUid={ancestry?.collection.uid}>
                    <MqttSessionPane
                      live={session.live}
                      publishing={session.publishing}
                      publishFailures={session.publishFailures}
                      snapshot={session.snapshot}
                      timing={session.timing}
                      protocolVersion={draft.protocolVersion}
                      hostNotice={session.hostNotice}
                      onClear={session.handleClearSession}
                      subscribedTopicsCount={subscribedTopicsCount}
                      onShowTopics={handleShowTopics}
                      {...(maySend ? { onReconnect: () => void session.handleConnect() } : {})}
                      {...(session.canSaveResponse ? { onSaveResponse: () => void session.handleSaveResponse() } : {})}
                    />
                  </ResponseLeafProvider>
                ) : (
                  // Always-attached response pane before the first
                  // session — the gRPC empty-state posture verbatim:
                  // Response title row, centered caret + hint + the
                  // Connect chord.
                  <div
                    style={{
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      minHeight: 0,
                      background: token.colorBgContainer,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '6px 12px',
                        borderBottom: `1px solid ${token.colorBorderSecondary}`,
                      }}
                    >
                      <Text strong style={{ fontSize: 12 }}>
                        {t('workbench.editors.mqtt.session.emptyTitle')}
                      </Text>
                    </div>
                    <div
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        minHeight: 0,
                        padding: 24,
                        textAlign: 'center',
                      }}
                      data-testid="mqtt-session-empty"
                    >
                      <CaretRightOutlined style={{ fontSize: 20, color: token.colorTextQuaternary }} />
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {t('workbench.editors.mqtt.session.emptyHint')}
                      </Text>
                      <ShortcutKbd label={CONNECT_SHORTCUT} surface="page" size={22} />
                    </div>
                  </div>
                )}
              </Allotment.Pane>
            </Allotment>
          </div>

        </div>
      </SuggestionContextProvider>
    </EntityScopeProvider>
  );
};

export default MqttRequestEditor;
