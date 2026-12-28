// @vitest-environment jsdom
/**
 * A mock's tab where the mock runs at the workspace's server, which
 * judges the person: one the server answers has the whole run — Start,
 * Stop, the question of the running mock against the saved one with its
 * Update, Clear, and a call opened whole — and one it would refuse has
 * none of it: no Start and no Stop, nothing asked of the running mock,
 * no Update and no Refresh, the State tab's lists with no Clear, a call
 * of the log opened masked, and a save that hands nothing over. What
 * runs, its address, its log and its state stay, and so does the place
 * button. A role taken while the tab is open takes the controls with
 * it. Where the mock runs on the desktop app nothing follows the
 * server's answers, and the address shows before Start; at the server
 * it shows only while the mock answers.
 *
 * The place is the real reader's answer over a browser surface's facts,
 * handed to the tab through the place hook.
 */

import {
  getHostBridge,
  type HostBridge,
  type MockCallRowWire,
  type MockCompareAnswer,
  type MockListStateWire,
  type MockStartAnswer,
  type RunningMockWire,
  setHostBridge,
} from '@openheaders/core/bridge';
import {
  type ExecutionPlaceFacts,
  type ExecutionPlaceRequest,
  resolveExecutionPlaceFromFacts,
} from '@openheaders/core/execution-place';
import { requireHostStorage, wsKeys } from '@openheaders/core/storage';
import type { Mock } from '@openheaders/core/types';
import { __resetMockCallsStoreForTests } from '@openheaders/ui/workbench/data/mock-calls-store';
import { __resetMockStateStoreForTests } from '@openheaders/ui/workbench/data/mock-state-store';
import { __resetRunningMocksStoreForTests } from '@openheaders/ui/workbench/data/running-mocks-store';
import { type MockRunOffers, serverMockRunOffersOf } from '@openheaders/ui/workbench/offers/mock-run-offers';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../helpers/held-acts';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../helpers/save-seating';
import '../helpers/resize-observer';

// EditorHeader reads `keyboard.save` via useShortcutLabel; the registry
// is populated by importing the schema barrel for its side effects.
import '@openheaders/ui/workbench/settings/schema';

// ── The place the mock resolves to ──────────────────────────────────

const FACTS: ExecutionPlaceFacts = {
  markers: {
    requestRuntime: 'browser',
    remoteRequestDispatch: null,
    wsPageSession: true,
    mqttPageSession: true,
    delegatedRequestDispatch: true,
    delegatedSessionDispatch: true,
    delegatedGrpcDispatch: true,
    delegatedMockDispatch: true,
  },
  desktopApp: 'not-connected',
  desktopAppLaunchable: true,
  desktopAppBackendId: 'backend-desktop',
  server: { backendId: 'backend-acme', name: 'Acme', connected: true },
  serverAllowed: true,
  serverSendOffered: true,
};

const SERVER_ADDRESS = 'https://mocks.openheaders.io';

/** The workspace's server stated its address for mocks, and no desktop app is connected. */
const AT_THE_SERVER: ExecutionPlaceFacts = { ...FACTS, mockAddresses: { 'backend-acme': SERVER_ADDRESS } };
/** The desktop app is connected and said it runs mocks: it comes first. */
const AT_THE_DESKTOP_APP: ExecutionPlaceFacts = {
  ...AT_THE_SERVER,
  desktopApp: 'connected',
  mockPlaces: { 'backend-desktop': true },
};

const h = vi.hoisted(() => {
  /** This device's pick for a mock, by its uid; none = automatic. */
  const picks: Record<string, 'desktop-app' | 'workspace-server'> = {};
  return {
    facts: null as ExecutionPlaceFacts | null,
    picks,
    places: { placeOf: (uid: string) => picks[uid], setPlace: async () => undefined },
  };
});

function factsNow(): ExecutionPlaceFacts {
  if (h.facts === null) throw new Error('no place facts were set');
  return h.facts;
}

vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', () => ({
  useExecutionPlace: (request: ExecutionPlaceRequest) => resolveExecutionPlaceFromFacts(factsNow(), request),
  useExecutionPlaceFacts: () => factsNow(),
}));

vi.mock('@openheaders/ui/workbench/execution-place/local-place', () => ({
  useRequestExecutionPlaces: () => h.places,
}));

// ── The mock the tab reads, and the save it fires ──────────────────

function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: [],
    routes: [],
    ...overrides,
  };
}

let mocksState: Mock[] = [makeMock()];
const saveMock = vi.fn(async (..._args: unknown[]) => ({ ok: true }));

vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({
  useMocks: () => mocksState,
}));
vi.mock('@openheaders/ui/shared/sync/mock-write-client', () => ({
  applyMockSave: saveMock,
}));

// The code editor and the merge dialog's editor stay out of jsdom.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({ default: () => null }));
vi.mock('@openheaders/ui/workbench/components/rule-fields/FormatAwareBodyEditor', () => ({ default: () => null }));
vi.mock('@openheaders/ui/workbench/components/shared/TimelineMessageViewer', () => ({
  default: ({ text }: { text: string }) => <pre data-testid="viewer-text">{text}</pre>,
  useTimelineViewerModes: () => ({
    modeOf: () => ({ format: null, view: 'pretty' }),
    setMode: () => undefined,
    actionsOf: () => ({ current: null }),
  }),
}));
vi.mock('@openheaders/ui/shared/merge-editor', () => ({ MergeConflictModal: () => null }));

const { default: MockEditorTab } = await import('@openheaders/ui/workbench/components/mock/MockEditorTab');
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const testIdentity = resolveWorkbenchIdentity();

// ── What the place answers ──────────────────────────────────────────

const RUNNING: RunningMockWire = {
  workspaceId: 'ws-1',
  mockUid: 'mock0001',
  name: 'Notes',
  port: 443,
  addresses: ['mocks.openheaders.io'],
  address: `${SERVER_ADDRESS}/notes-7f3k9q2m`,
  startedAt: 1_700_000_000_000,
};

const TAKEN: MockCallRowWire = {
  seq: 1,
  at: RUNNING.startedAt + 1000,
  method: 'GET',
  path: '/notes/7',
  status: 200,
  routeUid: null,
  answerUid: null,
};

const OLDER: MockCompareAnswer = { success: true, mock: 'different', values: 'different' };
const OTHER_VALUES: MockCompareAnswer = { success: true, mock: 'same', values: 'different' };

const LISTS: MockListStateWire[] = [{ routeUid: 'list0001', rows: [{ id: '1', title: 'Buy milk' }] }];

const STARTED: MockStartAnswer = {
  success: true,
  port: RUNNING.port,
  addresses: RUNNING.addresses,
  address: RUNNING.address,
};
/** The server's own port for mocks is held: no port is a mock's there. */
const PORT_HELD: MockStartAnswer = {
  success: false,
  reason: 'bind-refused',
  refusal: { reason: 'port-in-use', port: 8139, heldBy: null, code: null },
};

let listed: RunningMockWire[] = [];
/** What one place lists, by its backend, where it is not what every place does. */
let listedAt: Record<string, RunningMockWire[]> = {};
let logged: MockCallRowWire[] = [];
let compareAnswer: MockCompareAnswer | Record<string, never> = {};
let lists: MockListStateWire[] | null = null;
let startAnswer: MockStartAnswer = STARTED;

