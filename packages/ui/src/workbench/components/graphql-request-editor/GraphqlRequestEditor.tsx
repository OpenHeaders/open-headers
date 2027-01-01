/**
 * GraphqlRequestEditor — tab body for one GraphqlRequest entity, in the
 * family's own chrome: EditorHeader ONE row = the endpoint URL + the
 * operation select (shown only when the document holds more than one
 * operation — it writes `operationName`) + the Query button (the HTTP
 * Send ⇄ Stop morph and the ⌘/Ctrl+Enter chord verbatim; no method
 * select, the transport is fixed), then the eight tabs — Docs · Query
 * (the docs explorer over the resolved schema + the Monaco `graphql`
 * editor fed the same schema + the Variables drawer) · Authorization
 * (the HTTP mask + the ancestor pool: a GraphQL request presents as
 * `http` to the auth mask) · Headers (own rows + the auto trio) ·
 * Schema (the source select: introspection through the compile, a
 * linked `graphql` Spec, an imported file) · Scripts (the frozen HTTP
 * pair, labelled Before query / After response) · Settings (the HTTP
 * tab as kind `http` — the container's `http` slice on the ancestor
 * plane) · Spec (last, behind the family's divider: the `graphql` spec
 * binding — the request's own link or its collection's, the drift; the
 * Schema tab reads the same link as its spec source) — and the HTTP
 * response pane BELOW (the HTTP editor's split, never a drawer) with
 * the GraphQL `errors[]` / `extensions` strip tags.
 *
 * Query test-fires the LIVE draft: the executing host compiles the
 * entity ONCE into its HTTP send (`executeGraphqlRequest`), so the
 * answer IS an HTTP snapshot with the auth / inherited-settings /
 * script attribution the pane already renders. A picked SUBSCRIPTION
 * is the one operation that leaves the POST: Query opens it over the
 * WebSocket plane (`executeGraphqlSubscription` — the URL derived, the
 * `graphql-transport-ws` client mounted), the WebSocket session pane
 * replaces the HTTP response pane with the subscription's phase and
 * events leading its strip, and Query morphs to Stop (the client's
 * `complete`, then the clean close). Save Response freezes
 * the exchange as an HTTP `ResponseExample` marked `requestKind:
 * 'graphql'`, nested under this request. Dirty derives from
 * form-vs-canonical equality via `useReprime` (never setDirty); saves
 * flow through the RequestsContext's `updateGraphqlRequest`.
 *
 * The editor takes the LIVE entity — `GraphqlRequestEditorTab`
 * resolves the tab's uid and renders the not-found panel in its place
 * when the request is gone — so every hook here runs on every render.
 */

