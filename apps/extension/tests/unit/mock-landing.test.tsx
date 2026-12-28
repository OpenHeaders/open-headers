// @vitest-environment jsdom
/**
 * A request whose address lands on a mock: the chip after the address,
 * the card a press opens, and the Response pane's word for a send
 * nothing answered. The address is read with its variables filled in,
 * against the workspace's mocks and what the desktop app says runs. A
 * stopped mock reads "not running" with Start — offered, never pressed
 * for the person. A mock the workspace's server runs is known by its
 * whole address, and only while it runs. Where no place runs this
 * surface's mocks a request lands on nothing and no place is asked.
 *
 * The place is the real reader's answer over a browser surface's facts,
 * handed to the reading through the place hook.
 */

import {
  getHostBridge,
  type HostBridge,
  type MockStartAnswer,
  type RunningMockWire,
  setHostBridge,
} from '@openheaders/core/bridge';
import {
  type ExecutionPlaceFacts,
  type ExecutionPlaceRequest,
  resolveExecutionPlaceFromFacts,
} from '@openheaders/core/execution-place';
import type { ExecutionPlaceRole, Mock } from '@openheaders/core/types';
import { __resetRunningMocksStoreForTests } from '@openheaders/ui/workbench/data/running-mocks-store';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../helpers/resize-observer';

// ── The place this surface's mocks run on ───────────────────────────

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

/** The desktop app is connected and said it runs mocks. */
const AT_THE_DESKTOP_APP: ExecutionPlaceFacts = {
  ...FACTS,
  desktopApp: 'connected',
  mockPlaces: { 'backend-desktop': true },
};
/** No desktop app is connected; the workspace's server stated its address for mocks. */
const AT_THE_SERVER: ExecutionPlaceFacts = { ...FACTS, mockAddresses: { 'backend-acme': SERVER_ADDRESS } };
/** Both: the desktop app first, the server beside it. */
const AT_BOTH: ExecutionPlaceFacts = { ...AT_THE_DESKTOP_APP, mockAddresses: { 'backend-acme': SERVER_ADDRESS } };
/** Nothing runs a mock from here. */
const NO_PLACE: ExecutionPlaceFacts = { ...FACTS, server: null };

const h = vi.hoisted(() => ({ facts: null as ExecutionPlaceFacts | null }));

function factsNow(): ExecutionPlaceFacts {
  if (h.facts === null) throw new Error('no place facts were set');
  return h.facts;
}

vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', () => ({
  useExecutionPlace: (request: ExecutionPlaceRequest) => resolveExecutionPlaceFromFacts(factsNow(), request),
  useExecutionPlaceFacts: () => factsNow(),
}));

// ── The workspace's mocks and its variables ─────────────────────────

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

vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({
  useMocks: () => mocksState,
}));

/** A workspace whose `baseUrl` holds the mock's address. */
const resolver = {
  resolveTemplate: (template: string) => ({
    result: template.replaceAll('{{baseUrl}}', 'http://localhost:8141'),
    variables: [],
    errors: [],
  }),
};

vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolver: () => resolver,
}));

const { default: MockLandingChip, MockNotRunningNote } = await import(
  '@openheaders/ui/workbench/components/mock/MockLandingChip'
);
const { useMockLanding } = await import('@openheaders/ui/workbench/components/mock/use-mock-landing');

// ── What the desktop app answers ────────────────────────────────────

const RUNNING: RunningMockWire = {
  workspaceId: 'ws-1',
  mockUid: 'mock0001',
  name: 'Notes',
  port: 8141,
  addresses: ['127.0.0.1', '::1'],
  startedAt: 1_700_000_000_000,
};

const STARTED: MockStartAnswer = { success: true, port: RUNNING.port, addresses: RUNNING.addresses };
const PORT_HELD: MockStartAnswer = {
  success: false,
  reason: 'bind-refused',
  refusal: { reason: 'port-in-use', port: 8141, heldBy: null, code: null },
};