const call = vi.fn(async (type: string, payload?: unknown): Promise<unknown> => {
  switch (type) {
    case 'listRunningMocks': {
      const place = (payload as { executionPlace?: { backendId: string } }).executionPlace?.backendId;
      return { mocks: (place !== undefined ? listedAt[place] : undefined) ?? listed };
    }
    case 'compareMock':
      return compareAnswer;
    case 'getMockCalls':
      return { startedAt: logged.length > 0 ? RUNNING.startedAt : null, calls: logged };
    case 'getMockCallDetail': {
      const raw = typeof payload === 'object' && payload !== null && 'view' in payload && payload.view === 'raw';
      return {
        detail: {
          row: TAKEN,
          query: [],
          callHeaders: [{ key: 'Authorization', value: raw ? 'Bearer abc123' : 'masked' }],
          replyHeaders: [],
          bodies: raw ? { call: '', reply: '{"id":"7"}' } : null,
        },
      };
    }
    case 'getMockState':
      return { lists };
    case 'startMock':
      if (startAnswer.success) listed = [RUNNING];
      return startAnswer;
    case 'stopMock':
      listed = [];
      return { success: true };
    default:
      return { success: true };
  }
});
const payloadsOf = (type: string): unknown[] =>
  call.mock.calls.filter(([called]) => called === type).map(([, payload]) => payload);

const THE_MOCK = { workspaceId: 'ws-1', mockUid: 'mock0001' };
const NAMING_THE_SERVER = { ...THE_MOCK, executionPlace: { backendId: 'backend-acme' } };
const NAMING_THE_DESKTOP_APP = { ...THE_MOCK, executionPlace: { backendId: 'backend-desktop' } };

const A_HOLDER = serverMockRunOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING);
const A_READER = serverMockRunOffersOf(A_PERSON_WHO_ONLY_READS);

let bridgeBefore: HostBridge | null = null;

beforeEach(async () => {
  await seatAPersonWhoMaySave();
  h.facts = AT_THE_SERVER;
  bridgeBefore = getHostBridge();
  setHostBridge({
    call,
    subscribe: () => () => undefined,
    broadcast: () => undefined,
    presence: () => () => undefined,
  } as unknown as HostBridge);
});

afterEach(() => {
  cleanup();
  unseatThePerson();
  window.localStorage.clear();
  __resetRunningMocksStoreForTests();
  __resetMockCallsStoreForTests();
  __resetMockStateStoreForTests();
  if (bridgeBefore !== null) setHostBridge(bridgeBefore);
  mocksState = [makeMock()];
  listed = [];
  listedAt = {};
  delete h.picks.mock0001;
  logged = [];
  compareAnswer = {};
  lists = null;
  startAnswer = STARTED;
  saveMock.mockClear();
  call.mockClear();
});

function tree(serverRunOffers: MockRunOffers) {
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <InAShownWorkspace workspaceId="ws-1">
            <MockEditorTab mockUid="mock0001" workspaceId="ws-1" serverRunOffers={serverRunOffers} />
          </InAShownWorkspace>
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>
  );
}

function renderTab(serverRunOffers: MockRunOffers) {
  const view = render(tree(serverRunOffers));
  return { rerender: (next: MockRunOffers) => view.rerender(tree(next)) };
}

/** Let every answer the tab is waiting on land. */
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function saveButton(): HTMLButtonElement {
  const button = screen.getByText(/^Saved?$/).closest('button');
  if (button === null) throw new Error('no Save button');
  return button;
}

async function saveAnotherPort(): Promise<void> {
  fireEvent.click(screen.getByTestId('mock-tab-settings'));
  fireEvent.change(screen.getByTestId('mock-settings-port'), { target: { value: '9000' } });
  await waitFor(() => expect(saveButton().disabled).toBe(false));
  fireEvent.click(saveButton());
  await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
}

describe('the rig', () => {
  it('resolves the mock to the workspace’s server, and to the desktop app where one is connected', () => {
    expect(resolveExecutionPlaceFromFacts(AT_THE_SERVER, { kind: 'mock' })).toMatchObject({
      place: 'workspace-server',
      state: 'ready',
      target: { backendId: 'backend-acme' },
    });
    expect(resolveExecutionPlaceFromFacts(AT_THE_DESKTOP_APP, { kind: 'mock' })).toMatchObject({
      place: 'desktop-app',
      state: 'ready',
      target: { backendId: 'backend-desktop' },
    });
  });
});

