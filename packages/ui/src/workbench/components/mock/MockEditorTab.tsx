/**
 * MockEditorTab — a mock's tab: the editor of what the mock answers.
 * The header names the mock; under it the tab is one screen
 * (`MockScreen`). On the left what the mock answers: the Routes tab
 * holds its routes and their answers, the Settings tab its port, the
 * pages it lets call and the key it asks of a caller. Beside
 * it, always in view, what its run left: the Log tab holds the calls it
 * took, the State tab the lists it keeps while it runs. Each side shows
 * a tab of its own.
 *
 * The header starts and stops the mock where the request bar sends:
 * Start runs the SAVED mock at the place the button after Save names,
 * and is off under its hint where no place runs one. Before Start sits
 * the mock's address: the one that answers while the mock runs, and
 * while it is stopped the saved port's on the desktop app, quiet —
 * shown only where that app is the mock's place. While the mock runs a
 * save hands it what was saved, and unsaved edits are said not to run.
 * What kept a Start, a Stop or that hand-over from taking is one
 * sentence under the header. Where an address shows, the header's menu
 * keeps it as a variable: the app's own "Set as variable" window, opened
 * under the address with it filled in.
 *
 * A running mock is held against the saved one (`useMockCompare`): one
 * that differs — a save from another surface hands nothing over — is
 * told by the editors' warning banner with Update; values that differ
 * are a plain line with Refresh. Update carries the values too, so the
 * line shows only where the mock itself is the one saved.
 *
 * A place that judges the person says whose values the mock answers
 * with: the last to start it, update it or refresh them. For anyone
 * else a save hands the running mock nothing, and the banner and the
 * line say whose values Update or Refresh replaces with their own.
 *
 * Who a running mock answers is a plain line too, where it is more than
 * the person may think: at the workspace's server, anyone who holds the
 * address, until the mock asks a key; on a desktop app that reads no
 * key, every caller, though the saved mock asks one.
 *
 * Whether the devices on the network are answered is this device's
 * word, turned on the Settings tab and asked at Start; while the mock
 * runs on the desktop app one line says what they reach
 * (`MockOtherDevicesLine`).
 *
 * Where the mock runs at the workspace's server, the server judges the
 * person, and the tab follows its answers (`mock-run-offers`): one who
 * may not run a mock there has no Start, Stop, Update, Refresh or Clear,
 * the tab asks nothing of the running mock against the saved one, and a
 * call of the log opens masked for one who may not read it whole. What
 * runs, its address, its log and its state stay.
 *
 * The tab edits a draft and saves it whole in one batch
 * (`applyMockSave`). The draft is held against what was saved when its
 * edits began: what another surface saves meanwhile reaches every field
 * and route the draft left alone (`rebaseDraft`), and a save writes
 * only what the draft changed — so two surfaces on two routes keep
 * both, and two on one route keep the later save. That last case — a
 * field or a route the draft changed, saved elsewhere since — is told
 * by the editors' banner, with its two whole answers and the merge
 * dialog. A save is held back over a port that does not read: the write
 * would be refused whole. The mock's stored key rides the draft as it
 * was saved and is shown nowhere.
 *
 * What the mock answers has two faces, picked in the header as a spec's
 * are (`mock-face`): Visual, the Routes and Settings tabs, and Code, the
 * mock's file typed in (`MockCodeFace`). Both edit the one draft. While
 * the text does not read as the mock, the draft stays as it last read:
 * a save is held, and Visual waits, so nothing typed is dropped.
 */

