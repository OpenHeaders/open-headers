/**
 * RequestEditor — HTTP request editor tab.
 *
 * Full-fidelity editor for the request shape the SW's `executeRequest`
 * runner can ship. Tab layout: Docs · Params · Authorization · Headers
 * · Body · Scripts · Settings.
 *
 * This module is the orchestrator: it owns the draft + live-mirror
 * state, the sync/conflict wiring, and save/send, then composes the
 * focused pieces under `./request-editor/` (URL bar, tab catalog, tab
 * content, per-section resolvability, response panel).
 *
 * Sync engine alignment (matches RuleEditor + TemplateEditor):
 *
 *   - `useEditorShell` returns branded `headerProps` + `scopeProps`
 *     mounted into `<EditorHeader>` + `<EntityScopeProvider>`; the
 *     scope drives `<EntityField>` + per-row `data-field-path` markers
 *     so all publishers contribute the same `(entity, path)` triple
 *     to `<SurfaceAwarenessPublisher>`. Also bundles dirty-publishing.
 *   - `useReprime` owns the form-vs-canonical comparison (BC1 by
 *     construction); dirty derives structurally. Create-mode dirty is
 *     `isCreateMode ? true : reprime.isDirty` at the editor surface.
 *   - `useRequestConflicts` + `<EntityConflictBanner>` +
 *     `<EntityConflictDialog>` surface concurrent-edit divergence.
 *
 * Send operates on the LOCAL draft so users can test-fire without
 * persisting first.
 */