describe('a mock that runs at the workspace’s server — a person the server answers', () => {
  it('has Start, and Stop as its other face, each naming the server; the address shows only while the mock answers', async () => {
    renderTab(A_HOLDER);
    const start = await screen.findByTestId('mock-start');
    expect(screen.queryByTestId('mock-editor-address')).toBeNull();
    const title = screen.getByTestId('mock-editor').querySelector('.rules-editor-header-title');
    expect(title?.querySelector('[data-running]')?.getAttribute('data-running')).toBe('false');

    fireEvent.click(start);
    const stop = await screen.findByTestId('mock-stop');
    expect(payloadsOf('startMock')).toEqual([NAMING_THE_SERVER]);
    expect(screen.getByTestId('mock-editor-address').textContent).toContain(
      'https://mocks.openheaders.io/notes-7f3k9q2m',
    );
    expect(title?.querySelector('[data-running]')).toBeNull();

    fireEvent.click(stop);
    await screen.findByTestId('mock-start');
    expect(payloadsOf('stopMock')).toEqual([NAMING_THE_SERVER]);
    expect(screen.queryByTestId('mock-editor-address')).toBeNull();
  });

  it('says that anyone with the address can call the mock while the server runs it with no key, with a way to ask one', async () => {
    renderTab(A_HOLDER);
    fireEvent.click(await screen.findByTestId('mock-start'));
    const line = await screen.findByTestId('mock-open-line');
    expect(line.textContent).toBe('Anyone with this address can call this mock.Require a key');

    fireEvent.click(screen.getByTestId('mock-require-key'));
    expect(screen.getByTestId('mock-settings-caller-key-row')).toBeTruthy();

    fireEvent.click(screen.getByTestId('mock-stop'));
    await screen.findByTestId('mock-start');
    expect(screen.queryByTestId('mock-open-line')).toBeNull();
  });

  it('says nothing of the address where the server holds callers to the mock’s key', async () => {
    listed = [{ ...RUNNING, requiresKey: true }];
    renderTab(A_HOLDER);
    await screen.findByTestId('mock-stop');
    expect(screen.queryByTestId('mock-open-line')).toBeNull();
    expect(screen.queryByTestId('mock-key-unchecked-line')).toBeNull();
  });

  it('has the running mock held against the saved one, with Update', async () => {
    listed = [RUNNING];
    compareAnswer = OLDER;
    renderTab(A_HOLDER);
    expect(await screen.findByTestId('mock-update')).toBeTruthy();
    expect(payloadsOf('compareMock')[0]).toEqual(NAMING_THE_SERVER);
  });

  it('has Clear on the State tab, and a call of the log opened whole', async () => {
    listed = [RUNNING];
    logged = [TAKEN];
    lists = LISTS;
    renderTab(A_HOLDER);
    fireEvent.click(screen.getByTestId('mock-tab-state'));
    expect(await screen.findByTestId('mock-state-clear')).toBeTruthy();

    fireEvent.click(screen.getByTestId('mock-tab-log'));
    fireEvent.click(await screen.findByTestId('mock-log-row-1'));
    expect((await screen.findByTestId('mock-call')).textContent).toContain('Bearer abc123');
    expect(payloadsOf('getMockCallDetail')).toEqual([{ ...NAMING_THE_SERVER, seq: 1, view: 'raw' }]);
  });

  it('hands a save to the running mock', async () => {
    listed = [RUNNING];
    renderTab(A_HOLDER);
    await screen.findByTestId('mock-stop');
    await saveAnotherPort();
    await waitFor(() => expect(payloadsOf('updateMock')).toEqual([NAMING_THE_SERVER]));
  });
});