import { ThunderboltOutlined } from '@ant-design/icons';
import { isMockCallerKey } from '@openheaders/core/mock';
import { isValidMockPort } from '@openheaders/core/schemas';
import { canonicalJson, MOCK_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Mock, MockRoute } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider, PresenceBadge, useLocalInstanceId } from '@openheaders/ui/shared/awareness';
import { EntityConflictBanner, EntityConflictDialog } from '@openheaders/ui/shared/conflicts';
import { handedItemOf, useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { useMocks } from '@openheaders/ui/shared/hooks/readers/useMocks';
import { applyMockSave } from '@openheaders/ui/shared/sync/mock-write-client';
import { Alert, App, Button, Empty, Tabs, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { executionPlaceCopy, type MockPlaceSubject } from '../../execution-place/execution-place-copy';
import ExecutionPlaceControl from '../../execution-place/ExecutionPlaceControl';
import { useRequestExecutionPlaces } from '../../execution-place/local-place';
import { PlaceRequiredHint } from '../../execution-place/PlaceRequiredHint';
import { useExecutionPlace } from '../../execution-place/useExecutionPlace';
import { type MockRunOffers, mockRunOffersAt } from '../../offers/mock-run-offers';
import { TabCount, toneDot } from '../request-editor/request-tab-items';
import FaceSwitch from '../shared/FaceSwitch';
import EditorHeader from '../shell/EditorHeader';
import { mockDot } from '../sidebar/icons';
import DismissLayer from '../template-input/DismissLayer';
import SetAsVariablePopover from '../template-input/SetAsVariablePopover';
import MockCodeFace from './MockCodeFace';
import MockLogTab from './MockLogTab';
import MockOtherDevicesLine from './MockOtherDevicesLine';
import MockRoutesTab from './MockRoutesTab';
import { MockAddress, MockRunButton } from './MockRunControls';
import MockScreen from './MockScreen';
import MockSettingsTab from './MockSettingsTab';
import MockStateTab from './MockStateTab';
import { type MockCodeProblem, mockCodeProblemSentence } from './mock-code';
import { setMockFace, useMockFace } from './mock-face';
import { type MockLogFilter, NO_LOG_FILTER } from './mock-log-filter';
import {
  answersWithOthersValues,
  isPortHeld,
  mockOlderSentence,
  mockReadRefusalSentence,
  mockRunFailureSentence,
  mockValuesSentence,
} from './mock-run-words';
import {
  conflictsAfter,
  type DraftConflicts,
  draftFingerprint,
  draftFromMock,
  draftWithSettings,
  type MockDraft,
  type MockSettings,
  NO_CONFLICTS,
  rebaseDraft,
  sameOrigins,
} from './mock-draft';
import { type MockCallToSend, type MockRouteRequest, requestOfMockCall, requestOfMockRoute } from './route-request';
import { type OpenedMockCall, useMockCalls, useWatchMockCalls } from './use-mock-calls';
import { useMockCompare } from './use-mock-compare';
import { useMockConflictResolution } from './use-mock-conflict-resolution';
import { useMockOtherDevices } from './use-mock-other-devices';
import { useMockRun } from './use-mock-run';
import { useMockState, useWatchMockState } from './use-mock-state';
import {
  mockAddressAt,
  useRunningMock,
  useRunningMocks,
  useRunningMocksReads,
  useWatchRunningMocks,
} from './use-running-mocks';

/** The left side's tabs: what the mock answers. */
type MockAnswersTab = 'routes' | 'settings';
/** The right side's tabs: what its run left. */
type MockRunTab = 'log' | 'state';

/** The draft, and what it is to tell of: the two change together when another surface saves. */
interface MockEditing {
  draft: MockDraft;
  conflicts: DraftConflicts;
}

const editingOf = (draft: MockDraft): MockEditing => ({ draft, conflicts: NO_CONFLICTS });

interface MockEditorTabProps {
  mockUid: string;
  workspaceId: string | null;
  /** The route the Routes tab shows — the tab's own record of it. */
  routeUid?: string;
  onSelectRoute?: (routeUid: string) => void;
  /** Start a request at the mock's address in a new tab. Absent = the tab offers none. */
  onOpenRequest?: (request: MockRouteRequest) => void;
  /** What the workspace's server answers the person about a mock's run — the tab's own where the mock runs there. */
  serverRunOffers: MockRunOffers;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
}

const signatureOf = (mock: Mock): string => draftFingerprint(draftFromMock(mock));

const MockEditorTab: React.FC<MockEditorTabProps> = ({
  mockUid,
  workspaceId,
  routeUid,
  onSelectRoute,
  onOpenRequest,
  serverRunOffers,
  onDirtyChange,
  registerSaveRef,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { message } = App.useApp();
  const localInstanceId = useLocalInstanceId();
  const mocks = useMocks(workspaceId);
  const mock = mocks.find((held) => held.uid === mockUid) ?? null;

  // The route shown is the tab's record where a tab keeps one, else this mount's own.
  const [pickedUid, setPickedUid] = useState<string | undefined>(routeUid);
  const [answersTab, setAnswersTab] = useState<MockAnswersTab>('routes');
  const [runTab, setRunTab] = useState<MockRunTab>('log');
  const face = useMockFace(mockUid);
  // What keeps the Code face's text from being the draft, while it does.
  const [codeProblem, setCodeProblem] = useState<MockCodeProblem | null>(null);
  // A route named from outside — its row in the sidebar — is shown on the Routes tab.
  const [namedUid, setNamedUid] = useState(routeUid);
  if (routeUid !== namedUid) {
    setNamedUid(routeUid);
    setAnswersTab('routes');
  }
  const [editing, setEditing] = useState<MockEditing | null>(() => (mock ? editingOf(draftFromMock(mock)) : null));
  const draft = editing?.draft ?? null;
  // What the draft is held against: the mock as saved when the draft last met it.
  const baseRef = useRef<MockDraft | null>(null);
  const formFingerprint = useMemo(() => (draft ? draftFingerprint(draft) : ''), [draft]);

  // Where a Start runs the mock: this device's pick for it, else the one place that runs mocks from here.
  const places = useRequestExecutionPlaces(workspaceId);
  const executionPlace = useExecutionPlace({ kind: 'mock', preference: places.placeOf(mockUid) ?? 'auto' });
  const placeSubject = useMemo(
    (): MockPlaceSubject => ({ kind: 'mock', roster: executionPlace.roster }),
    [executionPlace.roster],
  );
  const placeBlocked = executionPlace.state !== 'ready';
  // What the place the mock resolves to answers this person: a server judges them, the desktop app does not.
  const runOffers = mockRunOffersAt(executionPlace, serverRunOffers);
  const [placeOpen, setPlaceOpen] = useState(false);
  // What runs is read at the place this mock's Start goes to: another place may run it too, and is not this one.
  const placeBackendId = executionPlace.target?.backendId ?? null;
  const atServer = executionPlace.place === 'workspace-server';
  useWatchRunningMocks(workspaceId);
  const running = useRunningMock(workspaceId, placeBackendId, mockUid);
  const listRefused = useRunningMocks(workspaceId, placeBackendId).refused;
  // Whether this device starts the mock for the devices on its network too: asked of the desktop app,
  // which opens a port for the mock; a server's door is its administrator's.
  const otherDevices = useMockOtherDevices(workspaceId, mockUid);
  const run = useMockRun(workspaceId, mockUid, executionPlace.target, !atServer && otherDevices.on);
  const isRunning = running !== null;
  // Where the place says the mock answers with someone else's values, this person's save hands it
  // nothing: Update is theirs to press, told whose values it replaces.
  const valuesBy = running?.valuesBy;
  const othersValues = answersWithOthersValues(valuesBy);
  // The calls the mock took, read while its tab is open: the Log tab's count and its rows.
  useWatchMockCalls(workspaceId, mockUid, !placeBlocked, placeBackendId);
  const calls = useMockCalls(workspaceId, mockUid);
  const [openedCall, setOpenedCall] = useState<OpenedMockCall | null>(null);
  // The address kept as a variable: the window opens under the address it reads.
  const addressRef = useRef<HTMLSpanElement | null>(null);
  const [variableAnchor, setVariableAnchor] = useState<HTMLElement | null>(null);
  // What narrows the Log: this tab's own, kept while it is open — through the State tab and a new Start.
  const [logFilter, setLogFilter] = useState<MockLogFilter>(NO_LOG_FILTER);
  // The lists the mock keeps, read while the State tab is the right side's shown one.
  useWatchMockState(workspaceId, mockUid, runTab === 'state' && !placeBlocked, placeBackendId);
  const state = useMockState(workspaceId, mockUid);
  // The running mock held against the saved one — not while this tab's own save is on its way to it.
  const [handingOver, setHandingOver] = useState(false);
  const savedMock = useMemo(() => (mock === null ? '' : canonicalJson(mock)), [mock]);
  const { activeEnvironmentId } = useEnvironments();
  const listReads = useRunningMocksReads(workspaceId, placeBackendId);
  const compared = useMockCompare(workspaceId, mockUid, placeBackendId, {
    startedAt: running?.startedAt ?? null,
    listReads,
    saved: savedMock,
    environmentId: activeEnvironmentId ?? null,
    handingOver,
    offered: runOffers.run,
  });

  const { isDirty } = useReprime<Mock>({
    liveEntity: mock,
    scope: { entityType: MOCK_ENTITY_TYPE, entityId: mock?.uid ?? null },
    enabled: mock !== null,
    formFingerprint,
    signature: signatureOf,
    populate: (saved) => setEditing(editingOf(draftFromMock(saved))),
    onPrimed: (saved) => {
      baseRef.current = draftFromMock(saved);
    },
    handed: handedItemOf(MOCK_ENTITY_TYPE),
  });

  // Another surface saved while this draft holds edits: the draft takes
  // what it left alone, keeps what it changed — telling of each change
  // the save crossed — and is held against the mock as it now stands.
  useEffect(() => {
    if (mock === null) return;
    const saved = draftFromMock(mock);
    const base = baseRef.current;
    baseRef.current = saved;
    if (base === null || draftFingerprint(base) === draftFingerprint(saved)) return;
    setEditing((current) =>
      current === null
        ? current
        : {
            draft: rebaseDraft(base, current.draft, saved),
            conflicts: conflictsAfter(current.conflicts, base, current.draft, saved),
          },
    );
  }, [mock]);

  const settle = useCallback((settled: MockDraft) => setEditing(editingOf(settled)), []);
  const {
    count: conflictCount,
    isConflictDialogOpen,
    setConflictDialogOpen,
    handleKeepAllMine,
    handleUseAllSaved,
    handleResolveText,
    savedText,
    baseText,
    mineText,
  } = useMockConflictResolution({ mock, draft, conflicts: editing?.conflicts ?? NO_CONFLICTS, onResolve: settle });

  const handleSave = useCallback(async () => {
    if (mock === null || draft === null || workspaceId === null) return;
    // The text shown is not the draft: a save would write something other than what is read.
    if (codeProblem !== null) {
      message.error(mockCodeProblemSentence(codeProblem, t));
      return;
    }
    if (!isValidMockPort(draft.port)) {
      message.error(t('workbench.editors.request.toast.invalidSetting', { label: t('workbench.editors.mock.port') }));
      return;
    }
    // A key asked with no secret picked, or a reference that does not read: the write would be refused whole.
    if (draft.callerKey !== undefined && !isMockCallerKey(draft.callerKey)) {
      message.error(
        t('workbench.editors.request.toast.invalidSetting', {
          label: t('workbench.editors.mock.settings.callerKeySecret'),
        }),
      );
      return;
    }
    // A save while the mock runs hands the running mock what was saved — an Update, sent where one is
    // offered, by the person whose values it answers with.
    const handsOver = isRunning && runOffers.run && !othersValues;
    setHandingOver(handsOver);
    try {
      const result = await applyMockSave(mock.uid, baseRef.current ?? draftFromMock(mock), draft, {
        workspaceId,
        surfaceId: 'workbench',
      });
      if (result.ok) {
        if (handsOver) await run.update();
        return;
      }
      message.error(
        result.reason === 'not-found'
          ? t('workbench.editors.mock.deletedElsewhere')
          : t('workbench.editors.mock.saveFailed'),
      );
    } finally {
      setHandingOver(false);
    }
  }, [mock, draft, workspaceId, codeProblem, message, t, isRunning, runOffers.run, othersValues, run.update]);
  const handleSaveSync = useCallback(() => void handleSave(), [handleSave]);

  const shell = useEditorShell({
    entityType: MOCK_ENTITY_TYPE,
    entityId: mock?.uid ?? null,
    // A text that does not read is typing no save holds yet: the tab is not "Saved" over it.
    isDirty: isDirty || codeProblem !== null,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });

  const savedRoutes = mock?.routes;
  const draftRoutes = draft?.routes;
  const routesUnsaved = useMemo(
    () =>
      savedRoutes !== undefined &&
      draftRoutes !== undefined &&
      canonicalJson(savedRoutes) !== canonicalJson(draftRoutes),
    [savedRoutes, draftRoutes],
  );

  if (mock === null) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('workbench.editors.mock.notFound')} />
      </div>
    );
  }
  if (draft === null) return null;

  const editDraft = (patch: Partial<MockDraft>) =>
    setEditing((current) => (current === null ? current : { ...current, draft: { ...current.draft, ...patch } }));
  const setRoutes = (routes: MockRoute[]) => editDraft({ routes });
  const setDraft = (next: MockDraft) =>
    setEditing((current) => (current === null ? current : { ...current, draft: next }));
  // A press that asks for a tab of the Visual face shows that face — where the text reads.
  const showVisual = () => {
    if (codeProblem === null) setMockFace(mockUid, 'visual');
  };
  const setSettings = (settings: MockSettings) =>
    setEditing((current) =>
      current === null ? current : { ...current, draft: draftWithSettings(current.draft, settings) },
    );
  const selectRoute = (uid: string) => {
    setPickedUid(uid);
    onSelectRoute?.(uid);
  };
  const settingsUnsaved =
    draft.port !== mock.port ||
    !sameOrigins(draft.allowedOrigins, mock.allowedOrigins) ||
    draft.callerKey !== mock.callerKey;
  // Unsaved edits run once saved only for the person whose save hands them over.
  const quietLine =
    listRefused !== null
      ? mockReadRefusalSentence(listRefused, t, atServer)
      : isRunning && isDirty && !othersValues
        ? t('workbench.editors.mock.run.unsaved')
        : null;
  // The address the header shows: the one that answers while the mock runs; before Start the saved
  // port's, where the mock's place answers it there — an address a caller here can use. A place that
  // answers a mock at a path of its own address gives that path at Start, so none shows before it.
  const startsAtSavedPort = executionPlace.state === 'ready' && executionPlace.mocksAddress === undefined;
  const address = mockAddressAt(mock.port, running, executionPlace);
  // A request at the address, where there is one and the tab can open a request.
  const openRequest =
    address === null || onOpenRequest === undefined
      ? undefined
      : () => {
          const request = requestOfMockRoute(mock, address, null);
          if (request !== null) onOpenRequest(request);
        };
  // A call of the Log sent again at the address, under the same two conditions.
  const openCall =
    address === null || onOpenRequest === undefined
      ? undefined
      : (call: MockCallToSend) => {
          const request = requestOfMockCall(mock, address, call);
          if (request !== null) onOpenRequest(request);
        };
  const runsOlder = compared?.mock === 'different';
  const valuesChanged = compared?.mock === 'same' && compared.values === 'different';
  // Who the running mock answers. At a server the address is all a caller needs, unless the mock holds
  // callers to a key. A desktop app that reads no key says nothing of one: the saved mock runs there
  // and answers without it.
  const heldToKey = running?.requiresKey === true;
  const openToAddress = atServer && isRunning && !heldToKey;
  const keyUnchecked =
    !atServer && isRunning && !heldToKey && mock.callerKey !== undefined && compared?.mock === 'same';

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <div
        className="oh-mock-editor"
        style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
        data-testid="mock-editor"
      >
        <EditorHeader
          title={
            <>
              {/* The header's one dot is the address's; the name carries it where no address shows. */}
              {address === null && mockDot(isRunning)}
              {/* In a narrow pane the name is cut short, never wrapped. */}
              <Typography.Text strong ellipsis style={{ fontSize: 13, minWidth: 0 }}>
                {mock.name}
              </Typography.Text>
              <PresenceBadge entityType={MOCK_ENTITY_TYPE} entityId={mock.uid} excludeInstanceId={localInstanceId} />
            </>
          }
          actions={
            <>
              <FaceSwitch
                face={face}
                onChange={(next) => setMockFace(mockUid, next)}
                testId="mock-face"
                visualDisabled={codeProblem !== null}
              />
              {address !== null && (
                <MockAddress ref={addressRef} address={address} running={isRunning} onOpenRequest={openRequest} />
              )}
              {runOffers.run && (
                <PlaceRequiredHint
                  active={placeBlocked}
                  resolution={executionPlace}
                  reason={executionPlaceCopy(executionPlace, t, placeSubject).reason}
                  onChoose={() => setPlaceOpen(true)}
                  subject={placeSubject}
                >
                  <MockRunButton
                    running={isRunning}
                    busy={run.busy}
                    blocked={placeBlocked}
                    onStart={() => void run.start()}
                    onStop={() => void run.stop()}
                  />
                </PlaceRequiredHint>
              )}
            </>
          }
          trailing={
            <ExecutionPlaceControl
              kind="mock"
              resolution={executionPlace}
              roster={executionPlace.roster}
              preference={places.placeOf(mockUid) ?? 'auto'}
              onPick={(role) => void places.setPlace(mockUid, role ?? undefined)}
              open={placeOpen}
              onOpenChange={setPlaceOpen}
            />
          }
          overflowItems={
            // Where the header shows an address, the menu keeps it as a variable of the person's naming.
            address === null
              ? undefined
              : [
                  {
                    key: 'set-as-variable',
                    label: <span data-testid="mock-set-as-variable">{t('shared.templateInput.setAsVariable')}</span>,
                    onClick: () => setVariableAnchor(addressRef.current),
                  },
                ]
          }
          shell={shell.headerProps}
        />
        {variableAnchor !== null &&
          address !== null &&
          createPortal(
            <DismissLayer onClose={() => setVariableAnchor(null)}>
              <SetAsVariablePopover
                anchorEl={variableAnchor}
                initialValue={address}
                onClose={() => setVariableAnchor(null)}
              />
            </DismissLayer>,
            document.body,
          )}
        {run.failure !== null && (
          <Alert
            type="error"
            showIcon
            banner
            closable
            onClose={run.dismiss}
            data-testid="mock-run-refusal"
            title={mockRunFailureSentence(run.failure, t, atServer)}
            action={
              // A server answers every mock behind one port of its own: another port is nothing a Start can ask of it.
              isPortHeld(run.failure) && !atServer ? (
                <Button size="small" data-testid="mock-start-other-port" onClick={() => void run.start(0)}>
                  {t('workbench.editors.mock.run.otherPort')}
                </Button>
              ) : undefined
            }
          />
        )}
        {runsOlder && (
          <Alert
            icon={<ThunderboltOutlined />}
            type="warning"
            showIcon
            banner
            data-testid="mock-older-version"
            title={mockOlderSentence(valuesBy, t)}
            action={
              <Button size="small" type="primary" data-testid="mock-update" onClick={() => void run.update()}>
                {t('workbench.editors.mock.run.update')}
              </Button>
            }
          />
        )}
        {quietLine !== null && (
          <div className="oh-mock-run-line" data-testid="mock-run-line">
            {quietLine}
          </div>
        )}
        {valuesChanged && (
          <div className="oh-mock-run-line" data-testid="mock-values-line">
            {mockValuesSentence(valuesBy, t)}
            <Button type="link" size="small" data-testid="mock-refresh-values" onClick={() => void run.refresh()}>
              {t('workbench.editors.mock.run.refresh')}
            </Button>
          </div>
        )}
        {openToAddress && (
          <div className="oh-mock-run-line" data-testid="mock-open-line">
            {t('workbench.editors.mock.run.anyoneWithAddress')}
            <Button
              type="link"
              size="small"
              data-testid="mock-require-key"
              onClick={() => {
                setAnswersTab('settings');
                showVisual();
              }}
            >
              {t('workbench.editors.mock.settings.callerKey')}
            </Button>
          </div>
        )}
        {keyUnchecked && (
          <div className="oh-mock-run-line" data-testid="mock-key-unchecked-line">
            {t('workbench.editors.mock.run.keyUnchecked')}
          </div>
        )}
        {!atServer && running !== null && (
          <MockOtherDevicesLine running={running} asked={otherDevices.on} onStartAgain={() => void run.start()} />
        )}
        {/* No field of the tab carries a chip of its own, so one conflict shows the banner too. */}
        <EntityConflictBanner
          count={conflictCount}
          forceVisible
          onReview={() => setConflictDialogOpen(true)}
          onKeepAllMine={handleKeepAllMine}
          onUseAllSaved={handleUseAllSaved}
        />
        <MockScreen
          answers={
            face === 'code' ? (
              <MockCodeFace
                mock={mock}
                saved={savedMock}
                draft={draft}
                fingerprint={formFingerprint}
                routeUid={routeUid ?? pickedUid}
                problem={codeProblem}
                onDraft={setDraft}
                onProblem={setCodeProblem}
              />
            ) : (
              <>
                <Tabs
                  className="oh-mock-tabs"
                  size="small"
                  activeKey={answersTab}
                  onChange={(key) => setAnswersTab(key === 'settings' ? 'settings' : 'routes')}
                  items={[
                    {
                      key: 'routes',
                      label: (
                        <span data-testid="mock-tab-routes">
                          {t('workbench.editors.mock.routes.title')}
                          {toneDot(false, routesUnsaved, false)}
                        </span>
                      ),
                    },
                    {
                      key: 'settings',
                      label: (
                        <span data-testid="mock-tab-settings">
                          {t('workbench.editors.mock.settings.title')}
                          {toneDot(false, settingsUnsaved, false)}
                        </span>
                      ),
                    },
                  ]}
                />
                {answersTab === 'routes' ? (
                  <MockRoutesTab
                    routes={draft.routes}
                    onChange={setRoutes}
                    selectedUid={routeUid ?? pickedUid}
                    onSelect={selectRoute}
                  />
                ) : (
                  <MockSettingsTab
                    value={draft}
                    saved={mock}
                    onChange={setSettings}
                    otherDevices={startsAtSavedPort ? otherDevices : undefined}
                  />
                )}
              </>
            )
          }
          run={
            <>
              <Tabs
                className="oh-mock-tabs"
                size="small"
                activeKey={runTab}
                onChange={(key) => setRunTab(key === 'state' ? 'state' : 'log')}
                items={[
                  {
                    key: 'log',
                    label: (
                      <span data-testid="mock-tab-log">
                        {t('workbench.editors.mock.log.title')}
                        {calls.calls.length > 0 && <TabCount n={calls.calls.length} />}
                      </span>
                    ),
                  },
                  {
                    key: 'state',
                    label: <span data-testid="mock-tab-state">{t('workbench.editors.mock.state.title')}</span>,
                  },
                ]}
              />
              {runTab === 'log' ? (
                <MockLogTab
                  workspaceId={workspaceId}
                  mock={mock}
                  backendId={placeBackendId}
                  atServer={atServer}
                  callView={runOffers.rawCalls ? 'raw' : 'masked'}
                  running={isRunning}
                  onOpenRequest={openRequest}
                  onOpenCall={openCall}
                  reading={calls}
                  opened={openedCall}
                  onOpen={setOpenedCall}
                  filter={logFilter}
                  onFilterChange={setLogFilter}
                  onOpenRoute={(uid) => {
                    selectRoute(uid);
                    setAnswersTab('routes');
                  }}
                />
              ) : (
                <MockStateTab
                  mock={mock}
                  running={isRunning}
                  reading={state}
                  atServer={atServer}
                  mayClear={runOffers.run}
                  onClear={() => void run.clear()}
                />
              )}
            </>
          }
        />
        <EntityConflictDialog
          open={isConflictDialogOpen}
          savedText={savedText}
          mineText={mineText}
          baseText={baseText}
          onResolveText={handleResolveText}
          onClose={() => setConflictDialogOpen(false)}
        />
      </div>
    </EntityScopeProvider>
  );
};

export default MockEditorTab;