import { CaretRightOutlined, CopyOutlined } from '@ant-design/icons';
import { hostBridge } from '@openheaders/core/bridge';
import { resolveExecutionPlacePreference } from '@openheaders/core/execution-place';
import {
  censusDocument,
  compileGraphqlRequest,
  parseDocument,
  selectedOperation,
  toHttpRequest,
  wireOperationName,
} from '@openheaders/core/graphql';
import { collectGraphqlTemplateGroups } from '@openheaders/core/live';
import { GRAPHQL_REQUEST_ENTITY_TYPE } from '@openheaders/core/sync';
import type { ExecutedRequestSnapshot, GraphqlRequest as GraphqlRequestEntity } from '@openheaders/core/types';
import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { getResponseExampleSyncMirrorForWorkspace } from '@openheaders/ui/context';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider } from '@openheaders/ui/shared/awareness';
import { handedItemOf, useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import { stableStringify } from '@openheaders/ui/shared/forms';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useSecretManagerReferenceCount } from '@openheaders/ui/shared/secret-manager-references';
import { isMac } from '@openheaders/ui/shared/platform';
import {
  applyResponseExampleCreate,
  nextExampleName,
} from '@openheaders/ui/shared/sync/response-example-write-client';
import { applySpecCreate } from '@openheaders/ui/shared/sync/spec-write-client';
import { Allotment } from 'allotment';
import { App, Button, ConfigProvider, type MenuProps, Select, Tabs, Tooltip, theme } from 'antd';
import type React from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { ResponseLeafProvider } from '../../hooks/ResponseLeafContext';
import { useCopyRequestSnippet } from '../../hooks/useCopyRequestSnippet';
import {
  ancestorScriptLevels,
  findRequestAncestry,
  resolveInheritedAuthFor,
  settingsChainOf,
} from '../request-container/ancestry';
import AuthorizationTab from '../request-editor/AuthorizationTab';
import DocsTab from '../request-editor/DocsTab';
import { TabDot } from '../request-editor/request-tab-items';
import { graphqlResponseFacts } from '../request-editor/response/graphql-response';
import MockLandingChip, { MockNotRunningNote } from '../mock/MockLandingChip';
import { useMockLanding } from '../mock/use-mock-landing';
import ResponsePanel from '../request-editor/response/ResponsePanel';
import ScriptsTab from '../request-editor/ScriptsTab';
import ScriptsTabTag from '../request-editor/ScriptsTabTag';
import SettingsTab, { type RequestSettingsDraft } from '../request-editor/SettingsTab';
import { type SseStreamSession, useLiveSendStream } from '../request-editor/useLiveSendStream';
import { useRequestEditorLayout } from '../request-editor/useRequestEditorLayout';
import { capturedResponseFromSnapshot } from '../response-example/example-draft';
import type { OpenContainerScripts } from '../script-editor/AncestorScriptsLine';
import { scriptSlotValuesOf, withScriptSlot } from '../script-editor/script-slots';
import ExecutionPlaceControl from '../../execution-place/ExecutionPlaceControl';
import { useOwnExecutionPlace } from '../../execution-place/local-place';
import { executionPlaceCopy } from '../../execution-place/execution-place-copy';
import { PlaceRequiredHint } from '../../execution-place/PlaceRequiredHint';
import { useExecutionPlace } from '../../execution-place/useExecutionPlace';
import { sendOfferedAt } from '../../offers/send-offers';
import { useSettingValue } from '../../settings/hooks';
import EditorHeader from '../shell/EditorHeader';
import {
  type InheritedSettingsView,
  inheritedSettingsViewFor,
  NO_INHERITED_SETTINGS,
} from '../shared/inherited-settings/inherited-settings';
import SpecTabLabel from '../shared/SpecTabLabel';
import { useUnresolvedTemplateGroups } from '../shared/unresolved-template-groups';
import { useUnsavedWork } from '../shared/use-unsaved-work';
import { createImportedGraphqlSpecSeed } from '../specs/spec-scaffold';
import WsSessionPane from '../websocket-request-editor/WsSessionPane';
import {
  buildGraphqlRequestUpdates,
  canonicalGraphqlRequestProjection,
  draftEntity,
  draftFromGraphqlRequest,
  type GraphqlDraft,
  graphqlSettingsSlice,
} from './draft';
import GraphqlHeadersTab from './GraphqlHeadersTab';
import { type AutoSuggestionContextValue, SuggestionContextProvider, TemplateInput } from '../template-input';
import GraphqlQueryTab from './GraphqlQueryTab';
import GraphqlSchemaTab from './GraphqlSchemaTab';
import GraphqlSpecTab from './GraphqlSpecTab';
import GraphqlSubscriptionTags from './GraphqlSubscriptionTags';
import { introspectionFailureText } from './graphql-introspection-copy';
import { graphqlSchemaFault } from './graphql-schema-fault';
import {
  graphqlSubscriptionEndTone,
  graphqlSubscriptionPulse,
  useGraphqlSubscriptionState,
} from './graphql-subscription';
import { useGraphqlSchema } from './use-graphql-schema';
import { useGraphqlSpecBinding } from './useGraphqlSpecBinding';
import { useGraphqlSubscriptionPlane } from './useGraphqlSubscriptionPlane';

const QUERY_SHORTCUT = isMac ? '⌘↵' : 'Ctrl+Enter';