describe('a mock that runs at the workspace’s server — a read-only member', () => {
  it('has no Start where nothing runs; the place button stays', async () => {
    renderTab(A_READER);
    await waitFor(() =>
      expect(payloadsOf('listRunningMocks')).toEqual([
        { workspaceId: 'ws-1', executionPlace: { backendId: 'backend-acme' } },
      ]),
    );
    await settled();
    expect(screen.queryByTestId('mock-start')).toBeNull();
    expect(screen.queryByTestId('mock-stop')).toBeNull();
    expect(screen.getByTestId('execution-place-chip')).toBeTruthy();
  });

  it('sees a teammate’s running mock and its address, with no Stop', async () => {
    listed = [RUNNING];
    renderTab(A_READER);
    const address = await screen.findByTestId('mock-editor-address');
    expect(address.textContent).toContain('https://mocks.openheaders.io/notes-7f3k9q2m');
    expect(address.querySelector('[data-running]')?.getAttribute('data-running')).toBe('true');
    expect(screen.queryByTestId('mock-stop')).toBeNull();
    expect(screen.queryByTestId('mock-start')).toBeNull();
  });

  it.each([
    ['a mock that differs', OLDER],
    ['values that differ', OTHER_VALUES],
  ])(
    'asks nothing of the running mock against the saved one — %s is not told, with no Update or Refresh',
    async (_name, answer) => {
      listed = [RUNNING];
      compareAnswer = answer;
      renderTab(A_READER);
      await screen.findByTestId('mock-editor-address');
      await settled();
      expect(payloadsOf('compareMock')).toEqual([]);
      expect(screen.queryByTestId('mock-older-version')).toBeNull();
      expect(screen.queryByTestId('mock-update')).toBeNull();
      expect(screen.queryByTestId('mock-values-line')).toBeNull();
      expect(screen.queryByTestId('mock-refresh-values')).toBeNull();
    },
  );

  it('reads the State tab’s lists from the server, with no Clear', async () => {
    listed = [RUNNING];
    lists = LISTS;
    renderTab(A_READER);
    fireEvent.click(screen.getByTestId('mock-tab-state'));
    expect(await screen.findByTestId('mock-state-list-list0001')).toBeTruthy();
    expect(payloadsOf('getMockState')).toEqual([NAMING_THE_SERVER]);
    expect(screen.queryByTestId('mock-state-clear')).toBeNull();
  });

  it('opens a call of the log masked: its headers as the server gave them, nothing said of its bodies', async () => {
    listed = [RUNNING];
    logged = [TAKEN];
    renderTab(A_READER);
    fireEvent.click(screen.getByTestId('mock-tab-log'));
    fireEvent.click(await screen.findByTestId('mock-log-row-1'));
    const callHalf = await screen.findByTestId('mock-call');
    expect(payloadsOf('getMockCallDetail')).toEqual([{ ...NAMING_THE_SERVER, seq: 1, view: 'masked' }]);
    expect(callHalf.textContent).toContain('Authorization');
    expect(callHalf.textContent).not.toContain('Bearer abc123');
    expect(screen.queryByTestId('viewer-text')).toBeNull();
    expect(screen.queryByTestId('mock-call-bodies-gone')).toBeNull();
    expect(screen.queryByTestId('mock-call-refused')).toBeNull();
  });

  it('hands nothing over at a save: no Update is sent for them', async () => {
    listed = [RUNNING];
    renderTab(A_READER);
    await screen.findByTestId('mock-editor-address');
    await saveAnotherPort();
    await settled();
    expect(payloadsOf('updateMock')).toEqual([]);
  });
});

describe('a mock that runs at the workspace’s server — each answer by itself', () => {
  it('who may run a mock but not read a call whole has Stop and Clear, and a call opened masked', async () => {
    listed = [RUNNING];
    logged = [TAKEN];
    lists = LISTS;
    renderTab({ run: true, rawCalls: false });
    expect(await screen.findByTestId('mock-stop')).toBeTruthy();
    fireEvent.click(screen.getByTestId('mock-tab-state'));
    expect(await screen.findByTestId('mock-state-clear')).toBeTruthy();

    fireEvent.click(screen.getByTestId('mock-tab-log'));
    fireEvent.click(await screen.findByTestId('mock-log-row-1'));
    await screen.findByTestId('mock-call');
    expect(payloadsOf('getMockCallDetail')).toEqual([{ ...NAMING_THE_SERVER, seq: 1, view: 'masked' }]);
  });

  it('who may read a call whole but not run a mock has no Stop and no Clear, and a call opened whole', async () => {
    listed = [RUNNING];
    logged = [TAKEN];
    lists = LISTS;
    renderTab({ run: false, rawCalls: true });
    fireEvent.click(screen.getByTestId('mock-tab-state'));
    expect(await screen.findByTestId('mock-state-list-list0001')).toBeTruthy();
    expect(screen.queryByTestId('mock-state-clear')).toBeNull();

    fireEvent.click(screen.getByTestId('mock-tab-log'));
    fireEvent.click(await screen.findByTestId('mock-log-row-1'));
    await screen.findByTestId('mock-call');
    expect(payloadsOf('getMockCallDetail')).toEqual([{ ...NAMING_THE_SERVER, seq: 1, view: 'raw' }]);
    expect(screen.queryByTestId('mock-stop')).toBeNull();
  });
});

