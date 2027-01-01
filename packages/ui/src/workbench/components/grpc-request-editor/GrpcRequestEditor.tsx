/**
 * GrpcRequestEditor — tab body for one GrpcRequest entity; the
 * ORCHESTRATOR over the editor's modules, one concern per file:
 *
 *   - `useGrpcSpecBinding` — protobuf specs, the ids-only specLink
 *     resolved live, method derivation + the manual refresh nonce.
 *   - `useGrpcDefinition` — which source the request's definition
 *     stands on (the linked spec, else what its server answered under
 *     reflection, kept on this device), its derivation, and the ask.
 *   - `useGrpcMethodListAsk` — the ask the open method list makes by
 *     itself where the server defines the request.
 *   - `useGrpcCollectionFromReflection` — Generate Collection from what
 *     the server answered.
 *   - `useGrpcInvokePlane` — Invoke/Stop on the `executeGrpcRequest`
 *     channel (node hosts + companion-forwarding surfaces), the live
 *     stream session, client/bidi upstream controls, Save Response.
 *   - `GrpcTargetRow` — TLS lock + authority + the method selector
 *     (also the definition's entry point in every state).
 *   - `GrpcMessageTab` / `GrpcAuthTab` / `GrpcServiceDefinitionTab` /
 *     `GrpcSpecTab` / `GrpcSettingsTab` — the compose tabs (Docs and Metadata ride the
 *     shared DocsTab/KeyValueTable directly; Scripts mounts the shared
 *     ScriptsTab under the gRPC kind — the call's three hooks).
 *
 * This file keeps what genuinely spans them: the draft + derived-dirty
 * reprime + prefill hand-off, the .proto import picker both spec entry
 * points share, the ⌘/Ctrl+Enter chord plane, the editor shell/save,
 * the header (target row + Invoke/Stop morph + ⋯ posture toggle), the
 * compose/result Allotment split with the always-attached result pane.
 *
 * Compose and result stack in a vertical Allotment split (the HTTP
 * editor's discipline) — the sash bounds the fill message editor, and
 * the result pane is always attached (empty-state hint with the plain
 * Response title row before the first invoke). Unary results render in
 * `GrpcResponsePane`; streaming invokes render `GrpcStreamPane` — live
 * message timeline while in flight, the snapshot's direction-tagged
 * capture once settled.
 *
 * Dirty derives from form-vs-canonical equality via `useReprime`
 * (never setDirty); saves flow through the RequestsContext's
 * `updateGrpcRequest` (the gRPC write client under the hood).
 *
 * The editor takes the LIVE entity — `GrpcRequestEditorTab` resolves
 * the tab's uid and renders the not-found panel in its place when the
 * request is gone — so every hook here runs on every render.
 */