export interface GraphqlRequestEditorProps {
  /** The live request — resolved by the tab; the editor never renders without one. */
  entity: GraphqlRequestEntity;
  workspaceId: string | null;
  /** Open a saved response example in its viewer tab — called right
   *  after "Save Response" mints one so the frozen exchange is
   *  immediately inspectable. */
  onOpenResponseExample?: (uid: string, name: string, requestUid: string) => void;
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
  /** Show a mock's tab — the chip of the mock this request's endpoint lands on opens it. */
  onOpenMock?: (uid: string, name: string) => void;
  /** Whether the person may make a spec — a schema file is imported as one. */
  mayImportSpec: boolean;
  /** Whether the person may save a response as an example — the response pane's Save Response. */
  maySaveResponse: boolean;
  /** What the workspace's server answers the person for a send — read only where the send goes to it. */
  maySendAtServer: boolean;
  /** Handed in while no collection holds the request: Save hands the
   *  request over as the form stands, to be given a place. */
  onSaveUnsaved?: (request: GraphqlRequestEntity) => void;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

/** The Settings tab hands back the whole slice — every knob lands on
 *  the draft explicitly, so a cleared knob reads `undefined` (the
 *  tri-state) instead of keeping a stale value. */
function withSettings(draft: GraphqlDraft, next: RequestSettingsDraft): GraphqlDraft {
  return {
    ...draft,
    credentialsMode: next.credentialsMode,
    followRedirects: next.followRedirects,
    sslVerification: next.sslVerification,
    tlsMinVersion: next.tlsMinVersion,
    tlsMaxVersion: next.tlsMaxVersion,
    tlsCipherSuites: next.tlsCipherSuites,
    sniServerName: next.sniServerName,
    httpVersion: next.httpVersion,
    resolveToAddress: next.resolveToAddress,
    clientCertificateRef: next.clientCertificateRef,
    proxyMode: next.proxyMode,
    proxyUrl: next.proxyUrl,
    proxyCredentialRef: next.proxyCredentialRef,
    unixSocketPath: next.unixSocketPath,
    cookieJar: next.cookieJar,
    timeoutMs: next.timeoutMs,
    maxResponseBytes: next.maxResponseBytes,
    maxRedirects: next.maxRedirects,
    followOriginalHttpMethod: next.followOriginalHttpMethod,
    followAuthorizationHeader: next.followAuthorizationHeader,
  };
}

const GraphqlRequestEditor: React.FC<GraphqlRequestEditorProps> = ({
  entity,
  workspaceId,
  onOpenResponseExample,
  onOpenContainerAuth,
  onOpenContainerScripts,
  onOpenContainerSettings,
  onOpenPackageLibrary,
  onOpenMock,
  mayImportSpec,
  maySaveResponse,
  maySendAtServer,
  onSaveUnsaved,
  onDirtyChange,
  registerSaveRef,
}) => {
  const { token } = theme.useToken();
  const { message: toast } = App.useApp();
  const t = useT();
  const { collections, collectionTrees, folders, updateGraphqlRequest, executeGraphql } = useRequests();
  const unsaved = onSaveUnsaved !== undefined;
  const editingScopeWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  const copySnippet = useCopyRequestSnippet();

  const [draft, setDraft] = useState<GraphqlDraft>(() => draftFromGraphqlRequest(entity));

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
  const ancestorScripts = useMemo(() => ancestorScriptLevels(ancestry), [ancestry]);
  // The HTTP slice of the chain — a GraphQL request is an HTTP send
  // for the settings rule (the wire-family law).
  const inheritedSettings = useMemo<InheritedSettingsView>(
    () =>
      ancestry
        ? inheritedSettingsViewFor('http', settingsChainOf(ancestry), 'request', onOpenContainerSettings)
        : { ...NO_INHERITED_SETTINGS, onOpenSource: onOpenContainerSettings },
    [ancestry, onOpenContainerSettings],
  );
  const [activeTab, setActiveTab] = useState('query');
  // The Query tab's explorer pane, folded or not — here so a tab switch keeps it (the WS rail's owner).
  const [explorerCollapsed, setExplorerCollapsed] = useState(false);

  // ── Spec binding + schema plane ──────────────────────────────────
  // The binding (the request's own link, else its collection's) is the
  // Spec tab's and the schema's spec source alike; the resolved schema
  // feeds the explorer, the editor services and the variables
  // validation; introspection rides the compile.
  const specs = useGraphqlSpecBinding(workspaceId, ancestry?.collection, draft);
  // The request's own place is this device's pick, kept at once by the
  // place button and the Runs on row — one pick for both operation
  // kinds; the query's reader and the subscription plane's read it over
  // the global row. Where a query runs is the HTTP send's reader; the
  // introspection rides the query's target.
  const place = useOwnExecutionPlace(workspaceId, entity.uid);
  const globalPlace = useSettingValue('requests.executionPlace');
  const placePreference = resolveExecutionPlacePreference(place.own, globalPlace);
  const queryPlace = useExecutionPlace({
    kind: 'graphql-query',
    preference: placePreference,
    secretManagerReferences: useSecretManagerReferenceCount(draft),
  });
  // The mock the endpoint lands on: its chip after the endpoint, and
  // the Response pane's word where nothing answered a query.
  const mockLanding = useMockLanding(editingScopeWorkspaceId, draft.url, ancestry?.collection.uid, queryPlace.place);
  const schemaState = useGraphqlSchema({
    entity,
    draft,
    workspaceId,
    binding: specs.binding,
    executionPlace: queryPlace.target,
    executeGraphql,
  });
  // The schema's fetch is a send by the query's road, offered where the
  // query's is and there is a workspace to keep its answer under: both
  // tabs are handed it only then. A chosen place that cannot take the
  // send takes no fetch either — the press stands greyed, never sent
  // from here instead.
  const introspect =
    sendOfferedAt(queryPlace, maySendAtServer) && workspaceId !== null
      ? () => void schemaState.introspect()
      : undefined;
  const introspectBlockedReason = queryPlace.state !== 'ready' ? executionPlaceCopy(queryPlace, t).reason : null;
  // The last introspection's failure, as the explorer's card says it.
  const introspectionError =
    schemaState.failure === null ? null : introspectionFailureText(schemaState.failure, t);
  // What stands in the way of the schema, as the Schema tab's dot
  // follows it (the card is the column's own reading of the same).
  const schemaFault = graphqlSchemaFault(schemaState, specs.binding, t);
  const schemaFileInputRef = useRef<HTMLInputElement>(null);
  const handleImportSchema = useCallback(() => schemaFileInputRef.current?.click(), []);
  // The import's two entry points take it only where the person may
  // make a spec, asked again when the file is picked.
  const importSchema = mayImportSpec ? handleImportSchema : undefined;
  // An SDL / introspection file lands as a `graphql` Spec (the synced
  // form) and links here — the gRPC editor's .proto import recipe.
  const handleSchemaFilePicked = useCallback(
    async (file: File) => {
      if (!workspaceId || !mayImportSpec) return;
      const text = await file.text().catch((err: Error) => err);
      if (text instanceof Error) {
        toast.error(t('workbench.editors.graphql.schema.importReadFailed', { message: text.message }));
        return;
      }
      const name = file.name.replace(/\.(graphql|gql|graphqls|json)$/i, '') || file.name;
      const result = await applySpecCreate(
        { spec: createImportedGraphqlSpecSeed(name, file.name, text) },
        { workspaceId, surfaceId: 'workbench' },
      );
      if (!result.ok) {
        toast.error(t('workbench.editors.graphql.schema.importFailed'));
        return;
      }
      setDraft((d) => ({ ...d, specLink: { specUid: result.spec.uid } }));
      toast.success(t('workbench.editors.graphql.schema.imported', { name }));
    },
    [workspaceId, mayImportSpec, toast, t],
  );

  // ONE parse of the document per keystroke — the Query tab's prettify
  // / generate gestures, the operation select and the send all read it.
  const parsed = useMemo(() => parseDocument(draft.query), [draft.query]);
  const census = useMemo(() => (parsed.document === null ? null : censusDocument(parsed.document)), [parsed]);
  // The select's choices: the document's named operations. It shows
  // only when there is more than one operation — with one, the wire
  // carries no name (the census's rule).
  const operationNames = useMemo(
    () => (census === null ? [] : census.operations.flatMap((entry) => (entry.name === null ? [] : [entry.name]))),
    [census],
  );
  const showOperationSelect = census !== null && census.operations.length > 1;
  const wireOperation =
    census === null
      ? undefined
      : wireOperationName(census, draft.operationName === '' ? undefined : draft.operationName);
  // The operation Query runs — a subscription leaves the POST for the
  // WebSocket plane (the census's pick rule, so the wire and the
  // button agree).
  const pickedOperation = census === null ? null : selectedOperation(census, wireOperation);
  const isSubscription = pickedOperation?.operation === 'subscription';

  // Structural projection of the draft — ONE projection feeds the
  // dirty fingerprint AND the resolvability reading below.
  const draftUpdates = useMemo(() => buildGraphqlRequestUpdates(draft), [draft]);
  const formFingerprint = useMemo(() => stableStringify(draftUpdates), [draftUpdates]);
  // The resolvability reading — the core scan over the same projection
  // (the compile's field list: what the one POST carries), one resolver
  // pass per keystroke; it feeds the tab dots, the endpoint's error
  // status and the lifecycle flag the footer pill and the Variable
  // Scope panel read.
  const templateGroups = useMemo(() => collectGraphqlTemplateGroups(draftUpdates), [draftUpdates]);
  const { unresolvedGroups, hasUnresolvedRefs, hasNoValueRefs, noValueInRun } = useUnresolvedTemplateGroups(
    templateGroups,
    ancestry?.collection.uid,
  );

  const reprime = useReprime({
    liveEntity: entity,
    scope: { entityType: GRAPHQL_REQUEST_ENTITY_TYPE, entityId: entity.uid },
    enabled: true,
    formFingerprint,
    signature: (e: GraphqlRequestEntity) => stableStringify(canonicalGraphqlRequestProjection(e)),
    populate: (e: GraphqlRequestEntity) => setDraft(draftFromGraphqlRequest(e)),
    handed: handedItemOf(GRAPHQL_REQUEST_ENTITY_TYPE),
  });
  const { isDirty, nothingTyped } = useUnsavedWork(unsaved, entity.name, reprime.isDirty);

  // ── Save ─────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (onSaveUnsaved !== undefined) {
      onSaveUnsaved(draftEntity(entity, draft));
      return;
    }
    if (!isDirty) return;
    const result = await updateGraphqlRequest(entity.uid, buildGraphqlRequestUpdates(draft));
    if (result.ok) return;
    if (result.reason === 'not-found') {
      toast.error(t('workbench.editors.graphql.toast.deletedOtherTab'));
    } else {
      toast.error(
        result.message
          ? t('workbench.editors.graphql.toast.updateFailedDetail', { message: result.message })
          : t('workbench.editors.graphql.toast.updateFailed'),
      );
    }
  }, [entity, isDirty, draft, onSaveUnsaved, updateGraphqlRequest, toast, t]);

  const handleSaveSync = useCallback(() => {
    void handleSave();
  }, [handleSave]);

  const shell = useEditorShell({
    entityType: GRAPHQL_REQUEST_ENTITY_TYPE,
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

  // ── Query (the HTTP Send recipe) ─────────────────────────────────
  const [sending, setSending] = useState(false);
  // Pressing Stop suppresses the Query/Stop tooltip until the pointer
  // leaves the button — the hint must not linger over the morph.
  const [queryTooltipSuppressed, setQueryTooltipSuppressed] = useState(false);
  // In-flight send id — mints per Query, backs the Stop button and tags
  // the live stream frames the response panel tails.
  const activeSendIdRef = useRef<string | null>(null);
  const { live, beginStream, endStream, takeSseSession } = useLiveSendStream();
  const [sseSession, setSseSession] = useState<SseStreamSession | null>(null);
  const [response, setResponse] = useState<ExecutedRequestSnapshot | null>(null);
  const [layout, setLayout] = useRequestEditorLayout();
  // The `errors[]` / `extensions` facts of the answer — derived once per
  // snapshot; an error snapshot carries no body to read.
  const graphqlFacts = useMemo(
    () => (response === null || response.error !== null ? null : graphqlResponseFacts(response)),
    [response],
  );

  // ── The subscription plane (a picked `subscription` operation) ──
  const subscription = useGraphqlSubscriptionPlane({
    preference: placePreference,
    entity,
    draft,
    operationName: wireOperation,
    sslVerification: draft.sslVerification ?? inheritedSettings.settings.sslVerification ?? true,
    workspaceId,
    maySendAtServer,
  });
  const subscriptionState = useGraphqlSubscriptionState(subscription.live, subscription.snapshot);
  const subscriptionPaneOpen = subscription.live !== null || subscription.snapshot !== null;
  const inFlight = sending || subscription.inFlight;
  const executionPlace = isSubscription ? subscription.executionPlace : queryPlace;
  // A query or a subscription the workspace's server would refuse the
  // person is not offered: no Query, and no other road into it — each
  // is withheld where it is drawn.
  const maySend = sendOfferedAt(executionPlace, maySendAtServer);

  const handleQuery = useCallback(async () => {
    if (inFlight) return;
    if (isSubscription) {
      if (subscription.disabledReason !== null) return;
      // The session pane takes the response slot — a settled HTTP
      // answer clears with it.
      setResponse(null);
      await subscription.handleSubscribe();
      return;
    }
    subscription.handleClear();
    setSending(true);
    setResponse(null);
    // Mint the send id and open the live-stream feed BEFORE the RPC
    // goes out — the head frame can arrive while the call is pending.
    const sendId = crypto.randomUUID();
    activeSendIdRef.current = sendId;
    setSseSession(null);
    beginStream(sendId);
    // The query names the tab's workspace — the HTTP send's rule.
    const snapshot = await executeGraphql({
      draft: draftEntity(entity, draft),
      sendId,
      ...(editingScopeWorkspaceId !== null ? { workspaceId: editingScopeWorkspaceId } : {}),
      ...(queryPlace.target !== null ? { executionPlace: queryPlace.target } : {}),
    });
    activeSendIdRef.current = null;
    const session = takeSseSession();
    endStream();
    setSending(false);
    setResponse(snapshot);
    setSseSession(session === null ? null : { ...session, endedAt: Date.now() });
  }, [
    entity,
    inFlight,
    isSubscription,
    subscription,
    draft,
    executeGraphql,
    beginStream,
    endStream,
    takeSseSession,
    editingScopeWorkspaceId,
    queryPlace.target,
  ]);

  // Stop the in-flight query — the host aborts the exchange and the
  // pending `executeGraphql` resolves with a snapshot materialized from
  // whatever arrived. An open subscription stops through its own
  // plane (the client's complete, then the clean close).
  const handleStop = useCallback(() => {
    if (subscription.inFlight) {
      subscription.handleStop();
      return;
    }
    const sendId = activeSendIdRef.current;
    if (!sendId) return;
    hostBridge.call('abortRequestSend', { sendId }).catch(() => {});
  }, [subscription]);

  // ⌘/Ctrl+Enter queries from anywhere in the editor — the same MORPH as
  // the button: while a query is in flight the chord stops it. Capture
  // phase so Query owns the chord even when focus sits inside a Monaco
  // surface (the document, the variables, the scripts). Where no query
  // is offered the chord stays the focused field's own.
  const handleEditorKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey) || !maySend) return;
      e.preventDefault();
      e.stopPropagation();
      if (inFlight) {
        handleStop();
        return;
      }
      void handleQuery();
    },
    [inFlight, maySend, handleQuery, handleStop],
  );

  // Save Response — freeze the current exchange as an example under
  // this request: the AUTHORED request shape as the compile sends it
  // (POST, the envelope body, variable refs unresolved) plus the
  // executed response, marked `requestKind: 'graphql'` so the readers
  // know the parent kind. Auth and scripts stay excluded (the
  // ResponseExample schema's law). The pane is handed it only where
  // the person may save one.
  const handleSaveResponse = useCallback(async () => {
    if (!maySaveResponse || !editingScopeWorkspaceId || !response || response.error !== null) return;
    const mirror = getResponseExampleSyncMirrorForWorkspace(editingScopeWorkspaceId);
    await mirror.hydrated;
    const name = nextExampleName(mirror, entity.uid, entity.name);
    const compiled = toHttpRequest(draftEntity(entity, draft));
    const result = await applyResponseExampleCreate(
      {
        requestPath: entity.path,
        example: {
          requestUid: entity.uid,
          requestKind: 'graphql',
          name,
          capturedAt: new Date().toISOString(),
          request: {
            method: compiled.method,
            url: compiled.url,
            headers: compiled.headers,
            params: compiled.params,
            body: compiled.body,
          },
          response: capturedResponseFromSnapshot(response),
        },
      },
      { workspaceId: editingScopeWorkspaceId, surfaceId: 'workbench' },
    );
    if (result.ok) {
      toast.success(t('workbench.editors.request.toast.savedExample', { name }));
      onOpenResponseExample?.(result.responseExample.uid, name, entity.uid);
    } else {
      toast.error(
        'message' in result && result.message
          ? t('workbench.editors.request.toast.saveExampleFailedDetail', { message: result.message })
          : t('workbench.editors.request.toast.saveExampleFailed'),
      );
    }
  }, [maySaveResponse, entity, editingScopeWorkspaceId, response, draft, toast, onOpenResponseExample, t]);

  // Header: the endpoint in the title slot beside the operation select
  // (no method select — every GraphQL operation is one POST), Query in
  // the actions slot next to the standardized Save.
  const headerTitle = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
      {/* The endpoint rides the variable plane (the WS target row's
        dress): `{{refs}}` paint, suggest and flag — the compiled POST
        resolves the URL through the HTTP pipeline. */}
      <TemplateInput
        value={draft.url}
        onChange={(url) => setDraft((d) => ({ ...d, url }))}
        placeholder={t('workbench.editors.graphql.urlPlaceholder')}
        size="small"
        flagUnresolved
        expandOnFocus
        style={{ flex: 1, minWidth: 0, fontFamily: "'SF Mono', monospace", fontSize: 12 }}
        data-testid="graphql-url-input"
      />
      {mockLanding !== null && (
        <MockLandingChip landing={mockLanding} workspaceId={editingScopeWorkspaceId} onOpenMock={onOpenMock} />
      )}
      {showOperationSelect && (
        <Tooltip title={t('workbench.editors.graphql.operation.tooltip')} placement="bottom">
          <Select
            size="small"
            style={{ width: 160, flexShrink: 0 }}
            value={wireOperation}
            placeholder={t('workbench.editors.graphql.operation.placeholder')}
            options={operationNames.map((name) => ({ value: name, label: name }))}
            onChange={(name: string) => setDraft((d) => ({ ...d, operationName: name }))}
            data-testid="graphql-operation-select"
          />
        </Tooltip>
      )}
    </div>
  );

  // ⋯ menu — snippet copies of the CURRENT draft through the compile
  // (one POST of the envelope, the operation pick applied), resolved
  // host-side exactly as a Query would resolve it.
  const overflowItems: MenuProps['items'] = [
    {
      key: 'copy-as-curl',
      icon: <CopyOutlined />,
      label: t('workbench.editors.request.menu.copyAsCurl'),
      onClick: () => void copySnippet({ draft: compileGraphqlRequest(draftEntity(entity, draft)) }, 'curl'),
    },
    {
      key: 'copy-as-fetch',
      icon: <CopyOutlined />,
      label: t('workbench.editors.request.menu.copyAsFetch'),
      onClick: () => void copySnippet({ draft: compileGraphqlRequest(draftEntity(entity, draft)) }, 'fetch'),
    },
  ];

  // A subscription that cannot open on this host names why on the
  // button — the honest disabled posture, never a silent no-op.
  // A query whose chosen place this surface cannot honour is never
  // sent here instead — the same disabled posture under the hint.
  const queryDisabledReason = isSubscription
    ? subscription.disabledReason
    : queryPlace.state !== 'ready'
      ? executionPlaceCopy(queryPlace, t).reason
      : null;
  const placeBlocked = executionPlace.state !== 'ready';
  const primaryAction = (
    <PlaceRequiredHint
      active={placeBlocked}
      resolution={executionPlace}
      reason={queryDisabledReason ?? ''}
      onChoose={() => setPlaceOpen(true)}
    >
      <Tooltip
        placement="bottom"
        open={queryTooltipSuppressed ? false : undefined}
        title={
          placeBlocked ? null : queryDisabledReason !== null ? (
            queryDisabledReason
          ) : inFlight ? (
            <ShortcutHintTitle label={QUERY_SHORTCUT}>
              {t(
                isSubscription
                  ? 'workbench.editors.graphql.subscription.stopTooltip'
                  : 'workbench.editors.graphql.query.stopTooltip',
              )}
            </ShortcutHintTitle>
          ) : (
            <ShortcutHintTitle label={QUERY_SHORTCUT}>
              {t(
                isSubscription
                  ? 'workbench.editors.graphql.subscription.tooltip'
                  : 'workbench.editors.graphql.query.label',
              )}
            </ShortcutHintTitle>
          )
        }
      >
        <span style={{ display: 'inline-flex' }} onMouseLeave={() => setQueryTooltipSuppressed(false)}>
          {inFlight ? (
            // Query morphs into Stop for every in-flight send — the HTTP
            // editor's recipe, error token darkened one notch.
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
                data-testid="graphql-stop-button"
                onClick={() => {
                  setQueryTooltipSuppressed(true);
                  handleStop();
                }}
                style={{ fontSize: 11 }}
              >
                {t('workbench.editors.graphql.query.stop')}
              </Button>
            </ConfigProvider>
          ) : (
            <Button
              size="small"
              type="primary"
              icon={<CaretRightOutlined />}
              onClick={() => {
                setQueryTooltipSuppressed(true);
                void handleQuery();
              }}
              style={{ fontSize: 11 }}
              disabled={queryDisabledReason !== null}
              data-testid="graphql-query-button"
            >
              {t('workbench.editors.graphql.query.label')}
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
        {/* tabIndex -1: clicks on non-focusable space land focus on this
            root instead of <body>, so the ⌘/Ctrl+Enter chord keeps
            working anywhere within the editor — and only within it. */}
        <div
          tabIndex={-1}
          style={{
            display: 'flex',
            flexDirection: 'column',
            background: token.colorBgContainer,
            height: '100%',
            overflow: 'hidden',
            outline: 'none',
          }}
          onKeyDownCapture={handleEditorKeyDown}
        >
          <EditorHeader
            title={headerTitle}
            actions={headerActions} trailing={headerTrailing}
            overflowItems={overflowItems}
            shell={shell.headerProps}
          />
          <input
            ref={schemaFileInputRef}
            type="file"
            accept=".graphql,.gql,.graphqls,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleSchemaFilePicked(file);
            }}
            data-testid="graphql-schema-file-input"
          />
          {/* Editor / response split — the HTTP editor's layout: the
              response pane is always attached below (or beside), the
              orientation is the shared persisted preference, and
              Allotment remounts on `layout` (it captures its orientation
              at mount). */}
          <div style={{ flex: 1, minHeight: 0 }}>
            <Allotment key={layout} vertical={layout === 'vertical'} proportionalLayout separator>
              <Allotment.Pane minSize={layout === 'vertical' ? 220 : 320} preferredSize="55%">
                <div
                  className="rules-thin-scrollbar"
                  style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}
                >
                  <div style={{ padding: '0 12px' }}>
                    <Tabs
                      activeKey={activeTab}
                      onChange={setActiveTab}
                      size="small"
                      tabBarStyle={{ marginBottom: 0 }}
                      // The red dot flags a tab whose fields carry an
                      // unresolved `{{ref}}` (the HTTP tab catalog's tier).
                      items={[
                        { key: 'docs', label: t('workbench.editors.graphql.tab.docs') },
                        {
                          key: 'query',
                          label: (
                            <span>
                              {t('workbench.editors.graphql.tab.query')}
                              {unresolvedGroups.has('query') && <TabDot tone="error" />}
                            </span>
                          ),
                        },
                        {
                          key: 'authorization',
                          label: (
                            <span>
                              {t('workbench.editors.graphql.tab.authorization')}
                              {unresolvedGroups.has('auth') && <TabDot tone="error" />}
                            </span>
                          ),
                        },
                        {
                          key: 'headers',
                          label: (
                            <span>
                              {t('workbench.editors.graphql.tab.headers')}
                              {unresolvedGroups.has('headers') && <TabDot tone="error" />}
                            </span>
                          ),
                        },
                        {
                          key: 'schema',
                          label: (
                            <>
                              {t('workbench.editors.graphql.tab.schema')}
                              {schemaFault !== null && <TabDot tone="error" />}
                            </>
                          ),
                        },
                        {
                          key: 'scripts',
                          label: (
                            <span>
                              {t('workbench.editors.graphql.tab.scripts')}
                              <ScriptsTabTag workspaceId={workspaceId} collectionUid={ancestry?.collection.uid} />
                            </span>
                          ),
                        },
                        {
                          key: 'settings',
                          label: (
                            <span>
                              {t('workbench.editors.graphql.tab.settings')}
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
                      {activeTab === 'query' && (
                        <GraphqlQueryTab
                          draft={draft}
                          setDraft={setDraft}
                          parsed={parsed}
                          schema={schemaState.schema}
                          explorerCollapsed={explorerCollapsed}
                          onExplorerCollapsedChange={setExplorerCollapsed}
                          sources={{
                            canIntrospect: draft.url.trim() !== '',
                            blocked: introspectBlockedReason !== null,
                            introspecting: schemaState.introspecting,
                            onIntrospect: introspect,
                            refreshable: schemaState.choice === 'introspection',
                            error: introspectionError,
                            onUseSpec: () => setActiveTab('spec'),
                            onImportSchema: importSchema,
                          }}
                        />
                      )}
                      {activeTab === 'authorization' && (
                        <AuthorizationTab
                          auth={draft.auth}
                          onChange={(auth) => setDraft((d) => ({ ...d, auth }))}
                          inheritedFrom={inheritedAuth}
                          ancestry={ancestry}
                          url={draft.url}
                          onOpenContainerAuth={onOpenContainerAuth}
                        />
                      )}
                      {activeTab === 'headers' && (
                        <GraphqlHeadersTab
                          rows={draft.headers}
                          onChange={(headers) => setDraft((d) => ({ ...d, headers }))}
                          auth={draft.auth}
                          inheritedFrom={inheritedAuth}
                        />
                      )}
                      {activeTab === 'schema' && (
                        <GraphqlSchemaTab
                          state={schemaState}
                          specs={specs}
                          specLink={draft.specLink}
                          url={draft.url}
                          onIntrospect={introspect}
                          blockedReason={introspectBlockedReason}
                          onLinkSpec={(specUid) => setDraft((d) => ({ ...d, specLink: { specUid } }))}
                          onUnlinkSpec={() => setDraft((d) => ({ ...d, specLink: undefined }))}
                          onImportSchema={importSchema}
                        />
                      )}
                      {activeTab === 'scripts' && (
                        <ScriptsTab
                          scope="request"
                          requestKind="graphql"
                          scripts={scriptSlotValuesOf(draft)}
                          onScriptChange={(kind, value) => setDraft((d) => withScriptSlot(d, kind, value))}
                          slotLabels={{
                            'pre-request': 'workbench.editors.graphql.scripts.beforeQuery',
                            'post-response': 'workbench.editors.graphql.scripts.afterResponse',
                          }}
                          workspaceId={workspaceId}
                          onOpenPackageLibrary={onOpenPackageLibrary}
                          ancestorScripts={ancestorScripts}
                          onOpenContainerScripts={onOpenContainerScripts}
                        />
                      )}
                      {activeTab === 'settings' && (
                        <SettingsTab
                          scope="request"
                          workspaceId={workspaceId}
                          inherited={inheritedSettings}
                          {...(queryPlace.state === 'ready' && queryPlace.reason.kind === 'delegated'
                            ? { knobsRuntime: 'node' as const }
                            : {})}
                          value={graphqlSettingsSlice(draft)}
                          onChange={(next) => setDraft((d) => withSettings(d, next))}
                          place={place}
                        />
                      )}
                      {activeTab === 'spec' && (
                        <GraphqlSpecTab
                          state={schemaState}
                          specs={specs}
                          specLink={draft.specLink}
                          url={draft.url}
                          onIntrospect={introspect}
                          blockedReason={introspectBlockedReason}
                          onLinkSpec={(specUid) => setDraft((d) => ({ ...d, specLink: { specUid } }))}
                          onUnlinkSpec={() => setDraft((d) => ({ ...d, specLink: undefined }))}
                          onImportSchema={importSchema}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </Allotment.Pane>
              <Allotment.Pane minSize={layout === 'vertical' ? 120 : 280}>
                <ResponseLeafProvider workspaceId={workspaceId} collectionUid={ancestry?.collection.uid}>
                  {subscriptionPaneOpen ? (
                    // The subscription's session pane — the WebSocket
                    // editor's, the protocol's facts leading its strip. No
                    // Save Response: an HTTP example carries a status the
                    // session never had.
                    <WsSessionPane
                      live={subscription.live}
                      snapshot={subscription.snapshot}
                      timing={subscription.timing}
                      pulse={graphqlSubscriptionPulse(
                        subscriptionState,
                        subscription.live,
                        subscription.snapshot,
                        subscription.timing,
                      )}
                      {...(subscription.snapshot !== null
                        ? {
                            endTone: graphqlSubscriptionEndTone(
                              subscriptionState,
                              subscription.snapshot,
                              subscription.timing,
                            ),
                          }
                        : {})}
                      hostNotice={subscription.hostNotice}
                      flavor="raw"
                      title={t('workbench.editors.graphql.subscription.paneTitle')}
                      leadingTags={
                        <GraphqlSubscriptionTags state={subscriptionState} live={subscription.live !== null} />
                      }
                      onClear={subscription.handleClear}
                      {...(maySend ? { onReconnect: () => void handleQuery() } : {})}
                    />
                  ) : (
                    <ResponsePanel
                      response={response}
                      sending={sending}
                      live={live}
                      sseSession={sseSession}
                      layout={layout}
                      onLayoutChange={setLayout}
                      onClear={() => setResponse(null)}
                      onSaveResponse={maySaveResponse ? () => void handleSaveResponse() : undefined}
                      {...(maySend ? { onResend: () => void handleQuery() } : {})}
                      graphql={graphqlFacts}
                      failureNote={
                        mockLanding?.standing === 'not-running' && (
                          <MockNotRunningNote landing={mockLanding} workspaceId={editingScopeWorkspaceId} />
                        )
                      }
                    />
                  )}
                </ResponseLeafProvider>
              </Allotment.Pane>
            </Allotment>
          </div>
        </div>
      </SuggestionContextProvider>
    </EntityScopeProvider>
  );
};

export default GraphqlRequestEditor;