/** The same mock as the workspace's server lists it: at a path of the server's one address. */
const SERVED: RunningMockWire = {
  ...RUNNING,
  port: 443,
  addresses: ['mocks.openheaders.io'],
  address: `${SERVER_ADDRESS}/notes-7f3k9q2m`,
};

let listed: RunningMockWire[] = [];
/** What the workspace's server lists, where it is not what every place does. */
let listedAtServer: RunningMockWire[] | null = null;
let listAnswer: (() => unknown) | null = null;
let startAnswer: MockStartAnswer = STARTED;

const placeOf = (payload: unknown): string | null =>
  (payload as { executionPlace?: { backendId: string } } | undefined)?.executionPlace?.backendId ?? null;

const call = vi.fn(async (type: string, payload?: unknown): Promise<unknown> => {
  switch (type) {
    case 'listRunningMocks':
      if (listedAtServer !== null && placeOf(payload) === 'backend-acme') return { mocks: listedAtServer };
      return listAnswer === null ? { mocks: listed } : listAnswer();
    case 'startMock':
      if (startAnswer.success) listed = [RUNNING];
      return startAnswer;
    default:
      return { success: true };
  }
});
const payloadsOf = (type: string): unknown[] =>
  call.mock.calls.filter(([called]) => called === type).map(([, payload]) => payload);

let bridgeBefore: HostBridge | null = null;

beforeEach(() => {
  h.facts = AT_THE_DESKTOP_APP;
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
  window.localStorage.clear();
  __resetRunningMocksStoreForTests();
  if (bridgeBefore !== null) setHostBridge(bridgeBefore);
  mocksState = [makeMock()];
  listed = [];
  listedAtServer = null;
  listAnswer = null;
  startAnswer = STARTED;
  call.mockClear();
});

// ── A request's editor, as far as the mock it lands on goes ─────────

interface RequestProps {
  address: string;
  sendPlace?: ExecutionPlaceRole;
  onOpenMock?: (uid: string, name: string) => void;
}

const Request: React.FC<RequestProps> = ({ address, sendPlace = 'here', onOpenMock }) => {
  const landing = useMockLanding('ws-1', address, undefined, sendPlace);
  return (
    <>
      {landing !== null && <MockLandingChip landing={landing} workspaceId="ws-1" onOpenMock={onOpenMock} />}
      <div data-testid="response-pane">
        {landing?.standing === 'not-running' && <MockNotRunningNote landing={landing} workspaceId="ws-1" />}
      </div>
    </>
  );
};

function renderRequest(props: RequestProps) {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <Request {...props} />
      </App>
    </ConfigProvider>,
  );
}

/** The chip once the desktop app's list has been read. */
async function chipStanding(standing: string): Promise<HTMLElement> {
  const chip = await screen.findByTestId('mock-landing-chip');
  await waitFor(() => expect(chip.getAttribute('data-standing')).toBe(standing));
  return chip;
}

async function openCard(standing: string): Promise<HTMLElement> {
  fireEvent.click(await chipStanding(standing));
  return screen.findByTestId('mock-landing-card');
}