describe('a mock that runs at the workspace’s server — a role taken while the tab is open', () => {
  it('takes Stop and the banner with its Update, and the question is not asked again', async () => {
    listed = [RUNNING];
    compareAnswer = OLDER;
    const { rerender } = renderTab(A_HOLDER);
    await screen.findByTestId('mock-update');
    expect(screen.getByTestId('mock-stop')).toBeTruthy();
    const asked = payloadsOf('compareMock').length;

    rerender(A_READER);
    expect(screen.queryByTestId('mock-stop')).toBeNull();
    expect(screen.queryByTestId('mock-older-version')).toBeNull();
    expect(screen.queryByTestId('mock-update')).toBeNull();
    expect(screen.getByTestId('mock-editor-address')).toBeTruthy();

    mocksState = [makeMock({ name: 'Notes of the team' })];
    rerender(A_READER);
    await settled();
    expect(payloadsOf('compareMock')).toHaveLength(asked);
  });

  it('leaves what a refused Start said: the server could not listen, and no other port is a Start’s to ask of it', async () => {
    startAnswer = PORT_HELD;
    const { rerender } = renderTab(A_HOLDER);
    fireEvent.click(await screen.findByTestId('mock-start'));
    const refusal = await screen.findByTestId('mock-run-refusal');
    expect(refusal.textContent).toContain('The server could not listen for mocks on port 8139.');
    expect(screen.queryByTestId('mock-start-other-port')).toBeNull();

    rerender(A_READER);
    expect(screen.getByTestId('mock-run-refusal')).toBeTruthy();
    expect(screen.queryByTestId('mock-start-other-port')).toBeNull();
    expect(screen.queryByTestId('mock-start')).toBeNull();
  });

  it('given back, brings them back and asks again', async () => {
    listed = [RUNNING];
    compareAnswer = OLDER;
    const { rerender } = renderTab(A_READER);
    await screen.findByTestId('mock-editor-address');
    await settled();
    expect(payloadsOf('compareMock')).toEqual([]);

    rerender(A_HOLDER);
    expect(await screen.findByTestId('mock-update')).toBeTruthy();
    expect(screen.getByTestId('mock-stop')).toBeTruthy();
    expect(payloadsOf('compareMock')[0]).toEqual(NAMING_THE_SERVER);
  });
});

describe('a mock that runs on the desktop app — nothing follows the server’s answers', () => {
  beforeEach(() => {
    h.facts = AT_THE_DESKTOP_APP;
  });

  it('the address shows before Start, quiet: the saved port’s on this computer', async () => {
    renderTab(A_READER);
    await screen.findByTestId('mock-start');
    const address = screen.getByTestId('mock-editor-address');
    expect(address.textContent).toContain('http://127.0.0.1:8141');
    expect(address.querySelector('[data-running]')?.getAttribute('data-running')).toBe('false');
  });

  it('a read-only member has Start, the question asked, Update, Clear, and a call opened whole', async () => {
    logged = [TAKEN];
    lists = LISTS;
    compareAnswer = OLDER;
    renderTab(A_READER);
    fireEvent.click(await screen.findByTestId('mock-start'));
    expect(await screen.findByTestId('mock-stop')).toBeTruthy();
    expect(payloadsOf('startMock')).toEqual([NAMING_THE_DESKTOP_APP]);
    expect(await screen.findByTestId('mock-update')).toBeTruthy();
    expect(payloadsOf('compareMock')[0]).toEqual(NAMING_THE_DESKTOP_APP);

    fireEvent.click(screen.getByTestId('mock-tab-state'));
    expect(await screen.findByTestId('mock-state-clear')).toBeTruthy();

    fireEvent.click(screen.getByTestId('mock-tab-log'));
    fireEvent.click(await screen.findByTestId('mock-log-row-1'));
    await screen.findByTestId('mock-call');
    expect(payloadsOf('getMockCallDetail')).toEqual([{ ...NAMING_THE_DESKTOP_APP, seq: 1, view: 'raw' }]);
  });
});