import { CaretRightOutlined, CopyOutlined, LoadingOutlined, SwapOutlined } from '@ant-design/icons';
import { hostBridge } from '@openheaders/core/bridge';
import { getCapability } from '@openheaders/core/capabilities';
import { type PageSessionKnob, resolveExecutionPlacePreference } from '@openheaders/core/execution-place';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useSecretManagerReferenceCount } from '@openheaders/ui/shared/secret-manager-references';
import { REQUEST_ENTITY_TYPE } from '@openheaders/core/sync';
import type { ExecutedRequestSnapshot, Request } from '@openheaders/core/types';
import { isRequestComplete } from '@openheaders/core/utils';
import { App, Button, ConfigProvider, type MenuProps, Tabs, Tooltip, Typography, theme } from 'antd';
import { Allotment } from 'allotment';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getRequestSyncMirrorForWorkspace, getResponseExampleSyncMirrorForWorkspace } from '@openheaders/ui/context';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  applyResponseExampleCreate,
  nextExampleName,
} from '@openheaders/ui/shared/sync/response-example-write-client';
import { EntityScopeProvider, useSetActiveFieldFocus } from '@openheaders/ui/shared/awareness';
import { readFieldPath } from '@openheaders/ui/shared/awareness/field-path';
import { EntityConflictBanner, EntityConflictDialog, hasDialogOnlyConflict } from '@openheaders/ui/shared/conflicts';
import { handedItemOf, useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import { ensureScheme, needsSchemeNormalization } from '@openheaders/ui/shared/fetch';
import { isMac } from '@openheaders/ui/shared/platform';
import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { stableStringify } from '@openheaders/ui/shared/forms';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { ResponseLeafProvider } from '../../hooks/ResponseLeafContext';
import { isConvertibleToGraphql } from '@openheaders/core/graphql';
import { useConvertRequestToGraphql } from '../../hooks/useConvertRequestToGraphql';
import { useCopyRequestSnippet } from '../../hooks/useCopyRequestSnippet';
import type { DraftData } from '../../hooks/useSaveRequestFlow';
import { executionPlaceCopy } from '../../execution-place/execution-place-copy';
import ExecutionPlaceControl from '../../execution-place/ExecutionPlaceControl';
import { PlaceRequiredHint } from '../../execution-place/PlaceRequiredHint';
import { useOwnExecutionPlace } from '../../execution-place/local-place';
import { useExecutionPlace } from '../../execution-place/useExecutionPlace';
import { sendOfferedAt } from '../../offers/send-offers';
import { useSettingValue } from '../../settings/hooks';
import EditorHeader from '../shell/EditorHeader';
import { useRequestWorkflowStepContext } from '../live/useRequestWorkflowStepContext';
import { mergeRequestForSave } from './merge-request-for-save';
import { firstInvalidRequestSetting, INVALID_SETTING_LABEL_KEY } from './settings-validity';
import { settingsSlice, unsavedSettingKeys } from './settings-unsaved';
import { unsavedSections } from './section-unsaved';
import {
  type Draft,
  buildRequestUpdates,
  canonicalRequestProjection,
  draftFromRequest,
  emptyDraft,
  rowsToHeaders,
  rowsToParams,
  rowsToPathParams,
} from './draft';
import { type TabKey, buildRequestTabItems } from './request-tab-items';
import {
  ancestorScriptLevels,
  findRequestAncestry,
  resolveInheritedAuthFor,
  settingsChainOf,
} from '../request-container/ancestry';
import {
  type InheritedSettingsView,
  inheritedSettingsViewFor,
  NO_INHERITED_SETTINGS,
} from '../shared/inherited-settings/inherited-settings';
import RequestTabContent from './RequestTabContent';
import ScriptsTabTag from './ScriptsTabTag';
import MockLandingChip, { MockNotRunningNote } from '../mock/MockLandingChip';
import { useMockLanding } from '../mock/use-mock-landing';
import RequestUrlBar from './RequestUrlBar';
import { takeHandoffResponse } from './response-handoff';
import { capturedResponseFromSnapshot } from '../response-example/example-draft';
import ResponsePanel from './response/ResponsePanel';
import { type SseStreamSession, useLiveSendStream } from './useLiveSendStream';
import { useRequestEditorLayout } from './useRequestEditorLayout';
import { useSectionUnresolved } from './useSectionUnresolved';
import type { AutoSuggestionContextValue } from '../template-input';
import { SuggestionContextProvider } from '../template-input';
import { useRequestConflicts } from './use-request-conflicts';
import { useRequestConflictSurface } from './use-request-conflict-surface';

const { Text } = Typography;

const SEND_SHORTCUT = isMac ? '⌘↵' : 'Ctrl+Enter';

// ── Types ──────────────────────────────────────────────────────────

interface RequestEditorProps {
  mode: 'request-edit' | 'request-create';
  requestUid?: string;
  draftName?: string;
  preferredCollectionId?: string;
  preferredFolderPath?: string;
  /** Full-fidelity create-mode seed from "Duplicate Tab" — the source
   *  request's content (URL, method, headers, params, auth, body,
   *  scripts, …) plus name, minus identity. The draft is initialized
   *  from it on mount. Honored in create mode only. */
  seedRequestContent?: Omit<Request, 'uid' | 'path' | 'schemaVersion'>;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
  onSaveDraft?: (draftData: DraftData) => void;
  /** Publishes a snapshot fn that projects the live draft into content-
   *  only request data (plus name, minus identity) — read by "Duplicate
   *  Tab" to seed a fresh scratch. Works in both edit and create modes. */
  registerDuplicateRef?: (fn: () => Omit<Request, 'uid' | 'path' | 'schemaVersion'> | null) => void;
  /**
   * "Use response in workflow" action — available only in request-edit
   * mode where the request has a stable uid. `target` picks where the
   * seeded step lands: a fresh draft workflow (`'new'`) or an existing
   * workflow identified by uid. Either way the host opens the workflow
   * editor with the request pre-seeded as a step so the user can wire
   * the response's values into `{{live.*}}` captures.
   */
  onExtractToWorkflow?: (target: 'new' | { workflowUid: string }, seedStep: ExtractSeedStep) => void;
  /** Editing-scope workspace — threaded to script-editor selection
   *  actions (Save to Package Library). */
  workspaceId?: string | null;
  /** Open the Package Library tab (Scripts tab's Packages popover). */
  onOpenPackageLibrary?: () => void;
  /** Open a saved response example in its viewer tab — called right
   *  after "Save Response" mints one so the frozen exchange is
   *  immediately inspectable. */
  onOpenResponseExample?: (uid: string, name: string, requestUid: string) => void;
  /** Open a GraphQL request's editor — called once "Convert to GraphQL
   *  request" landed the new entity (this tab closes with its own). */
  onOpenGraphqlRequest?: (uid: string, name: string) => void;
  /** Show a mock's tab — the chip of the mock this request's address lands on opens it. */
  onOpenMock?: (uid: string, name: string) => void;
  /** Opens a container's Authorization section — the Auth tab's
   *  "Edit in …" opener under Inherit. */
  onOpenContainerAuth?: (kind: 'collection' | 'folder', uid: string, name: string) => void;
  /** Opens a container's Scripts section — the Scripts tab's
   *  "Runs after …" level links. */
  onOpenContainerScripts?: (kind: 'collection' | 'folder', uid: string, name: string) => void;
  /** Opens a container's Settings section — the Settings rows'
   *  "Inherited from … · Edit in parent" line. */
  onOpenContainerSettings?: (kind: 'collection' | 'folder', uid: string, name: string) => void;
  /** Whether the person may convert the request to a GraphQL one. */
  mayConvertToGraphql: boolean;
  /** Whether the person may make a workflow — the response's Create new workflow. */
  mayCreateWorkflow: boolean;
  /** Whether the person may make a spec — the Spec tab's import and the spec made there. */
  mayCreateSpec: boolean;
  /** Whether the person may save a response as an example — the response's Save Response. */
  maySaveResponse: boolean;
  /** What the workspace's server answers the person for a send — read only where the send goes to it. */
  maySendAtServer: boolean;
}

/** Payload the request editor hands the extract action. */
export interface ExtractSeedStep {
  requestUid: string;
  requestName: string;
  method: string;
}

// ── Component ──────────────────────────────────────────────────────

const RequestEditor: React.FC<RequestEditorProps> = ({
  mode,
  requestUid,
  draftName,
  preferredCollectionId,
  preferredFolderPath,
  seedRequestContent,
  onDirtyChange,
  registerSaveRef,
  onSaveDraft,
  registerDuplicateRef,
  onExtractToWorkflow,
  workspaceId = null,
  onOpenPackageLibrary,
  onOpenResponseExample,
  onOpenGraphqlRequest,
  onOpenMock,
  onOpenContainerAuth,
  onOpenContainerScripts,
  onOpenContainerSettings,
  mayConvertToGraphql,
  mayCreateWorkflow,
  mayCreateSpec,
  maySaveResponse,
  maySendAtServer,
}) => {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const t = useT();
  const {
    requests,
    collections: requestCollections,
    folders: requestFolders,
    collectionTrees: requestCollectionTrees,
    getRequest,
    updateRequest,
    execute,
  } = useRequests();
  const copySnippet = useCopyRequestSnippet();
  const convertToGraphql = useConvertRequestToGraphql(mayConvertToGraphql);

  const isCreateMode = mode === 'request-create';

  // The request's ancestor chain — read off the trees (the containment
  // projection), never a stored path; a scratch draft sits in no tree
  // and shows the generic note. Feeds the Auth tab's Inherited group
  // and the attribution resolution below.
  const ancestry = useMemo(
    () =>
      requestUid
        ? findRequestAncestry(requestCollectionTrees, requestCollections, requestFolders, requestUid)
        : undefined,
    [requestUid, requestCollectionTrees, requestCollections, requestFolders],
  );
  // The ancestor script slots around this request — the Scripts tab's
  // "Runs after …" line, off the same tree-read chain.
  const ancestorScripts = useMemo(
    () => (ancestry === undefined ? undefined : ancestorScriptLevels(ancestry)),
    [ancestry],
  );
  // The Settings tab's ancestor plane — the chain's knobs as the rows'
  // placeholders (a switch's effective state) with their source line,
  // off the same tree-read ancestry; a scratch draft sits under no
  // level and keeps the runtime defaults. Explicit wins on the plane.
  const inheritedSettings = useMemo<InheritedSettingsView>(
    () =>
      ancestry
        ? inheritedSettingsViewFor('http', settingsChainOf(ancestry), 'request', onOpenContainerSettings)
        : { ...NO_INHERITED_SETTINGS, onOpenSource: onOpenContainerSettings },
    [ancestry, onOpenContainerSettings],
  );
  const [activeTab, setActiveTab] = useState<TabKey>('params');

  const summary = useMemo(
    () => (requestUid ? (requests.find((r) => r.uid === requestUid) ?? null) : null),
    [requests, requestUid],
  );

  const [draft, setDraft] = useState<Draft>(() =>
    // "Duplicate Tab" seeds a scratch from the source request's content.
    // `draftFromRequest` rebuilds fresh rows/arrays, so the new editor's
    // draft never shares references with the original.
    isCreateMode && seedRequestContent
      ? draftFromRequest({ schemaVersion: 5, uid: 'seed', path: '', ...seedRequestContent })
      : emptyDraft(),
  );

  // What Inherit resolves to — the draft's own pick and URL feed the
  // resolution so a named entry and a host-scoped match read honestly.
  const inheritedAuth = useMemo(
    () =>
      ancestry === undefined
        ? undefined
        : resolveInheritedAuthFor(ancestry, draft.auth.type === 'inherit' ? draft.auth : {}, draft.url),
    [ancestry, draft.auth, draft.url],
  );
  const [loading, setLoading] = useState(!isCreateMode);
  const [isInitialized, setIsInitialized] = useState(false);
  const [liveRequest, setLiveRequest] = useState<Request | null>(null);

  const [sending, setSending] = useState(false);
  // Pressing Stop suppresses the Send/Stop tooltip until the pointer
  // leaves the button — the hint must not linger over the morph.
  const [sendTooltipSuppressed, setSendTooltipSuppressed] = useState(false);
  // In-flight send id — mints per Send, backs the Stop button and tags
  // the live stream frames the response panel tails.
  const activeSendIdRef = useRef<string | null>(null);
  const { live, beginStream, endStream, takeSseSession } = useLiveSendStream();
  // Session-only SSE stream timing (event timestamps, connect/end
  // instants) — retained past materialization for this editor's
  // lifetime so the event list keeps its times after Stop/close; never
  // persisted, so re-opened saved bodies render none.
  const [sseSession, setSseSession] = useState<SseStreamSession | null>(null);
  // Edit-mode mounts check the handoff stash: a draft saved to a
  // collection swaps tabs (remounting this editor) and parks its last
  // response there so the response panel survives the save.
  const [response, setResponse] = useState<ExecutedRequestSnapshot | null>(() =>
    !isCreateMode && requestUid ? takeHandoffResponse(requestUid) : null,
  );

  // Request/response split orientation — global, persisted preference
  // (see useRequestEditorLayout). `horizontal` = side-by-side,
  // `vertical` = stacked.
  const [layout, setLayout] = useRequestEditorLayout();

  // ── Live mirror integration ───────────────────────────────────
  //
  // Subscribe to broadcasts so concurrent commits land in `liveRequest`.
  // The reprime hook below replays into the draft when clean; conflicts
  // surface against the live snapshot when dirty.
  const editingScopeWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  // The request's own place on this device — kept at once by the place
  // button and the Settings tab's Runs on row, no part of the draft. A
  // request never saved has no uid to key it: its pick stays here until
  // the first Save hands it over.
  const place = useOwnExecutionPlace(editingScopeWorkspaceId, isCreateMode ? null : (requestUid ?? null));
  useEffect(() => {
    if (isCreateMode || !requestUid || !editingScopeWorkspaceId) return;
    const mirror = getRequestSyncMirrorForWorkspace(editingScopeWorkspaceId);
    const sync = () => {
      const entry = mirror.getRequestMirror(requestUid);
      setLiveRequest(entry?.request ?? null);
    };
    sync();
    return mirror.subscribeRequestMirror(requestUid, sync);
  }, [isCreateMode, requestUid, editingScopeWorkspaceId]);

  const draftCollection = useMemo(() => {
    const path = summary?.path;
    if (!path) return undefined;
    return requestCollections.find((c) => path.startsWith(`${c.path}/`));
  }, [summary?.path, requestCollections]);
  const draftCollectionId = draftCollection?.uid;

  // When this request is referenced by a single workflow step, surface
  // `{{step.X.Y}}` captures from strictly-earlier steps. Unique-binding
  // only: see `useRequestWorkflowStepContext` for why multi-binding
  // stays silent.
  const workflowStepCtx = useRequestWorkflowStepContext(requestUid);
  const suggestionContext = useMemo<AutoSuggestionContextValue>(
    () => ({ collectionId: draftCollectionId, workflowStep: workflowStepCtx, request: true }),
    [draftCollectionId, workflowStepCtx],
  );

  // Edit mode: load full request from SW. Create mode: nothing to load.
  const initializedUidRef = useRef<string | null>(null);

  // Structural projection of the draft — ONE projection feeds the
  // dirty fingerprint AND every per-knob / per-section unsaved
  // comparison below, so they can never disagree.
  const draftUpdates = useMemo(() => buildRequestUpdates(draft), [draft]);
  // The resolvability reading — the core scan over the same projection
  // (the executor's field list), one resolver pass per keystroke; it
  // feeds the tab dots, the URL bar's error status and the lifecycle
  // flag the footer pill and the Variable Scope panel read. The user
  // sees exactly which section's refs are broken (inline red-dashed
  // mirror + tab dots) before the send answers with the miss.
  const { sectionUnresolved, hasUnresolvedRefs, hasNoValueRefs, noValueInRun } = useSectionUnresolved(
    draftUpdates,
    draftCollectionId,
  );

  // Form-fingerprint: structural projection of the draft. Empty string
  // pre-init so useReprime has a stable input; `enabled` gates seeding
  // until the SW load completes.
  const formFingerprint = useMemo(
    () => (isInitialized ? stableStringify(draftUpdates) : ''),
    [draftUpdates, isInitialized],
  );

  // Conflict-baseline ref pattern (canonical recipe — see RuleEditor /
  // EnvironmentEditor / VaultEditor).
  const setBaselineRef = useRef<(e: Request) => void>(() => undefined);
  // Save-time merge baseline: snapshot of the request at the most
  // recent re-prime — feeds `mergeRequestForSave` so the save batch
  // only carries leaves the user actually edited.
  const baselineRequestRef = useRef<Request | null>(null);

  // Last-primed request — the saved side of every unsaved comparison
  // (per-knob settings dots, per-section tab tones). Stays null in
  // create mode (no baseline: every non-empty section is unsaved) and
  // advances with the conflict/merge baselines on every prime, so the
  // salmon tones clear the moment a save echoes back.
  const [savedRequest, setSavedRequest] = useState<Request | null>(null);

  const reprime = useReprime<Request>({
    liveEntity: liveRequest,
    scope: { entityType: REQUEST_ENTITY_TYPE, entityId: requestUid ?? null },
    enabled: isInitialized && !isCreateMode,
    formFingerprint,
    signature: (e) => stableStringify(canonicalRequestProjection(e)),
    populate: (e) => setDraft(draftFromRequest(e)),
    onPrimed: (e) => {
      setBaselineRef.current(e);
      baselineRequestRef.current = e;
      setSavedRequest(e);
    },
    handed: handedItemOf(REQUEST_ENTITY_TYPE),
  });
  // Create mode: dirty until Save mints the entity. Edit mode: hook owns
  // the `formFp !== primedFp` comparison (BC1 by construction).
  const isDirty = isCreateMode ? true : reprime.isDirty;

  // Saved side of the unsaved comparisons, in the same projection as
  // `draftUpdates`. Create mode compares against an empty draft.
  const savedUpdates = useMemo(
    () => (savedRequest ? canonicalRequestProjection(savedRequest) : buildRequestUpdates(emptyDraft())),
    [savedRequest],
  );
  // Create mode: the draft equals an empty one under the name the tab
  // opened with — nothing typed, picked, seeded or renamed — in the
  // projection every unsaved comparison reads.
  const [openingName] = useState(draftName);
  const blankFingerprint = useMemo(
    () => (isCreateMode ? stableStringify(savedUpdates) : null),
    [isCreateMode, savedUpdates],
  );
  const nothingTyped = formFingerprint === blankFingerprint && draftName === openingName;
  // Per-knob unsaved settings — feeds the Settings tab label and the
  // tab's row/group dots (the salmon tone outranks the neutral dot).
  const unsavedSettings = useMemo(
    () => unsavedSettingKeys(settingsSlice(draftUpdates), settingsSlice(savedUpdates)),
    [draftUpdates, savedUpdates],
  );
  // Per-section unsaved tones for the remaining tab labels.
  const unsavedTabSections = useMemo(() => unsavedSections(draftUpdates, savedUpdates), [draftUpdates, savedUpdates]);

  const conflicts = useRequestConflicts({
    liveRequest,
    isDirty,
    enabled: !isCreateMode,
  });
  setBaselineRef.current = conflicts.setBaseline;

  const [isConflictDialogOpen, setConflictDialogOpen] = useState(false);

  const {
    allConflicts,
    headerConflictBridge,
    paramConflictBridge,
    pathParamConflictBridge,
    handleKeepAllMine,
    handleUseAllSaved,
    handleResolveText,
    savedYaml,
    baseYaml,
    mineText,
  } = useRequestConflictSurface({
    liveRequest,
    draft,
    setDraft,
    conflicts,
    isInitialized,
    isConflictDialogOpen,
    baselineRequestRef,
  });

  // Init: load full request from SW. The seed flow is:
  //   setLiveRequest → useReprime sees liveEntity → onPrimed advances
  //   the conflict baseline + primedFingerprint via auto-rebase
  //   (formFp === liveFp after populate). No manual baseline plumbing.
  useEffect(() => {
    if (isCreateMode) {
      setIsInitialized(true);
      return;
    }
    if (!summary || !requestUid || initializedUidRef.current === requestUid) return;
    initializedUidRef.current = requestUid;
    setLoading(true);
    void getRequest(requestUid).then((full) => {
      if (full) {
        setDraft(draftFromRequest(full));
        setLiveRequest(full);
      }
      setLoading(false);
      setIsInitialized(true);
    });
  }, [isCreateMode, requestUid, summary, getRequest]);

  // ── Field focus publishing ───────────────────────────────────
  //
  // RequestUrlBar's EntityField wraps the URL + method inputs and
  // publishes through `useSetActiveFieldFocus` directly. Per-row cells
  // (Headers / Params) use the existing `data-field-path` ancestor
  // scheme — the EditableGridTable shell tags each cell with the
  // canonical schema path; this editor's onFocusCapture reads the path
  // off the focused element and routes it through the same context.
  // Order of precedence: EntityField (innermost capture wins) > sub-row
  // marker.
  const setActiveFieldFocus = useSetActiveFieldFocus();
  const handleEditorFocusCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      if (isCreateMode || !requestUid) return;
      const path = readFieldPath(e.target);
      if (!path) return;
      setActiveFieldFocus({ entityType: REQUEST_ENTITY_TYPE, entityId: requestUid, path });
    },
    [isCreateMode, requestUid, setActiveFieldFocus],
  );
  const handleEditorBlurCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      const next = e.relatedTarget as HTMLElement | null;
      if (next && e.currentTarget.contains(next)) return;
      setActiveFieldFocus(null);
    },
    [setActiveFieldFocus],
  );

  const handleSave = useCallback(async () => {
    // Save gate: a settings value the schema would reject never
    // reaches the wire. Refusing here keeps the editor dirty, so the
    // invalid experiment stays an unsaved draft the user can fix or
    // undo — instead of persisting bad data or claiming "Saved".
    const invalidSetting = firstInvalidRequestSetting(draft);
    if (invalidSetting !== null) {
      message.error(
        t('workbench.editors.request.toast.invalidSetting', { label: t(INVALID_SETTING_LABEL_KEY[invalidSetting]) }),
      );
      return;
    }
    if (isCreateMode) {
      onSaveDraft?.({
        name: draftName ?? 'New Request',
        description: draft.description.trim() ? draft.description : undefined,
        method: draft.method,
        url: draft.url,
        headers: rowsToHeaders(draft.headers),
        params: rowsToParams(draft.params),
        pathParams: rowsToPathParams(draft.pathParams),
        auth: draft.auth,
        body: draft.body,
        credentialsMode: draft.credentialsMode,
        followRedirects: draft.followRedirects,
        sslVerification: draft.sslVerification,
        tlsMinVersion: draft.tlsMinVersion,
        tlsMaxVersion: draft.tlsMaxVersion,
        tlsCipherSuites: draft.tlsCipherSuites,
        sniServerName: draft.sniServerName,
        httpVersion: draft.httpVersion,
        resolveToAddress: draft.resolveToAddress,
        clientCertificateRef: draft.clientCertificateRef,
        executionPlace: place.own,
        proxyMode: draft.proxyMode,
        proxyUrl: draft.proxyUrl,
        proxyCredentialRef: draft.proxyCredentialRef,
        unixSocketPath: draft.unixSocketPath,
        cookieJar: draft.cookieJar,
        timeoutMs: draft.timeoutMs,
        maxResponseBytes: draft.maxResponseBytes,
        maxRedirects: draft.maxRedirects,
        followOriginalHttpMethod: draft.followOriginalHttpMethod,
        followAuthorizationHeader: draft.followAuthorizationHeader,
        preRequestScript: draft.preRequestScript,
        postResponseScript: draft.postResponseScript,
        response,
      });
      return;
    }
    if (!requestUid || !isDirty) return;
    // Save-time per-field merge: rebases the form against the latest
    // canonical so the batch only carries leaves the user actually
    // edited. Closes the race window where a peer commit broadcasts
    // between the auto-merge effect's previous tick and this save.
    const updates = mergeRequestForSave(buildRequestUpdates(draft), baselineRequestRef.current, liveRequest);
    const result = await updateRequest(requestUid, updates);
    if (result.ok) {
      conflicts.clearDismissed();
      // Dirty derives from form-vs-canonical equality; the broadcast
      // echo brings live in line with form, auto-rebase clears.
    } else if (result.reason === 'not-found') {
      message.error(t('workbench.editors.request.toast.deletedOtherTab'));
    } else {
      message.error(
        'message' in result
          ? t('workbench.editors.request.toast.updateFailedDetail', { message: result.message })
          : t('workbench.editors.request.toast.updateFailed'),
      );
    }
  }, [
    isCreateMode,
    requestUid,
    draft,
    draftName,
    isDirty,
    liveRequest,
    response,
    updateRequest,
    onSaveDraft,
    conflicts,
    place.own,
    message,
    t,
  ]);

  const handleSaveSync = useCallback(() => {
    void handleSave();
  }, [handleSave]);

  // ── Duplicate snapshot ─────────────────────────────────────────
  // Publish a fn that projects the LIVE draft (incl. uncommitted edits)
  // into content-only request data so "Duplicate Tab" can seed a fresh
  // scratch. draft + name ride refs so the published closure stays
  // stable while always reading current values.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const requestNameRef = useRef('');
  requestNameRef.current = summary?.name ?? draftName ?? 'New Request';
  useEffect(() => {
    registerDuplicateRef?.(() => ({ name: requestNameRef.current, ...buildRequestUpdates(draftRef.current) }));
  }, [registerDuplicateRef]);

  const shell = useEditorShell({
    entityType: REQUEST_ENTITY_TYPE,
    entityId: requestUid ?? null,
    isDirty,
    nothingTyped,
    isComplete: liveRequest ? isRequestComplete(liveRequest) : undefined,
    isUnresolved: hasUnresolvedRefs,
    hasNoValue: hasNoValueRefs,
    noValueInRun,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });

  // Save Response — freeze the current exchange as an example under
  // this request. Captures the AUTHORED request shape (draft rows as
  // edited, variable refs unresolved) plus the executed response
  // snapshot; auth and scripts are deliberately excluded (see the
  // ResponseExample schema). The panel is handed it only where the
  // person may save one.
  const handleSaveResponse = useCallback(async () => {
    if (!maySaveResponse) return;
    if (!summary || !requestUid || !editingScopeWorkspaceId || !response || response.error !== null) return;
    const mirror = getResponseExampleSyncMirrorForWorkspace(editingScopeWorkspaceId);
    await mirror.hydrated;
    const name = nextExampleName(mirror, requestUid, summary.name);
    const result = await applyResponseExampleCreate(
      {
        requestPath: summary.path,
        example: {
          requestUid,
          name,
          capturedAt: new Date().toISOString(),
          request: {
            method: draft.method,
            url: draft.url,
            headers: rowsToHeaders(draft.headers),
            params: rowsToParams(draft.params),
            ...(draft.pathParams.length > 0 ? { pathParams: rowsToPathParams(draft.pathParams) } : {}),
            body: draft.body,
          },
          response: capturedResponseFromSnapshot(response),
        },
      },
      { workspaceId: editingScopeWorkspaceId, surfaceId: 'workbench' },
    );
    if (result.ok) {
      message.success(t('workbench.editors.request.toast.savedExample', { name }));
      onOpenResponseExample?.(result.responseExample.uid, name, requestUid);
    } else {
      message.error(
        'message' in result && result.message
          ? t('workbench.editors.request.toast.saveExampleFailedDetail', { message: result.message })
          : t('workbench.editors.request.toast.saveExampleFailed'),
      );
    }
  }, [
    maySaveResponse,
    summary,
    requestUid,
    editingScopeWorkspaceId,
    response,
    draft,
    message,
    onOpenResponseExample,
    t,
  ]);

  // The full-fidelity Request the executor channels consume, built from
  // the LIVE draft — shared by Send (test-fire without persisting) and
  // the ⋯ menu's Copy as cURL / fetch (snippet of the current edits,
  // saved or not).
  const buildDraftRequest = useCallback((): Request => {
    let path = summary?.path;
    if (!path) {
      const preferredCollection = preferredCollectionId
        ? requestCollections.find((c) => c.uid === preferredCollectionId)
        : null;
      const parentPath = preferredFolderPath ?? preferredCollection?.path ?? 'requests/draft';
      path = `${parentPath}/draft`;
    }

    return {
      schemaVersion: 5,
      uid: summary?.uid ?? 'draft',
      path,
      name: summary?.name ?? draftName ?? 'Draft',
      description: draft.description.trim() ? draft.description : undefined,
      method: draft.method,
      url: draft.url,
      headers: rowsToHeaders(draft.headers),
      params: rowsToParams(draft.params),
      pathParams: rowsToPathParams(draft.pathParams),
      auth: draft.auth,
      body: draft.body,
      credentialsMode: draft.credentialsMode,
      followRedirects: draft.followRedirects,
      sslVerification: draft.sslVerification,
      tlsMinVersion: draft.tlsMinVersion,
      tlsMaxVersion: draft.tlsMaxVersion,
      tlsCipherSuites: draft.tlsCipherSuites,
      sniServerName: draft.sniServerName,
      httpVersion: draft.httpVersion,
      resolveToAddress: draft.resolveToAddress,
      clientCertificateRef: draft.clientCertificateRef,
      proxyMode: draft.proxyMode,
      proxyUrl: draft.proxyUrl,
      proxyCredentialRef: draft.proxyCredentialRef,
      unixSocketPath: draft.unixSocketPath,
      cookieJar: draft.cookieJar,
      timeoutMs: draft.timeoutMs,
      maxResponseBytes: draft.maxResponseBytes,
      maxRedirects: draft.maxRedirects,
      followOriginalHttpMethod: draft.followOriginalHttpMethod,
      followAuthorizationHeader: draft.followAuthorizationHeader,
      // Test-fire must run the same pre-request / post-response scripts a
      // saved send would — without these the sandbox hooks are skipped and
      // the response panel never shows the script outcome.
      preRequestScript: draft.preRequestScript,
      postResponseScript: draft.postResponseScript,
    };
  }, [summary, draftName, draft, preferredCollectionId, preferredFolderPath, requestCollections]);

  // Where this Send runs — the shared reader; the place button names
  // the place. The request's own place is this device's pick (the
  // button and the Runs on row keep it at once); the global row sits
  // beneath it.
  const globalPlace = useSettingValue('requests.executionPlace');
  // The browser's cookie store never reaches a delegated socket — it
  // rides this surface's own fetch alone (`credentialsMode` on a
  // browser runtime). The app's jar is the context's and travels with
  // the delegating transport (Phase W), so it is never named. Named at
  // the control whenever the effective knob is on.
  const jarOn =
    (getCapability('requestRuntime')?.() ?? 'browser') !== 'node' &&
    (draft.credentialsMode ?? inheritedSettings.settings.credentialsMode) === 'include';
  const delegationKnobs = useMemo((): readonly PageSessionKnob[] => (jarOn ? ['cookieJar'] : []), [jarOn]);
  const executionPlace = useExecutionPlace({
    kind: 'http',
    preference: resolveExecutionPlacePreference(place.own, globalPlace),
    delegationKnobs,
    secretManagerReferences: useSecretManagerReferenceCount(draft),
  });
  // A delegated send's socket opens on a node place — its knobs are
  // live on the Settings tab, its sheet and its cookie rows the place's.
  const delegatedKnobs = executionPlace.state === 'ready' && executionPlace.reason.kind === 'delegated';
  // A send that will not run as configured — a chosen place this
  // surface cannot honour — is never sent here instead: Send goes
  // disabled under the hint that opens the picker (the sessions'
  // Connect posture), never a silent override of the choice.
  const placeBlocked = executionPlace.state !== 'ready';
  const [placeOpen, setPlaceOpen] = useState(false);
  const placeCopy = executionPlaceCopy(executionPlace, t);
  // A send the workspace's server would refuse the person is not
  // offered: no Send, and no other road into it.
  const maySend = sendOfferedAt(executionPlace, maySendAtServer);
  // The mock this request's address lands on: its chip after the
  // address, and the Response pane's word where nothing answered.
  const mockLanding = useMockLanding(editingScopeWorkspaceId, draft.url, draftCollectionId, executionPlace.place);

  const handleSend = useCallback(async () => {
    if (sending || !maySend) return;
    setSending(true);
    setResponse(null);

    const draftRequest = buildDraftRequest();
    // Mint the send id and open the live-stream feed BEFORE the RPC
    // goes out — the head frame can arrive while the call is pending.
    // The resolving snapshot supersedes every frame.
    const sendId = crypto.randomUUID();
    activeSendIdRef.current = sendId;
    setSseSession(null);
    beginStream(sendId);
    // The send names the tab's workspace — the host resolves and gates
    // it there, never against its own Active one (the session kinds'
    // page scope, for the two kinds a host executes itself).
    const snapshot = await execute({
      draft: draftRequest,
      sendId,
      ...(editingScopeWorkspaceId !== null ? { workspaceId: editingScopeWorkspaceId } : {}),
      ...(executionPlace.target !== null ? { executionPlace: executionPlace.target } : {}),
    });
    activeSendIdRef.current = null;
    // Take the SSE session timing (null for non-SSE sends) before the
    // stream state drops — the materialized event list joins its
    // timestamps onto the snapshot parse.
    const session = takeSseSession();
    endStream();
    setSending(false);
    setResponse(snapshot);
    setSseSession(session === null ? null : { ...session, endedAt: Date.now() });
  }, [
    sending,
    maySend,
    buildDraftRequest,
    execute,
    beginStream,
    endStream,
    takeSseSession,
    editingScopeWorkspaceId,
    executionPlace.target,
  ]);

  // Stop the in-flight send — the host aborts the exchange and the
  // pending `execute` above resolves with a snapshot materialized from
  // whatever arrived. Fire-and-forget: hosts without the streaming leg
  // reject the RPC and the send simply runs to completion as before.
  const handleStop = useCallback(() => {
    const sendId = activeSendIdRef.current;
    if (!sendId) return;
    hostBridge.call('abortRequestSend', { sendId }).catch(() => {});
  }, []);

  // ⌘/Ctrl+Enter sends from anywhere in the editor — same gate as the
  // Send button, and the same MORPH: while a send is in flight the
  // chord stops it instead. Capture phase so Send owns the chord even
  // when focus sits inside a Monaco surface (script editors, the
  // response body view, the filter input), all of which would
  // otherwise claim ⌘+Enter for insert-line-below and starve the
  // shortcut. Where no send is offered the chord stays the focused
  // field's own.
  const handleEditorKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey) || !maySend) return;
      e.preventDefault();
      e.stopPropagation();
      if (sending) {
        handleStop();
        return;
      }
      void handleSend();
    },
    [sending, maySend, handleSend, handleStop],
  );

  if (!isCreateMode && !summary) {
    return (
      <div style={{ padding: 24, textAlign: 'center' }}>
        <Text type="secondary">{t('workbench.editors.request.notFound')}</Text>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: 'center' }}>
        <Text type="secondary">
          <LoadingOutlined style={{ marginRight: 6 }} />
          {t('workbench.editors.request.loading')}
        </Text>
      </div>
    );
  }

  const tabItems = buildRequestTabItems(
    draft,
    sectionUnresolved,
    t,
    <ScriptsTabTag workspaceId={workspaceId} collectionUid={ancestry?.collection.uid} />,
    unsavedSettings,
    unsavedTabSections,
  );

  // Header consolidates the full URL row: method select + URL input in
  // the title (title has flex:1 so the URL input grows), Send in the
  // actions slot, Save standardized on the right. No separate URL bar
  // row below — frees ~40px of vertical space and puts the primary
  // interaction + save in a single line (request-name label dropped:
  // the tab pill already carries that identity).
  const headerTitle = (
    <RequestUrlBar
      draft={draft}
      setDraft={setDraft}
      onSend={() => void handleSend()}
      addressEnd={
        mockLanding !== null && (
          <MockLandingChip landing={mockLanding} workspaceId={editingScopeWorkspaceId} onOpenMock={onOpenMock} />
        )
      }
    />
  );

  // ⋯ menu — snippet copies of the CURRENT draft (unsaved edits
  // included), resolved host-side exactly as a Send would resolve them.
  const overflowItems: MenuProps['items'] = [
    {
      key: 'copy-as-curl',
      icon: <CopyOutlined />,
      label: t('workbench.editors.request.menu.copyAsCurl'),
      onClick: () => void copySnippet({ draft: buildDraftRequest() }, 'curl'),
    },
    {
      key: 'copy-as-fetch',
      icon: <CopyOutlined />,
      label: t('workbench.editors.request.menu.copyAsFetch'),
      onClick: () => void copySnippet({ draft: buildDraftRequest() }, 'fetch'),
    },
    // The explicit bridge to the GraphQL kind — a SAVED request whose
    // body already is GraphQL; unsaved edits would be lost, so a dirty
    // form is told to save first.
    ...(mayConvertToGraphql && summary !== null && isConvertibleToGraphql(summary)
      ? [
          {
            key: 'convert-to-graphql',
            icon: <SwapOutlined />,
            label: t('workbench.editors.request.convert.menu'),
            onClick: () => {
              if (isDirty) {
                message.warning(t('workbench.editors.request.convert.saveFirst'));
                return;
              }
              convertToGraphql(summary, (uid, name) => onOpenGraphqlRequest?.(uid, name));
            },
          },
        ]
      : []),
  ];

  const primaryAction = (
    <PlaceRequiredHint
      active={placeBlocked}
      resolution={executionPlace}
      reason={placeCopy.reason}
      onChoose={() => setPlaceOpen(true)}
    >
      <Tooltip
        placement="bottom"
        // Pressing Send/Stop suppresses the tooltip so the hint never
        // pops over the freshly morphed button; the wrapper's mouse-leave
        // re-arms it (antd fires no onOpenChange for an already-closed
        // tooltip, so leave is the one reliable reset signal). A blocked
        // place yields to the hint.
        open={sendTooltipSuppressed || placeBlocked ? false : undefined}
        title={
          sending ? (
            // The chord morphs with the button — ⌘/Ctrl+Enter stops an
            // in-flight send, so the Stop hint carries the same keycaps.
            <ShortcutHintTitle label={SEND_SHORTCUT}>
              {t('workbench.editors.request.send.stopTooltip')}
            </ShortcutHintTitle>
          ) : (
            <ShortcutHintTitle label={SEND_SHORTCUT}>{t('workbench.editors.request.send.label')}</ShortcutHintTitle>
          )
        }
      >
        <span style={{ display: 'inline-flex' }} onMouseLeave={() => setSendTooltipSuppressed(false)}>
          {sending ? (
            // Send morphs into Stop for EVERY in-flight send — streaming
            // or not. Stopping materializes a snapshot from whatever
            // arrived. The error token darkens one notch — a solid Stop
            // at the base error red reads glaring next to the muted
            // editor chrome.
            <ConfigProvider theme={{ token: { colorError: token.colorErrorActive } }}>
              <Button
                type="primary"
                danger
                icon={
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      width: 9,
                      height: 9,
                      borderRadius: 2,
                      background: 'currentcolor',
                    }}
                  />
                }
                size="small"
                data-testid="oh-request-stop"
                onClick={() => {
                  setSendTooltipSuppressed(true);
                  handleStop();
                }}
                style={{ fontSize: 11 }}
              >
                {t('workbench.editors.request.send.stop')}
              </Button>
            </ConfigProvider>
          ) : (
            <Button
              type="primary"
              icon={<CaretRightOutlined />}
              size="small"
              onClick={() => {
                setSendTooltipSuppressed(true);
                void handleSend();
              }}
              disabled={placeBlocked}
              style={{ fontSize: 11 }}
            >
              {t('workbench.editors.request.send.label')}
            </Button>
          )}
        </span>
      </Tooltip>
    </PlaceRequiredHint>
  );
  const headerActions = maySend ? primaryAction : undefined;
  const headerTrailing = (
    <ExecutionPlaceControl
      resolution={executionPlace}
      roster={executionPlace.roster}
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
            (e.g. the response empty state) land focus on this root
            instead of falling out to <body>, so the ⌘/Ctrl+Enter Send
            chord keeps working anywhere within the panel — and only
            within it. */}
        <div
          tabIndex={-1}
          style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', outline: 'none' }}
          onFocusCapture={handleEditorFocusCapture}
          onBlurCapture={handleEditorBlurCapture}
          onKeyDownCapture={handleEditorKeyDown}
        >
          <EditorHeader
            title={headerTitle}
            actions={headerActions} trailing={headerTrailing}
            overflowItems={overflowItems}
            shell={shell.headerProps}
          />

          <EntityConflictBanner
            count={allConflicts.size}
            forceVisible={hasDialogOnlyConflict(allConflicts)}
            onReview={() => setConflictDialogOpen(true)}
            onKeepAllMine={handleKeepAllMine}
            onUseAllSaved={handleUseAllSaved}
          />

          {needsSchemeNormalization(draft.url) && (
            <div
              style={{
                padding: '4px 16px',
                borderBottom: `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <Tooltip title={t('workbench.editors.request.schemeHint')} placement="bottomLeft">
                <span
                  style={{
                    fontSize: 11,
                    color: token.colorTextTertiary,
                    fontFamily: "'SF Mono', monospace",
                    cursor: 'help',
                  }}
                >
                  → {ensureScheme(draft.url.trim())}
                </span>
              </Tooltip>
            </div>
          )}

          {/* Editor / response split. The response pane is always
            attached so the user has a stable target before the first
            Send (empty-state hint until then). The divider is a draggable
            Allotment sash with per-pane minimums; orientation
            (`horizontal` side-by-side / `vertical` stacked) is a global
            persisted preference toggled from the Response header.

            Allotment captures its orientation at mount and ignores later
            `vertical` prop changes, so we remount on `layout` change via
            `key` (same discipline as the workbench EditorGroupRenderer).

            The sub-tab bar (Docs · Params · …) renders OUTSIDE the scroll
            container so it never participates in scrolling — simpler +
            more robust than `position: sticky`, and leaves child panes
            free to mount their own sticky rails (e.g. the Authorization
            tab's auth-type picker) without colliding with an outer sticky
            header. */}
          <div style={{ flex: 1, minHeight: 0 }}>
            {/* Inherits the editor region's standard split seam — the same
              6px colorBgLayout band the workbench paints between dock
              panels / editor leaves — so the request/response divider
              reads consistently with the rest of the shell. */}
            <Allotment key={layout} vertical={layout === 'vertical'} proportionalLayout separator>
              {/* Vertical (stacked) minimum leaves room for the tab bar +
                the fill editors' 100-120px floors, so at the sash's travel
                limit no tab needs a fallback scrollbar. */}
              <Allotment.Pane minSize={layout === 'vertical' ? 220 : 320} preferredSize="55%">
                <div
                  className="rules-thin-scrollbar"
                  style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}
                >
                  <div style={{ padding: '8px 16px 0' }}>
                    <Tabs
                      size="small"
                      activeKey={activeTab}
                      onChange={(k) => setActiveTab(k as TabKey)}
                      items={tabItems}
                      className="rules-request-tabs"
                      tabBarStyle={{ marginBottom: 0 }}
                    />
                  </div>
                  {/* Vertical padding rides on the inner wrapper, NOT the
                    scroll container: a `position: sticky; top: 0` header
                    inside (Params / Headers / Body tables) clips at the
                    scroll container's padding box but pins at its content
                    box, so a container `padding-top` leaves a gap above the
                    header where scrolled rows bleed through. With the
                    container's vertical padding at 0 the header pins flush
                    to the scrollport top; the inner padding just scrolls
                    away. */}
                  <div
                    style={{
                      flex: 1,
                      overflow: 'auto',
                      overscrollBehavior: 'none',
                      padding: '0 16px',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    {/* Grow-to-pane flex chain: the wrapper fills the
                      scrollport (`flex: 1 0 auto` — content height still
                      wins, so taller tabs scroll) and is a flex column so
                      pane-filling tabs (Scripts / Body / Docs editors)
                      can `flex: 1` and track the request/response divider
                      instead of sitting at a fixed height behind a
                      scrollbar. */}
                    <div style={{ padding: '10px 0', flex: '1 0 auto', display: 'flex', flexDirection: 'column' }}>
                      <RequestTabContent
                        tab={activeTab}
                        draft={draft}
                        setDraft={setDraft}
                        place={place}
                        headerConflictBridge={isCreateMode ? undefined : headerConflictBridge}
                        paramConflictBridge={isCreateMode ? undefined : paramConflictBridge}
                        pathParamConflictBridge={isCreateMode ? undefined : pathParamConflictBridge}
                        workspaceId={workspaceId}
                        onOpenPackageLibrary={onOpenPackageLibrary}
                        onNavigateTab={setActiveTab}
                        unsavedSettings={unsavedSettings}
                        unsavedSections={unsavedTabSections}
                        collection={draftCollection}
                        inheritedAuth={inheritedAuth}
                        ancestry={ancestry}
                        onOpenContainerAuth={onOpenContainerAuth}
                        ancestorScripts={ancestorScripts}
                        onOpenContainerScripts={onOpenContainerScripts}
                        inheritedSettings={inheritedSettings}
                        {...(delegatedKnobs ? { knobsRuntime: 'node' as const } : {})}
                        requestName={summary?.name}
                        mayCreateSpec={mayCreateSpec}
                      />
                    </div>
                  </div>
                </div>
              </Allotment.Pane>
              <Allotment.Pane minSize={layout === 'vertical' ? 120 : 280}>
                <ResponseLeafProvider workspaceId={workspaceId} collectionUid={ancestry?.collection.uid}>
                  <ResponsePanel
                    response={response}
                    sending={sending}
                    live={live}
                    sseSession={sseSession}
                    layout={layout}
                    onLayoutChange={setLayout}
                    onClear={() => setResponse(null)}
                    onExtractToWorkflow={
                      mode === 'request-edit' && requestUid && onExtractToWorkflow
                        ? (target) =>
                            onExtractToWorkflow(target, {
                              requestUid,
                              requestName: summary?.name ?? 'Request',
                              method: draft.method,
                            })
                        : undefined
                    }
                    onSaveResponse={
                      maySaveResponse && mode === 'request-edit' && summary
                        ? () => void handleSaveResponse()
                        : undefined
                    }
                    extractRequiresSave={isCreateMode}
                    mayCreateWorkflow={mayCreateWorkflow}
                    {...(maySend ? { onResend: () => void handleSend() } : {})}
                    failureNote={
                      mockLanding?.standing === 'not-running' && (
                        <MockNotRunningNote landing={mockLanding} workspaceId={editingScopeWorkspaceId} />
                      )
                    }
                  />
                </ResponseLeafProvider>
              </Allotment.Pane>
            </Allotment>
          </div>

          <EntityConflictDialog
            open={isConflictDialogOpen}
            savedText={savedYaml}
            mineText={mineText}
            baseText={baseYaml}
            language="yaml"
            onResolveText={handleResolveText}
            onClose={() => setConflictDialogOpen(false)}
          />
        </div>
      </SuggestionContextProvider>
    </EntityScopeProvider>
  );
};

export default RequestEditor;