import { CaretRightOutlined, CheckOutlined } from '@ant-design/icons';
import { resolveExecutionPlacePreference } from '@openheaders/core/execution-place';
import { collectGrpcTemplateGroups } from '@openheaders/core/live';
import { GRPC_REQUEST_ENTITY_TYPE } from '@openheaders/core/sync';
import type { GrpcRequest } from '@openheaders/core/types';
import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { isMac } from '@openheaders/ui/shared/platform';
import { EntityScopeProvider } from '@openheaders/ui/shared/awareness';
import { handedItemOf, useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import { stableStringify } from '@openheaders/ui/shared/forms';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { applySpecCreate } from '@openheaders/ui/shared/sync/spec-write-client';
import { Allotment } from 'allotment';
import { App, Button, ConfigProvider, type MenuProps, Tabs, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { subscribeGrpcPrefill } from './grpc-prefill-bus';
import { useSetting, useSettingValue } from '../../settings/hooks';
import { executionPlaceCopy } from '../../execution-place/execution-place-copy';
import ExecutionPlaceControl from '../../execution-place/ExecutionPlaceControl';
import { useOwnExecutionPlace } from '../../execution-place/local-place';
import { PlaceRequiredHint } from '../../execution-place/PlaceRequiredHint';
import { sendOfferedAt } from '../../offers/send-offers';
import EditorHeader from '../shell/EditorHeader';
import { createImportedProtoSpecSeed } from '../specs/spec-scaffold';
import DocsTab from '../request-editor/DocsTab';
import KeyValueTable from '../request-editor/KeyValueTable';
import { TabDot } from '../request-editor/request-tab-items';
import ScriptsTab from '../request-editor/ScriptsTab';
import { ResponseLeafProvider } from '../../hooks/ResponseLeafContext';
import ScriptsTabTag from '../request-editor/ScriptsTabTag';
import {
  ancestorScriptLevels,
  findRequestAncestry,
  resolveInheritedAuthFor,
  settingsChainOf,
} from '../request-container/ancestry';
import type { OpenContainerScripts } from '../script-editor/AncestorScriptsLine';
import {
  type InheritedSettingsView,
  inheritedSettingsViewFor,
  NO_INHERITED_SETTINGS,
} from '../shared/inherited-settings/inherited-settings';
import { scriptSlotValuesOf, withScriptSlot } from '../script-editor/script-slots';
import GrpcAuthTab from './GrpcAuthTab';
import GrpcMessageTab from './GrpcMessageTab';
import GrpcResponseEmptyState from './GrpcResponseEmptyState';
import { SendPulseBar } from '../request-editor/response/SendPulse';
import GrpcResponsePane from './GrpcResponsePane';
import GrpcServiceDefinitionTab from './GrpcServiceDefinitionTab';
import { grpcDefinitionFault } from './grpc-definition-fault';
import GrpcSettingsTab from './GrpcSettingsTab';
import GrpcSpecTab from './GrpcSpecTab';
import GrpcStreamPane from './GrpcStreamPane';
import { grpcInvokePulse } from './grpc-invoke-pulse';
import SessionLock from '../shared/SessionLock';
import { useUnresolvedTemplateGroups } from '../shared/unresolved-template-groups';
import { useUnsavedWork } from '../shared/use-unsaved-work';
import { type AutoSuggestionContextValue, SuggestionContextProvider } from '../template-input';
import SpecTabLabel from '../shared/SpecTabLabel';
import GrpcTargetRow from './GrpcTargetRow';
import { useGrpcCollectionFromReflection } from './useGrpcCollectionFromReflection';
import { useGrpcDefinition } from './useGrpcDefinition';
import { useGrpcInvokePlane } from './useGrpcInvokePlane';
import { useGrpcMethodListAsk } from './useGrpcMethodListAsk';
import { useGrpcSpecBinding } from './useGrpcSpecBinding';
import {
  buildGrpcRequestUpdates,
  canonicalGrpcRequestProjection,
  draftFromGrpcRequest,
  type GrpcDraft,
  grpcDraftEntity,
  metadataToRows,
} from './draft';
import { findMethodOption, synthesizeExampleText } from './method-selector';

const { Text } = Typography;

export interface GrpcRequestEditorProps {
  /** The live request — resolved by the tab; the editor never renders without one. */
  entity: GrpcRequest;
  workspaceId: string | null;
  /** Open a saved gRPC response example's viewer tab (after "Save Response"). */
  onOpenGrpcResponseExample?: (uid: string, name: string, grpcRequestUid: string) => void;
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
  /** Whether the person may make a spec — a .proto file is imported as one. */
  mayImportSpec: boolean;
  /** Whether the person may make a collection — the Service definition tab's Generate Collection. */
  mayGenerateCollection: boolean;
  /** Opens another gRPC request's tab — the first method of a collection just generated. */
  onOpenGrpcRequest?: (uid: string, name: string) => void;
  /** Whether the person may save a response as an example — the result pane's Save Response. */
  maySaveResponse: boolean;
  /** What the workspace's server answers the person for a send — read only where the call goes to it. */
  maySendAtServer: boolean;
  /** Handed in while no collection holds the request: Save hands the
   *  request over as the form stands, to be given a place. */
  onSaveUnsaved?: (request: GrpcRequest) => void;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

const INVOKE_SHORTCUT = isMac ? '⌘↵' : 'Ctrl+Enter';

const GrpcRequestEditor: React.FC<GrpcRequestEditorProps> = ({
  entity,
  workspaceId,
  onOpenGrpcResponseExample,
  onOpenContainerAuth,
  onOpenContainerScripts,
  onOpenContainerSettings,
  onOpenPackageLibrary,
  mayImportSpec,
  mayGenerateCollection,
  onOpenGrpcRequest,
  maySaveResponse,
  maySendAtServer,
  onSaveUnsaved,
  onDirtyChange,
  registerSaveRef,
}) => {
  const { token } = theme.useToken();
  const { message: toast } = App.useApp();
  const t = useT();
  const { collections, collectionTrees, folders, updateGrpcRequest, reflectGrpc } = useRequests();
  const unsaved = onSaveUnsaved !== undefined;

  const [draft, setDraft] = useState<GrpcDraft>(() => draftFromGrpcRequest(entity));

  // What Inherit resolves to, and from which level — read off the
  // trees (the containment projection), never a stored path. The
  // ancestry itself feeds the Auth tab's Inherited group.
  const ancestry = useMemo(
    () => findRequestAncestry(collectionTrees, collections, folders, entity.uid),
    [entity.uid, collectionTrees, collections, folders],
  );
  // The variable plane's scope — every TemplateInput and Monaco buffer
  // below classifies `{{collection.X}}` against the owning collection
  // (the executor resolves it through the same tree index); without
  // the provider the fields paint a resolvable reference red.
  const suggestionContext = useMemo<AutoSuggestionContextValue>(
    () => ({ collectionId: ancestry?.collection.uid, request: true }),
    [ancestry],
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
  // off the same tree-read ancestry; the invoke plane reads the
  // effective verification off it too. Explicit wins on the plane.
  const inheritedSettings = useMemo<InheritedSettingsView>(
    () =>
      ancestry
        ? inheritedSettingsViewFor('grpc', settingsChainOf(ancestry), 'request', onOpenContainerSettings)
        : { ...NO_INHERITED_SETTINGS, onOpenSource: onOpenContainerSettings },
    [ancestry, onOpenContainerSettings],
  );
  const [activeTab, setActiveTab] = useState('message');

  // Structural projection of the draft — ONE projection feeds the
  // dirty fingerprint AND the resolvability reading below.
  const draftUpdates = useMemo(() => buildGrpcRequestUpdates(draft), [draft]);
  const formFingerprint = useMemo(() => stableStringify(draftUpdates), [draftUpdates]);
  // The resolvability reading — the core scan over the same projection
  // (the executor's field list), one resolver pass per keystroke; it
  // feeds the tab dots, the target row's error status and the lifecycle
  // flag the footer pill and the Variable Scope panel read.
  const templateGroups = useMemo(() => collectGrpcTemplateGroups(draftUpdates), [draftUpdates]);
  const { unresolvedGroups, hasUnresolvedRefs, hasNoValueRefs, noValueInRun } = useUnresolvedTemplateGroups(
    templateGroups,
    ancestry?.collection.uid,
  );

  const reprime = useReprime({
    liveEntity: entity,
    scope: { entityType: GRPC_REQUEST_ENTITY_TYPE, entityId: entity.uid },
    enabled: true,
    formFingerprint,
    signature: (e) => stableStringify(canonicalGrpcRequestProjection(e)),
    populate: (e) => setDraft(draftFromGrpcRequest(e)),
    handed: handedItemOf(GRPC_REQUEST_ENTITY_TYPE),
  });
  const { isDirty, nothingTyped } = useUnsavedWork(unsaved, entity.name, reprime.isDirty);

  // "Open in Request" hand-off from a saved example's viewer — the
  // captured request block lands as unsaved draft edits (auth and
  // specLink stay whatever the entity carries; the capture never held
  // them).
  useEffect(
    () =>
      subscribeGrpcPrefill(entity.uid, (captured) => {
        setDraft((d) => ({
          ...d,
          url: captured.url,
          tls: captured.tls,
          sslVerification: captured.sslVerification,
          method: captured.method,
          metadata: metadataToRows(captured.metadata),
          message: captured.message,
          timeoutMs: captured.timeoutMs,
        }));
      }),
    [entity.uid],
  );

  // ── Spec binding + the definition + method derivation ───────────
  // The definition stands on the linked spec, else on what the
  // request's server answered under reflection; every consumer below
  // (the method list, the example, the result panes, the call) reads
  // the ONE standing derivation.
  const spec = useGrpcSpecBinding(draft.specLink, workspaceId);
  const definition = useGrpcDefinition({ entity, draft, workspaceId, spec, reflectGrpc });
  const selectedOption = findMethodOption(definition.derivation, draft.method);
  const exampleText = useMemo(
    () => synthesizeExampleText(definition.derivation, draft.method),
    [definition.derivation, draft.method],
  );

  // The .proto import picker EVERY spec entry point shares (the method
  // selector, the Service definition tab and the Spec tab) — theirs
  // only where the person may make a spec, asked again when the file
  // is picked.
  const protoFileInputRef = useRef<HTMLInputElement>(null);
  const handleImportProto = useCallback(() => protoFileInputRef.current?.click(), []);
  const importProto = mayImportSpec ? handleImportProto : undefined;
  const handleProtoFilePicked = useCallback(
    async (file: File) => {
      if (!workspaceId || !mayImportSpec) return;
      const text = await file.text().catch((err: Error) => err);
      if (text instanceof Error) {
        toast.error(t('workbench.editors.grpc.spec.importReadFailed', { message: text.message }));
        return;
      }
      const name = file.name.replace(/\.proto$/i, '') || file.name;
      const result = await applySpecCreate(
        { spec: createImportedProtoSpecSeed(name, file.name, text) },
        { workspaceId, surfaceId: 'workbench' },
      );
      if (!result.ok) {
        toast.error(t('workbench.editors.grpc.spec.importFailed'));
        return;
      }
      setDraft((d) => ({ ...d, specLink: { specUid: result.spec.uid } }));
    },
    [workspaceId, mayImportSpec, toast, t],
  );

  // A collection of the server's methods, made from what it answered.
  const collection = useGrpcCollectionFromReflection({
    requestName: entity.name,
    tls: draft.tls,
    definition,
    workspaceId,
    mayGenerate: mayGenerateCollection,
    onOpenGrpcRequest,
  });

  const handleUseExample = useCallback(() => {
    if (exampleText === null) return;
    setDraft((d) => ({ ...d, message: exampleText }));
    setActiveTab('message');
  }, [exampleText]);

  // A press on a request that names a method this device holds no
  // definition for asks the server first and calls from its answer —
  // a teammate's request, or one's own on another device, goes in one
  // press. Only where reflection is the source: a linked spec is the
  // workspace's own, and there is nothing to ask for it.
  const askFirst =
    definition.choice === 'reflection' && draft.method !== undefined && selectedOption === null
      ? definition.reflect
      : null;

  // The method list is the editor's to open: a press of Invoke on a
  // request that names no method yet opens it in place of a call.
  // That press leaves the pointer on Invoke: its hint is closed with
  // it, or it would stand over the list it opened.
  const [methodListOpen, setMethodListOpen] = useState(false);
  const [invokeHintOpen, setInvokeHintOpen] = useState(false);
  const openMethodList = useCallback(() => {
    setInvokeHintOpen(false);
    setMethodListOpen(true);
  }, []);
  // The list's reflection line leads to the tab that says the rest.
  const openDefinitionFromList = useCallback(() => {
    setMethodListOpen(false);
    setActiveTab('definition');
  }, []);
  const pickMethodFirst = draft.method === undefined ? openMethodList : null;
  // The lock's link leads to the Settings tab's TLS & trust group, brought into view there.
  const [tlsSettingsRevealed, setTlsSettingsRevealed] = useState(false);
  const openTlsSettings = useCallback(() => {
    setActiveTab('settings');
    setTlsSettingsRevealed(true);
  }, []);
  const endTlsSettingsReveal = useCallback(() => setTlsSettingsRevealed(false), []);
  // The list's Generate Collection closes the list it stands in: the first method's tab is about to open.
  const generateCollection = collection.generate;
  const generateFromList = useMemo(
    () =>
      generateCollection === null
        ? undefined
        : () => {
            setMethodListOpen(false);
            generateCollection();
          },
    [generateCollection],
  );

  // ── Invoke plane ─────────────────────────────────────────────────
  // Opt-in posture: a message that isn't valid JSON invokes anyway as
  // an EMPTY message and the server answers. Default off — the
  // executor rejects before the wire with the exact parse error.
  const [sendInvalidMessage, setSendInvalidMessage] = useSetting('requests.grpcSendInvalidMessage');
  // The request's own place is this device's pick, kept at once by the
  // place button and the Runs on row; the global row sits beneath it.
  const place = useOwnExecutionPlace(workspaceId, entity.uid);
  const globalPlace = useSettingValue('requests.executionPlace');
  const invoke = useGrpcInvokePlane({
    entity,
    draft,
    inherited: inheritedSettings,
    workspaceId,
    protobufSpecs: spec.protobufSpecs,
    selectedOption,
    reflectedFiles: definition.reflectedFiles,
    askFirst,
    pickMethodFirst,
    sendInvalidMessage,
    onOpenGrpcResponseExample,
    maySaveResponse,
    maySendAtServer,
    preference: resolveExecutionPlacePreference(place.own, globalPlace),
  });
  // A call the workspace's server would refuse the person is not
  // offered: no Invoke, and no other road into it.
  const maySend = sendOfferedAt(invoke.executionPlace, maySendAtServer);

  // ── The ask of the server ────────────────────────────────────────
  // An exchange by the call's own road, so offered where Invoke is and
  // riding the place the call resolved. The tab and the method list
  // each say a failure in a line of their own; the list, once open,
  // asks by itself.
  const mayReflect = maySend && workspaceId !== null;
  const reflectPlace = invoke.executionPlace.target;
  const reflectBlockedReason =
    invoke.executionPlace.state !== 'ready' ? executionPlaceCopy(invoke.executionPlace, t).reason : null;
  const reflectWaitsFor =
    draft.url.trim() === '' ? t('workbench.editors.grpc.definition.needsUrl') : reflectBlockedReason;
  const reflectDefinition = definition.reflect;
  const handleReflect = useCallback(() => void reflectDefinition(reflectPlace), [reflectDefinition, reflectPlace]);
  const linkSpec = useCallback((specUid: string) => setDraft((d) => ({ ...d, specLink: { specUid } })), []);
  const unlinkSpec = useCallback(() => setDraft((d) => ({ ...d, specLink: undefined })), []);
  // The list's turn to the server's own answer: the linked spec is let go, then the server is asked.
  const turnToReflectionFromList = useCallback(() => {
    unlinkSpec();
    handleReflect();
  }, [unlinkSpec, handleReflect]);
  useGrpcMethodListAsk({
    open: methodListOpen,
    definition,
    url: draft.url,
    tls: draft.tls,
    ask: mayReflect && reflectWaitsFor === null ? handleReflect : null,
  });

  // ⌘/Ctrl+Enter invokes from anywhere in the editor — same gate as
  // the Invoke button, and the same MORPH: while a call is in flight
  // the chord cancels it instead. The Shift variants ride the open
  // stream only: ⌘/Ctrl+Shift+Enter sends the compose text upstream,
  // ⌘/Ctrl+Shift+E half-closes — dead keys outside a live client/bidi
  // stream. Capture phase so the chords win even when focus sits
  // inside the Monaco message editor, which would otherwise claim
  // ⌘+Enter for insert-line-below. Where no call is offered the chord
  // stays the focused field's own.
  const handleEditorKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.shiftKey && (e.key === 'Enter' || e.key.toLowerCase() === 'e')) {
        if (!invoke.clientStreamActive) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Enter') {
          void invoke.handleSendStreamMessage();
        } else {
          invoke.handleEndStreaming();
        }
        return;
      }
      if (e.key !== 'Enter' || e.shiftKey || !maySend) return;
      e.preventDefault();
      e.stopPropagation();
      if (invoke.invoking) {
        invoke.handleCancelInvoke();
        return;
      }
      if (invoke.invokeDisabledReason !== null) return;
      void invoke.handleInvoke();
    },
    [invoke, maySend],
  );

  // ── Save ─────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (onSaveUnsaved !== undefined) {
      onSaveUnsaved(grpcDraftEntity(entity, draft));
      return;
    }
    if (!isDirty) return;
    const result = await updateGrpcRequest(entity.uid, buildGrpcRequestUpdates(draft));
    if (result.ok) return;
    if (result.reason === 'not-found') {
      toast.error(t('workbench.editors.grpc.toast.deletedOtherTab'));
    } else {
      toast.error(
        result.message
          ? t('workbench.editors.grpc.toast.updateFailedDetail', { message: result.message })
          : t('workbench.editors.grpc.toast.updateFailed'),
      );
    }
  }, [entity, isDirty, draft, onSaveUnsaved, updateGrpcRequest, toast, t]);

  const handleSaveSync = useCallback(() => {
    void handleSave();
  }, [handleSave]);

  const shell = useEditorShell({
    entityType: GRPC_REQUEST_ENTITY_TYPE,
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

  // Header consolidates the full target row (the HTTP editor's
  // discipline): TLS lock + authority + method selector in the title
  // slot (the input grows), Invoke in the actions slot next to the
  // standardized Save. No separate target row below — the tab pill
  // already carries the request's identity.
  // The target row and the Invoke-time tabs freeze while an invoke is
  // running — their values were snapshotted at Invoke.
  const headerTitle = (
    <SessionLock locked={invoke.invoking}>
      <GrpcTargetRow
        draft={draft}
        setDraft={setDraft}
        spec={spec}
        definition={definition}
        workspaceId={workspaceId}
        onImportProto={importProto}
        {...(mayReflect ? { onReflect: handleReflect, onUseReflection: turnToReflectionFromList } : {})}
        reflectWaitsFor={reflectWaitsFor}
        onOpenDefinition={openDefinitionFromList}
        {...(generateFromList !== undefined ? { onGenerateCollection: generateFromList } : {})}
        onOpenTlsSettings={openTlsSettings}
        listOpen={methodListOpen}
        onListOpenChange={setMethodListOpen}
      />
    </SessionLock>
  );

  // Editor-specific ⋯ items — the send-invalid-message posture toggles
  // right where Invoke lives (it's the same app-wide setting the
  // Settings tab row and Settings → Requests write).
  const overflowItems: MenuProps['items'] = [
    {
      key: 'grpc-send-invalid-message',
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', flex: 1 }}>
          <span style={{ flex: 1 }}>{t('workbench.settings.def.requests.grpcSendInvalidMessage.label')}</span>
          {sendInvalidMessage && (
            <CheckOutlined style={{ fontSize: 10, color: token.colorPrimary, marginLeft: 12 }} />
          )}
        </span>
      ),
      onClick: () => setSendInvalidMessage(!sendInvalidMessage),
    },
  ];

  const placeBlocked = invoke.executionPlace.state !== 'ready';
  const primaryAction = invoke.invoking ? (
    <Tooltip
      placement="bottom"
      title={<ShortcutHintTitle label={INVOKE_SHORTCUT}>{t('workbench.editors.grpc.invoke.stop')}</ShortcutHintTitle>}
    >
      {/* Invoke morphs into Cancel — the HTTP Send/Stop treatment
        verbatim: solid on the darkened error token with the square
        stop glyph. */}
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
          onClick={invoke.handleCancelInvoke}
          style={{ fontSize: 11 }}
          data-testid="grpc-invoke-button"
        >
          {t('workbench.editors.grpc.invoke.stop')}
        </Button>
      </ConfigProvider>
    </Tooltip>
  ) : (
    <PlaceRequiredHint
      active={placeBlocked}
      resolution={invoke.executionPlace}
      reason={invoke.invokeDisabledReason ?? ''}
      onChoose={() => setPlaceOpen(true)}
    >
      <Tooltip
        placement="bottom"
        open={invokeHintOpen && !placeBlocked}
        onOpenChange={setInvokeHintOpen}
        title={
          placeBlocked ? null : (invoke.invokeDisabledReason ?? (
            <ShortcutHintTitle label={INVOKE_SHORTCUT}>
              {t(
                pickMethodFirst !== null
                  ? 'workbench.editors.grpc.invoke.picksFirst'
                  : askFirst !== null
                    ? 'workbench.editors.grpc.invoke.asksFirst'
                    : 'workbench.editors.grpc.invoke.label',
              )}
            </ShortcutHintTitle>
          ))
        }
      >
        <span style={{ display: 'inline-flex' }}>
          <Button
            size="small"
            type="primary"
            icon={<CaretRightOutlined />}
            disabled={invoke.invokeDisabledReason !== null}
            onClick={() => void invoke.handleInvoke()}
            style={{ fontSize: 11 }}
            data-testid="grpc-invoke-button"
          >
            {t('workbench.editors.grpc.invoke.label')}
          </Button>
        </span>
      </Tooltip>
    </PlaceRequiredHint>
  );
  const headerActions = maySend ? primaryAction : undefined;
  const headerTrailing = (
    <ExecutionPlaceControl
      resolution={invoke.executionPlace}
      roster={invoke.executionPlace.roster}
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
            actions={headerActions} trailing={headerTrailing}
            overflowItems={overflowItems}
            shell={shell.headerProps}
          />
          <input
            ref={protoFileInputRef}
            type="file"
            accept=".proto"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void handleProtoFilePicked(file);
            }}
            data-testid="grpc-import-proto-input"
          />

          {/* Compose / response split — the HTTP editor's stacked
            Allotment discipline: the sash bounds the message editor so it
            can never overflow the response region. The response pane is
            always attached (empty-state hint before the first invoke).
            The tab bar renders OUTSIDE the scroll container (bar-only
            items; content switches below) so it never participates in
            scrolling. */}
          <div style={{ flex: 1, minHeight: 0 }}>
            <Allotment vertical proportionalLayout separator>
              <Allotment.Pane minSize={220} preferredSize="55%">
                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
                  <div style={{ padding: '0 12px' }}>
                    <Tabs
                      activeKey={activeTab}
                      onChange={setActiveTab}
                      size="small"
                      tabBarStyle={{ marginBottom: 0 }}
                      // The red dot flags a tab whose fields carry an
                      // unresolved `{{ref}}` (the HTTP tab catalog's tier).
                      items={[
                        { key: 'docs', label: t('workbench.editors.grpc.tab.docs') },
                        {
                          key: 'message',
                          label: (
                            <span>
                              {t('workbench.editors.grpc.tab.message')}
                              {unresolvedGroups.has('message') && <TabDot tone="error" />}
                            </span>
                          ),
                        },
                        {
                          key: 'metadata',
                          label: (
                            <span>
                              {t('workbench.editors.grpc.tab.metadata')}
                              {unresolvedGroups.has('metadata') && <TabDot tone="error" />}
                            </span>
                          ),
                        },
                        {
                          key: 'auth',
                          label: (
                            <span>
                              {t('workbench.editors.grpc.tab.auth')}
                              {unresolvedGroups.has('auth') && <TabDot tone="error" />}
                            </span>
                          ),
                        },
                        {
                          key: 'scripts',
                          label: (
                            <span>
                              {t('workbench.editors.grpc.tab.scripts')}
                              <ScriptsTabTag workspaceId={workspaceId} collectionUid={ancestry?.collection.uid} />
                            </span>
                          ),
                        },
                        {
                          key: 'definition',
                          label: (
                            <span>
                              {t('workbench.editors.grpc.tab.definition')}
                              {grpcDefinitionFault(definition, spec, t) !== null && <TabDot tone="error" />}
                            </span>
                          ),
                        },
                        {
                          key: 'settings',
                          label: (
                            <span>
                              {t('workbench.editors.grpc.tab.settings')}
                              {unresolvedGroups.has('settings') && <TabDot tone="error" />}
                            </span>
                          ),
                        },
                        { key: 'spec', label: <SpecTabLabel /> },
                      ]}
                    />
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
                        <GrpcMessageTab
                          message={draft.message}
                          onMessageChange={(message) => setDraft((d) => ({ ...d, message }))}
                          exampleText={exampleText}
                          reflected={definition.choice === 'reflection'}
                          onUseExample={handleUseExample}
                          clientStreamShape={invoke.clientStreamShape}
                          clientStreamActive={invoke.clientStreamActive}
                          onSendStreamMessage={() => void invoke.handleSendStreamMessage()}
                          onEndStreaming={invoke.handleEndStreaming}
                        />
                      )}
                      {/* The call's hooks — edited live: a saved slot
                        takes effect on the NEXT Invoke (the chain composes
                        at the invoke), so the tab never locks. */}
                      {activeTab === 'scripts' && (
                        <ScriptsTab
                          scope="request"
                          requestKind="grpc"
                          scripts={scriptSlotValuesOf(draft)}
                          onScriptChange={(kind, value) => setDraft((d) => withScriptSlot(d, kind, value))}
                          workspaceId={workspaceId}
                          onOpenPackageLibrary={onOpenPackageLibrary}
                          ancestorScripts={ancestorScripts}
                          onOpenContainerScripts={onOpenContainerScripts}
                        />
                      )}
                      <SessionLock locked={invoke.invoking}>
                      {activeTab === 'metadata' && (
                        <KeyValueTable
                          rows={draft.metadata}
                          onChange={(metadata) => setDraft((d) => ({ ...d, metadata }))}
                          keyPlaceholder={t('workbench.editors.grpc.metadata.keyPlaceholder')}
                          valuePlaceholder={t('workbench.editors.grpc.metadata.valuePlaceholder')}
                        />
                      )}
                      {activeTab === 'auth' && (
                        <GrpcAuthTab
                          auth={draft.auth}
                          inheritedFrom={inheritedAuth}
                          ancestry={ancestry}
                          url={draft.url}
                          onOpenContainerAuth={onOpenContainerAuth}
                          onChange={(auth) => setDraft((d) => ({ ...d, auth }))}
                        />
                      )}
                      {activeTab === 'definition' && (
                        <GrpcServiceDefinitionTab
                          state={definition}
                          spec={spec}
                          url={draft.url}
                          {...(mayReflect ? { onReflect: handleReflect } : {})}
                          blockedReason={reflectBlockedReason}
                          onLinkSpec={linkSpec}
                          onUnlinkSpec={unlinkSpec}
                          onImportProto={importProto}
                        />
                      )}
                      {activeTab === 'spec' && (
                        <GrpcSpecTab
                          state={definition}
                          spec={spec}
                          url={draft.url}
                          {...(mayReflect ? { onReflect: handleReflect } : {})}
                          blockedReason={reflectBlockedReason}
                          onLinkSpec={linkSpec}
                          onUnlinkSpec={unlinkSpec}
                          onImportProto={importProto}
                        />
                      )}
                      {activeTab === 'settings' && (
                        <GrpcSettingsTab
                          draft={draft}
                          setDraft={setDraft}
                          place={place}
                          sendInvalidMessage={sendInvalidMessage}
                          onSendInvalidMessageChange={setSendInvalidMessage}
                          inherited={inheritedSettings}
                          tlsRevealed={tlsSettingsRevealed}
                          onTlsRevealed={endTlsSettingsReveal}
                        />
                      )}
                      </SessionLock>
                    </div>
                  </div>
                </div>
              </Allotment.Pane>
              <Allotment.Pane minSize={120}>
                <ResponseLeafProvider workspaceId={workspaceId} collectionUid={ancestry?.collection.uid}>
                  <div style={{ height: '100%', position: 'relative' }}>
                    <SendPulseBar {...grpcInvokePulse(invoke)} failures={invoke.sendFailures} axis="x" />
                    {invoke.responseShape === 'stream' && (invoke.response !== null || invoke.live !== null) ? (
                      <GrpcStreamPane
                        live={invoke.live}
                        snapshot={invoke.response}
                        session={invoke.streamSession}
                        registry={definition.derivation?.registry ?? null}
                        method={draft.method}
                        onClear={invoke.handleClearResponse}
                        onSaveResponse={invoke.canSaveResponse ? () => void invoke.handleSaveResponse() : undefined}
                        {...(maySend ? { onReinvoke: () => void invoke.handleInvoke() } : {})}
                      />
                    ) : invoke.response !== null ? (
                      <GrpcResponsePane
                        snapshot={invoke.response}
                        registry={definition.derivation?.registry ?? null}
                        method={draft.method}
                        onClear={invoke.handleClearResponse}
                        onSaveResponse={invoke.canSaveResponse ? () => void invoke.handleSaveResponse() : undefined}
                        {...(maySend ? { onReinvoke: () => void invoke.handleInvoke() } : {})}
                      />
                    ) : (
                      // Always-attached result pane (the HTTP ResponsePanel
                      // posture): a stable target with the plain title row and
                      // an invoke hint before the first result.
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
                            {t('workbench.editors.grpc.response.title')}
                          </Text>
                        </div>
                        <GrpcResponseEmptyState invoking={invoke.invoking} />
                      </div>
                    )}
                  </div>
                </ResponseLeafProvider>
              </Allotment.Pane>
            </Allotment>
          </div>

        </div>
      </SuggestionContextProvider>
    </EntityScopeProvider>
  );
};

export default GrpcRequestEditor;