describe('a mock that runs at the workspace’s server — its address', () => {
  it('is the whole one while the mock answers; in a narrow pane its path alone, which tells it from the server’s others', async () => {
    listed = [RUNNING];
    renderTab(A_HOLDER);
    await screen.findByTestId('mock-stop');
    const address = screen.getByTestId('mock-editor-address');
    expect(address.querySelector('.oh-mock-address-whole')?.textContent).toBe(
      'https://mocks.openheaders.io/notes-7f3k9q2m',
    );
    expect(address.querySelector('.oh-mock-address-port')?.textContent).toBe('/notes-7f3k9q2m');
  });
});

describe('the desktop app and the workspace’s server both take a mock — a mock is read where its own Start goes', () => {
  beforeEach(() => {
    h.facts = AT_THE_DESKTOP_APP;
    listedAt = { 'backend-desktop': [], 'backend-acme': [RUNNING] };
  });

  it('left on automatic it is the desktop app’s: stopped there, whatever the server runs', async () => {
    renderTab(A_HOLDER);
    await screen.findByTestId('mock-start');
    await settled();
    expect(screen.queryByTestId('mock-stop')).toBeNull();
    expect(screen.getByTestId('mock-editor-address').textContent).toContain('http://127.0.0.1:8141');
  });

  it('set to the server it is the server’s: running there, at the server’s address, and Stop names the server', async () => {
    h.picks.mock0001 = 'workspace-server';
    renderTab(A_HOLDER);
    const stop = await screen.findByTestId('mock-stop');
    expect(screen.getByTestId('mock-editor-address').textContent).toContain(
      'https://mocks.openheaders.io/notes-7f3k9q2m',
    );

    fireEvent.click(stop);
    await waitFor(() => expect(payloadsOf('stopMock')).toEqual([NAMING_THE_SERVER]));
  });
});

describe('other devices — asked of the desktop app alone, whose door a Start opens', () => {
  beforeEach(async () => {
    // This device's word for the mock: the devices on its network too.
    await requireHostStorage().set(wsKeys('ws-1').mockOtherDevices, { mock0001: true });
  });

  it('toward the workspace’s server the Settings tab holds no such switch, a Start asks nothing of it and no line speaks of it', async () => {
    renderTab(A_HOLDER);
    fireEvent.click(screen.getByTestId('mock-tab-settings'));
    expect(screen.getByTestId('mock-settings-port-row')).toBeTruthy();
    expect(screen.queryByTestId('mock-settings-other-devices-row')).toBeNull();

    fireEvent.click(await screen.findByTestId('mock-start'));
    await screen.findByTestId('mock-stop');
    expect(payloadsOf('startMock')).toEqual([NAMING_THE_SERVER]);
    await settled();
    expect(screen.queryByTestId('mock-other-devices-line')).toBeNull();
  });

  it('toward the desktop app the switch stands as this device left it, and a Start asks it', async () => {
    h.facts = AT_THE_DESKTOP_APP;
    renderTab(A_HOLDER);
    fireEvent.click(screen.getByTestId('mock-tab-settings'));
    const toggle = await screen.findByTestId('mock-settings-other-devices');
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));

    fireEvent.click(await screen.findByTestId('mock-start'));
    await waitFor(() => expect(payloadsOf('startMock')).toEqual([{ ...NAMING_THE_DESKTOP_APP, otherDevices: true }]));
  });
});