/** Let every answer the reading is waiting on land. */
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('a request whose address lands on a mock', () => {
  it('shows a stopped mock by its saved port: the chip warns, the card offers Start', async () => {
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });

    // The whole words for a wide pane, the mock's name alone for a narrower one: the stylesheet shows one.
    const chip = await chipStanding('not-running');
    expect(chip.getAttribute('aria-label')).toBe('Mock · Notes · not running');
    expect(chip.querySelector('.oh-mock-landing-chip-words')?.textContent).toBe('Mock · Notes · not running');
    expect(chip.querySelector('.oh-mock-landing-chip-name')?.textContent).toBe('Notes');

    const card = await openCard('not-running');
    expect(card.textContent).toContain('Notes');
    expect(within(card).getByTestId('mock-landing-address').textContent).toBe('http://127.0.0.1:8141');
    expect(within(card).getByTestId('mock-landing-line').textContent).toBe('This mock is not running.');
    expect(within(card).getByTestId('mock-start')).toBeTruthy();
    expect(payloadsOf('startMock')).toEqual([]);
  });

  it('starts the mock on the desktop app from the card, and the chip then reads as running', async () => {
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });
    const card = await openCard('not-running');

    fireEvent.click(within(card).getByTestId('mock-start'));

    const chip = await chipStanding('running');
    expect(chip.getAttribute('aria-label')).toBe('Mock · Notes');
    expect(payloadsOf('startMock')).toEqual([
      { workspaceId: 'ws-1', mockUid: 'mock0001', executionPlace: { backendId: 'backend-desktop' } },
    ]);
    await waitFor(() => expect(within(card).queryByTestId('mock-start')).toBeNull());
    expect(within(card).queryByTestId('mock-landing-line')).toBeNull();
  });

  it('reads the address through a variable that holds it', async () => {
    renderRequest({ address: '{{baseUrl}}/notes' });
    expect((await chipStanding('not-running')).getAttribute('aria-label')).toBe('Mock · Notes · not running');
  });

  it('shows a running mock with the address its place lists and no Start', async () => {
    listed = [RUNNING];
    renderRequest({ address: 'http://localhost:8141/notes' });

    const card = await openCard('running');
    expect(within(card).getByTestId('mock-landing-address').textContent).toBe('http://127.0.0.1:8141');
    expect(within(card).queryByTestId('mock-start')).toBeNull();
    expect(within(card).queryByTestId('mock-landing-line')).toBeNull();
    expect(screen.queryByTestId('mock-not-running-note')).toBeNull();
  });

  it('opens the mock from the card and shuts the card', async () => {
    const onOpenMock = vi.fn();
    renderRequest({ address: 'http://127.0.0.1:8141/notes', onOpenMock });
    const card = await openCard('not-running');

    fireEvent.click(within(card).getByTestId('mock-landing-open'));

    expect(onOpenMock).toHaveBeenCalledWith('mock0001', 'Notes');
  });

  it('offers no way to the mock where this surface opens none', async () => {
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });
    const card = await openCard('not-running');
    expect(within(card).queryByTestId('mock-landing-open')).toBeNull();
  });

  it('says a request run on the server does not reach the mock, with no Start', async () => {
    renderRequest({ address: 'http://127.0.0.1:8141/notes', sendPlace: 'workspace-server' });

    const card = await openCard('unreachable');
    expect(within(card).getByTestId('mock-landing-line').textContent).toBe(
      'A request run on the server cannot reach a mock on this computer.',
    );
    expect(within(card).queryByTestId('mock-start')).toBeNull();
    expect(screen.queryByTestId('mock-not-running-note')).toBeNull();
  });

  it('never reads a desktop app that could not be asked as a mock that does not run', async () => {
    listAnswer = () => ({ mocks: [], refused: { reason: 'place-unreachable' } });
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });

    const card = await openCard('unasked');
    expect(screen.getByTestId('mock-landing-chip').getAttribute('aria-label')).toBe('Mock · Notes');
    expect(within(card).getByTestId('mock-landing-line').textContent).toBe(
      'The desktop app did not answer; a mock started there may still be running.',
    );
    expect(within(card).queryByTestId('mock-start')).toBeNull();
    expect(screen.queryByTestId('mock-not-running-note')).toBeNull();
  });
});

describe('a request that lands on no mock', () => {
  it('shows nothing at a port no mock holds', async () => {
    renderRequest({ address: 'http://127.0.0.1:3000/notes' });
    await settled();
    expect(screen.queryByTestId('mock-landing-chip')).toBeNull();
  });

  it('asks no place what runs in a workspace with no mock', async () => {
    mocksState = [];
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });
    await settled();
    expect(screen.queryByTestId('mock-landing-chip')).toBeNull();
    expect(payloadsOf('listRunningMocks')).toEqual([]);
  });

  it('shows nothing and asks nothing where no place runs mocks from here', async () => {
    h.facts = NO_PLACE;
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });
    await settled();
    expect(screen.queryByTestId('mock-landing-chip')).toBeNull();
    expect(payloadsOf('listRunningMocks')).toEqual([]);
  });

  it('shows nothing at a saved port where the mock’s place is the workspace’s server: no port is the mock’s there', async () => {
    h.facts = AT_THE_SERVER;
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });
    await settled();
    expect(screen.queryByTestId('mock-landing-chip')).toBeNull();
  });

  it('shows nothing toward a server’s stopped mock: its path is the server’s to give', async () => {
    h.facts = AT_THE_SERVER;
    renderRequest({ address: `${SERVER_ADDRESS}/notes-7f3k9q2m/notes` });
    await settled();
    expect(screen.queryByTestId('mock-landing-chip')).toBeNull();
    expect(payloadsOf('listRunningMocks')).toEqual([
      { workspaceId: 'ws-1', executionPlace: { backendId: 'backend-acme' } },
    ]);
  });
});

describe('a request whose address lands on a mock the workspace’s server runs', () => {
  it('shows a running mock by its whole address, with no Start', async () => {
    h.facts = AT_THE_SERVER;
    listed = [SERVED];
    renderRequest({ address: `${SERVER_ADDRESS}/notes-7f3k9q2m/notes?done=1` });

    const card = await openCard('running');
    expect(screen.getByTestId('mock-landing-chip').getAttribute('aria-label')).toBe('Mock · Notes');
    expect(within(card).getByTestId('mock-landing-address').textContent).toBe(
      'https://mocks.openheaders.io/notes-7f3k9q2m',
    );
    expect(within(card).queryByTestId('mock-landing-line')).toBeNull();
    expect(within(card).queryByTestId('mock-start')).toBeNull();
  });

  it('tells the server’s mocks apart by their paths, though they share a host and a port', async () => {
    h.facts = AT_THE_SERVER;
    mocksState = [makeMock(), makeMock({ uid: 'mock0002', name: 'Tasks', port: 8142 })];
    const tasks = { ...SERVED, mockUid: 'mock0002', name: 'Tasks', address: `${SERVER_ADDRESS}/tasks-0a1b2c3d` };
    listed = [SERVED, tasks];
    renderRequest({ address: `${SERVER_ADDRESS}/tasks-0a1b2c3d/tasks` });

    const chip = await chipStanding('running');
    expect(chip.getAttribute('aria-label')).toBe('Mock · Tasks');
  });

  it('is reached by a request the server runs too: the address is one any caller writes', async () => {
    h.facts = AT_THE_SERVER;
    listed = [SERVED];
    renderRequest({ address: `${SERVER_ADDRESS}/notes-7f3k9q2m`, sendPlace: 'workspace-server' });
    await chipStanding('running');
  });

  it('with the desktop app beside the server, each address lands on what runs at its own place', async () => {
    h.facts = AT_BOTH;
    listedAtServer = [SERVED];
    renderRequest({ address: `${SERVER_ADDRESS}/notes-7f3k9q2m/notes` });
    await chipStanding('running');
    cleanup();

    // The same mock by its saved port: stopped at the desktop app, where its own Start goes.
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });
    await chipStanding('not-running');
    expect(new Set(payloadsOf('listRunningMocks').map(placeOf))).toEqual(new Set(['backend-desktop', 'backend-acme']));
  });
});

describe('the Response pane’s word for a send nothing answered', () => {
  it('says the mock is not running, with Start, and leaves once the mock runs', async () => {
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });
    await chipStanding('not-running');

    const note = screen.getByTestId('mock-not-running-note');
    expect(note.textContent).toContain('The mock "Notes" is not running.');

    fireEvent.click(within(note).getByTestId('mock-start'));

    await chipStanding('running');
    expect(screen.queryByTestId('mock-not-running-note')).toBeNull();
  });

  it('says what kept a Start from taking: something else holds the port', async () => {
    startAnswer = PORT_HELD;
    renderRequest({ address: 'http://127.0.0.1:8141/notes' });
    await chipStanding('not-running');
    const pane = screen.getByTestId('response-pane');

    fireEvent.click(within(pane).getByTestId('mock-start'));

    expect((await within(pane).findByTestId('mock-landing-failure')).textContent).toBe(
      'Port 8141 is in use by another program.',
    );
    expect(screen.getByTestId('mock-landing-chip').getAttribute('data-standing')).toBe('not-running');
  });
});