describe('a mock that runs at the workspace’s server — whose values it answers with', () => {
  const YOURS: RunningMockWire = { ...RUNNING, valuesBy: { you: true } };
  const OF_JOHN_DOE: RunningMockWire = { ...RUNNING, valuesBy: { you: false, name: 'John Doe' } };
  const OF_SOMEONE: RunningMockWire = { ...RUNNING, valuesBy: { you: false } };

  it('the person whose values it answers with saves as ever: the save is handed over, and the words name no one', async () => {
    listed = [YOURS];
    compareAnswer = OLDER;
    renderTab(A_HOLDER);
    const banner = await screen.findByTestId('mock-older-version');
    expect(banner.textContent).toContain('Running an older version: the saved mock has changed.');
    expect(banner.textContent).not.toContain('replaces');
    await saveAnotherPort();
    await waitFor(() => expect(payloadsOf('updateMock')).toEqual([NAMING_THE_SERVER]));
  });

  it('anyone else’s save hands the running mock nothing; the banner says whose values Update replaces, and Update hands it over', async () => {
    listed = [OF_JOHN_DOE];
    compareAnswer = OLDER;
    renderTab(A_HOLDER);
    const banner = await screen.findByTestId('mock-older-version');
    expect(banner.textContent).toContain(
      "Running an older version: the saved mock has changed. Update replaces John Doe's values with yours.",
    );

    await saveAnotherPort();
    await settled();
    expect(payloadsOf('updateMock')).toEqual([]);

    fireEvent.click(screen.getByTestId('mock-update'));
    await waitFor(() => expect(payloadsOf('updateMock')).toEqual([NAMING_THE_SERVER]));
  });

  it('says unsaved edits run once saved only to the person whose save hands them over', async () => {
    listed = [OF_JOHN_DOE];
    renderTab(A_HOLDER);
    await screen.findByTestId('mock-stop');
    fireEvent.click(screen.getByTestId('mock-tab-settings'));
    fireEvent.change(screen.getByTestId('mock-settings-port'), { target: { value: '9000' } });
    await waitFor(() => expect(saveButton().disabled).toBe(false));
    expect(screen.queryByTestId('mock-run-line')).toBeNull();
  });

  it('where only the values differ, the line says whose they are and that Refresh replaces them', async () => {
    listed = [OF_JOHN_DOE];
    compareAnswer = OTHER_VALUES;
    renderTab(A_HOLDER);
    const line = await screen.findByTestId('mock-values-line');
    expect(line.textContent).toBe("Answers with John Doe's values. Refresh replaces them with yours.Refresh");

    fireEvent.click(screen.getByTestId('mock-refresh-values'));
    await waitFor(() => expect(payloadsOf('refreshMockValues')).toEqual([NAMING_THE_SERVER]));
  });

  it('a person the server does not name is someone else, in the banner and in the line', async () => {
    listed = [OF_SOMEONE];
    compareAnswer = OLDER;
    const { rerender } = renderTab(A_HOLDER);
    expect((await screen.findByTestId('mock-older-version')).textContent).toContain(
      "Running an older version: the saved mock has changed. Update replaces someone else's values with yours.",
    );

    compareAnswer = OTHER_VALUES;
    mocksState = [makeMock({ name: 'Notes of the team' })];
    rerender(A_HOLDER);
    expect((await screen.findByTestId('mock-values-line')).textContent).toContain(
      "Answers with someone else's values. Refresh replaces them with yours.",
    );
  });

  it('a read-only member is shown no name: nothing is asked of the running mock for them', async () => {
    listed = [OF_JOHN_DOE];
    compareAnswer = OLDER;
    renderTab(A_READER);
    await screen.findByTestId('mock-editor-address');
    await settled();
    expect(screen.getByTestId('mock-editor').textContent).not.toContain('John Doe');
    expect(screen.queryByTestId('mock-older-version')).toBeNull();
  });
});
