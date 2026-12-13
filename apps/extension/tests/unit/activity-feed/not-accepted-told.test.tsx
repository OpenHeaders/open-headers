// @vitest-environment jsdom
/**
 * A page says what the server did not accept, read from the "Not
 * accepted" records. Pins:
 *   - what the shown workspace's record holds is said once it is read:
 *     a corner toast with how many changes, the workspace's name and
 *     Show, and the same in the Notifications timeline;
 *   - one change is said in the singular;
 *   - what this browser has said is not said again by a page opened
 *     later, and an item refused again once the toast is closed is;
 *   - a toast still on the page takes in what is heard after it went
 *     up, and so does its line in the timeline; an item refused again
 *     meanwhile is counted once;
 *   - a toast of a workspace that left the list is taken down, its line
 *     in the timeline with it;
 *   - a refusal in a workspace the page does not show is said at once,
 *     that workspace named;
 *   - a kept copy is said as the workspace kept, and stays said so
 *     when what moved into its record is heard after;
 *   - Show on the shown workspace asks for its list with no switch; on
 *     another workspace it switches first, and a switch called off asks
 *     for nothing; it reads the page as it is at the press; the
 *     timeline's Show does the same;
 *   - a workspace off the list is not said and stays unsaid;
 *   - a page not in front says nothing until it is in front.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  type MutationEnvelope,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App as AntApp, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall, mockSubscribe, list } = vi.hoisted(() => {
  /** The workspaces the page's list holds, and who hears it change. */
  const list: { workspaces: ExtensionWorkspace[]; hearers: Set<() => void> } = { workspaces: [], hearers: new Set() };
  return { mockCall: vi.fn(), mockSubscribe: vi.fn(), list };
});

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: mockSubscribe,
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@openheaders/ui/context/mirrors/extension-workspace-sync-mirror', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@openheaders/ui/context/mirrors/extension-workspace-sync-mirror')>();
  return {
    ...actual,
    getActiveExtensionWorkspaceSyncMirror: () => ({
      liveWorkspaces: () => list.workspaces,
      subscribeMirror: (hearer: () => void) => {
        list.hearers.add(hearer);
        return () => list.hearers.delete(hearer);
      },
    }),
  };
});

import type { SyncBroadcastPayload } from '@openheaders/ui/context';
import {
  disposeAllNotAcceptedSyncMirrors,
  getNotAcceptedSyncMirrorForWorkspace,
} from '@openheaders/ui/context/mirrors/not-accepted-sync-mirror';
import {
  __resetNotificationsForTests,
  type NotificationEntry,
  useNotifications,
} from '@openheaders/ui/shared/notifications';
import { subscribeNotAcceptedReveal, takeNotAcceptedReveal } from '@openheaders/ui/workbench/data/not-accepted-reveal';
import { useNotAcceptedTelling } from '@openheaders/ui/workbench/hooks/useNotAcceptedTelling';
import type { SwitchWorkspace } from '@openheaders/ui/workbench/hooks/useSwitchWorkspaceWithDraftGuard';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const TEAM = 'ws-team';
const PERSONAL = 'ws-personal';

function makeWorkspace(id: string, name: string): ExtensionWorkspace {
  return {
    schemaVersion: 5,
    id,
    kind: 'personal',
    name,
    orgId: 'org-test',
    sortIndex: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

let minted = 0;

/** A write John Doe made in the workbench of this host. */
function write(workspaceId: string, type: string, id: string): MutationEnvelope {
  minted += 1;
  return {
    mutationId: `m-${minted}`,
    hlc: { physicalMs: minted, logical: 0, nodeId: 'workbench-john' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type, id, path: 'name', value: 'renamed' },
  };
}

const kept = (workspaceId: string, id: string, refusedAt = 1_000): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: id,
  name: id,
  writes: [write(workspaceId, REQUEST_ENTITY_TYPE, id)],
  refusedAt,
  act: 'request:update',
});

const keptCopy = (workspaceId: string): NotAcceptedEntry => ({
  itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
  itemId: workspaceId,
  name: 'Team API',
  writes: [write(workspaceId, EXTENSION_WORKSPACE_ENTITY_TYPE, workspaceId)],
  refusedAt: 5_000,
  keptAsCopy: true,
});

/** What each workspace's record holds on the host. */
const record = new Map<string, NotAcceptedEntry[]>();
const broadcastHandlers = new Set<(event: SyncBroadcastPayload) => void>();

let visibility: DocumentVisibilityState = 'visible';
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });

function pageComes(to: DocumentVisibilityState): void {
  visibility = to;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

let timeline: readonly NotificationEntry[] = [];
let switched: string[];
let switchAnswers: boolean;
const switchWorkspace: SwitchWorkspace = async (targetId) => {
  switched.push(targetId);
  return switchAnswers;
};
let revealed: number;
let stopWatchingReveals: () => void;

beforeEach(() => {
  window.localStorage.clear();
  __resetNotificationsForTests();
  timeline = [];
  visibility = 'visible';
  list.workspaces = [makeWorkspace(TEAM, 'Team API'), makeWorkspace(PERSONAL, 'Personal')];
  record.clear();
  switched = [];
  switchAnswers = true;
  revealed = 0;
  stopWatchingReveals = subscribeNotAcceptedReveal(() => {
    revealed += 1;
  });
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: (event: SyncBroadcastPayload) => void) => {
    if (type !== 'syncBroadcast') return () => undefined;
    broadcastHandlers.add(handler);
    return () => broadcastHandlers.delete(handler);
  });
  mockCall.mockReset();
  mockCall.mockImplementation(async (type: string, request: { workspaceId?: string }) => {
    if (type === 'oh.sync.snapshotNotAccepted') {
      const entries = record.get(request.workspaceId ?? '');
      return { entries: entries === undefined ? [] : [{ entries }] };
    }
    throw new Error(`unexpected rpc ${type}`);
  });
});

afterEach(() => {
  cleanup();
  stopWatchingReveals();
  takeNotAcceptedReveal(TEAM);
  takeNotAcceptedReveal(PERSONAL);
  disposeAllNotAcceptedSyncMirrors();
  broadcastHandlers.clear();
});

/** The host tells a workspace's record again, as after a write of it. */
function hostTells(workspaceId: string, entries: NotAcceptedEntry[]): void {
  const envelope: MutationEnvelope = {
    ...write(workspaceId, NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID),
    body: {
      kind: 'removeFromSet',
      type: NOT_ACCEPTED_ENTITY_TYPE,
      id: NOT_ACCEPTED_ID,
      path: NOT_ACCEPTED_ENTRIES_PATH,
      itemId: 'told',
    },
  };
  act(() => {
    for (const handler of broadcastHandlers) {
      handler({ envelope, outcome: { status: 'applied' }, notAcceptedPostState: { entries } });
    }
  });
}

/** The host's list becomes `workspaces`, and every page hears it. */
function listBecomes(workspaces: ExtensionWorkspace[]): void {
  list.workspaces = workspaces;
  act(() => {
    for (const hearer of list.hearers) hearer();
  });
}

function Page({ shown }: { shown: string | null }): null {
  useNotAcceptedTelling({ shownWorkspaceId: shown, switchWorkspace });
  timeline = useNotifications();
  return null;
}

const page = (shown: string | null) => (
  <ConfigProvider theme={{ token: { motion: false } }}>
    <AntApp>
      <Page shown={shown} />
    </AntApp>
  </ConfigProvider>
);

/** Opens a page on `shown` and waits until it has that workspace's record. */
async function open(shown: string): Promise<ReturnType<typeof render>> {
  const view = render(page(shown));
  await act(async () => {
    await getNotAcceptedSyncMirrorForWorkspace(shown).hydrated;
  });
  return view;
}

const toastOf = (workspaceId: string): HTMLElement | null => screen.queryByTestId(`not-accepted-told-${workspaceId}`);
const showOf = (workspaceId: string): HTMLElement => screen.getByTestId(`not-accepted-told-${workspaceId}-show`);
const press = async (button: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(button);
  });
};
/** Close the one toast on the page by its own close button. */
const closeToast = async (): Promise<void> => {
  const close = document.querySelector<HTMLElement>('.ant-notification-notice-close');
  if (close === null) throw new Error('no toast to close');
  await press(close);
};

describe('a page says what the record of the workspace it shows holds', () => {
  it('as a toast with the count, the workspace and Show, and the same in the timeline', async () => {
    record.set(TEAM, [kept(TEAM, 'req-login'), kept(TEAM, 'req-signup'), kept(TEAM, 'req-reset')]);

    await open(TEAM);

    expect(screen.getByText('3 changes not accepted')).toBeTruthy();
    expect(toastOf(TEAM)?.textContent).toBe('Team API');
    expect(showOf(TEAM).textContent).toBe('Show');
    expect(timeline).toHaveLength(1);
    expect(timeline[0]).toMatchObject({
      severity: 'warning',
      title: '3 changes not accepted in Team API',
      description: 'Undone here and kept on this device for 30 days.',
    });
    expect(timeline[0].actions?.map((action) => action.label)).toEqual(['Show']);
  });

  it('says one change in the singular', async () => {
    record.set(TEAM, [kept(TEAM, 'req-login')]);

    await open(TEAM);

    expect(screen.getByText('1 change not accepted')).toBeTruthy();
    expect(timeline[0].title).toBe('1 change not accepted in Team API');
  });

  it('says nothing where the record holds no entry', async () => {
    await open(TEAM);

    expect(toastOf(TEAM)).toBeNull();
    expect(timeline).toEqual([]);
  });

  it('does not say again, on a page opened later, what this browser has said', async () => {
    record.set(TEAM, [kept(TEAM, 'req-login')]);
    await open(TEAM);
    expect(toastOf(TEAM)).not.toBeNull();

    cleanup();
    disposeAllNotAcceptedSyncMirrors();
    __resetNotificationsForTests();
    await open(TEAM);

    expect(toastOf(TEAM)).toBeNull();
    expect(timeline).toEqual([]);
  });

  it('says an item refused again once the toast is closed, alone', async () => {
    record.set(TEAM, [kept(TEAM, 'req-login', 1_000), kept(TEAM, 'req-signup', 1_000)]);
    await open(TEAM);
    expect(screen.getByText('2 changes not accepted')).toBeTruthy();
    await closeToast();
    expect(toastOf(TEAM)).toBeNull();

    hostTells(TEAM, [kept(TEAM, 'req-login', 9_000), kept(TEAM, 'req-signup', 1_000)]);

    expect(screen.getByText('1 change not accepted')).toBeTruthy();
    expect(timeline.map((entry) => entry.title)).toEqual([
      '1 change not accepted in Team API',
      '2 changes not accepted in Team API',
    ]);
  });
});

describe('a toast still on the page', () => {
  it('takes in what is heard after it went up, and so does its line in the timeline', async () => {
    await open(PERSONAL);

    hostTells(TEAM, [kept(TEAM, 'req-login')]);
    expect(screen.getByText('1 change not accepted')).toBeTruthy();
    hostTells(TEAM, [kept(TEAM, 'req-login'), kept(TEAM, 'req-signup')]);

    expect(screen.getByText('2 changes not accepted')).toBeTruthy();
    expect(screen.queryByText('1 change not accepted')).toBeNull();
    expect(timeline.map((entry) => entry.title)).toEqual(['2 changes not accepted in Team API']);
  });

  it('counts an item refused again meanwhile once', async () => {
    record.set(TEAM, [kept(TEAM, 'req-login', 1_000), kept(TEAM, 'req-signup', 1_000)]);
    await open(TEAM);

    hostTells(TEAM, [kept(TEAM, 'req-login', 9_000), kept(TEAM, 'req-signup', 1_000)]);

    expect(screen.getByText('2 changes not accepted')).toBeTruthy();
    expect(timeline.map((entry) => entry.title)).toEqual(['2 changes not accepted in Team API']);
  });

  it('is taken down when its workspace leaves the list, its line in the timeline with it', async () => {
    await open(PERSONAL);
    hostTells(TEAM, [kept(TEAM, 'req-login')]);
    hostTells(PERSONAL, [kept(PERSONAL, 'req-notes')]);

    listBecomes([makeWorkspace(PERSONAL, 'Personal')]);

    expect(toastOf(TEAM)).toBeNull();
    expect(toastOf(PERSONAL)?.textContent).toBe('Personal');
    expect(timeline.map((entry) => entry.title)).toEqual(['1 change not accepted in Personal']);
  });
});

describe('a refusal in a workspace the page does not show', () => {
  it('is said at once, that workspace named', async () => {
    await open(PERSONAL);

    hostTells(TEAM, [kept(TEAM, 'req-login'), kept(TEAM, 'req-signup')]);

    expect(screen.getByText('2 changes not accepted')).toBeTruthy();
    expect(toastOf(TEAM)?.textContent).toBe('Team API');
    expect(toastOf(PERSONAL)).toBeNull();
    expect(timeline.map((entry) => entry.title)).toEqual(['2 changes not accepted in Team API']);
  });

  it('is not said of a workspace off the list, which stays unsaid', async () => {
    list.workspaces = [makeWorkspace(PERSONAL, 'Personal')];
    await open(PERSONAL);

    hostTells(TEAM, [kept(TEAM, 'req-login')]);
    expect(toastOf(TEAM)).toBeNull();
    expect(timeline).toEqual([]);

    list.workspaces = [makeWorkspace(TEAM, 'Team API'), makeWorkspace(PERSONAL, 'Personal')];
    hostTells(TEAM, [kept(TEAM, 'req-login')]);

    expect(toastOf(TEAM)?.textContent).toBe('Team API');
  });
});

describe('a kept copy', () => {
  it('is said as the workspace kept, with what its record holds beside it left to the list', async () => {
    await open(PERSONAL);

    hostTells(TEAM, [keptCopy(TEAM), kept(TEAM, 'req-login')]);

    expect(screen.getByText('Workspace kept as your own copy')).toBeTruthy();
    expect(toastOf(TEAM)?.textContent).toBe('Team API');
    expect(timeline[0]).toMatchObject({
      title: 'Team API kept as your own copy',
      description: 'The server did not accept this workspace, so it is now your own copy.',
    });
  });

  it('stays said as the workspace kept when what moved into its record is heard after', async () => {
    await open(PERSONAL);

    hostTells(TEAM, [keptCopy(TEAM)]);
    hostTells(TEAM, [keptCopy(TEAM), kept(TEAM, 'req-login')]);

    expect(screen.getByText('Workspace kept as your own copy')).toBeTruthy();
    expect(screen.queryByText('1 change not accepted')).toBeNull();
    expect(timeline.map((entry) => entry.title)).toEqual(['Team API kept as your own copy']);
  });
});

describe('Show', () => {
  it('asks for the list of the shown workspace with no switch', async () => {
    record.set(TEAM, [kept(TEAM, 'req-login')]);
    await open(TEAM);

    await press(showOf(TEAM));

    expect(switched).toEqual([]);
    expect(revealed).toBe(1);
    expect(takeNotAcceptedReveal(TEAM)).toBe(true);
  });

  it('switches to another workspace first, then asks for its list', async () => {
    await open(PERSONAL);
    hostTells(TEAM, [kept(TEAM, 'req-login')]);

    await press(showOf(TEAM));

    expect(switched).toEqual([TEAM]);
    expect(revealed).toBe(1);
    expect(takeNotAcceptedReveal(PERSONAL)).toBe(false);
    expect(takeNotAcceptedReveal(TEAM)).toBe(true);
  });

  it('asks for nothing where the switch was called off', async () => {
    switchAnswers = false;
    await open(PERSONAL);
    hostTells(TEAM, [kept(TEAM, 'req-login')]);

    await press(showOf(TEAM));

    expect(switched).toEqual([TEAM]);
    expect(revealed).toBe(0);
    expect(takeNotAcceptedReveal(TEAM)).toBe(false);
  });

  it('reads the page as it is at the press', async () => {
    const view = await open(PERSONAL);
    hostTells(TEAM, [kept(TEAM, 'req-login')]);

    view.rerender(page(TEAM));
    await press(showOf(TEAM));

    expect(switched).toEqual([]);
    expect(takeNotAcceptedReveal(TEAM)).toBe(true);
  });

  it("does the same from the timeline's entry", async () => {
    await open(PERSONAL);
    hostTells(TEAM, [kept(TEAM, 'req-login')]);

    await act(async () => {
      timeline[0].actions?.[0].run();
    });

    expect(switched).toEqual([TEAM]);
    expect(takeNotAcceptedReveal(TEAM)).toBe(true);
  });
});

describe('a page that is not in front', () => {
  it('says nothing until it is, then says what each record last held', async () => {
    record.set(PERSONAL, [kept(PERSONAL, 'req-notes')]);
    visibility = 'hidden';
    await open(PERSONAL);
    hostTells(TEAM, [kept(TEAM, 'req-login')]);
    hostTells(TEAM, [kept(TEAM, 'req-login'), kept(TEAM, 'req-signup')]);

    expect(toastOf(TEAM)).toBeNull();
    expect(toastOf(PERSONAL)).toBeNull();
    expect(timeline).toEqual([]);
    expect(window.localStorage.getItem('oh.notAcceptedTold')).toBeNull();

    pageComes('visible');

    expect(toastOf(PERSONAL)?.textContent).toBe('Personal');
    expect(toastOf(TEAM)?.textContent).toBe('Team API');
    expect(timeline.map((entry) => entry.title).sort()).toEqual([
      '1 change not accepted in Personal',
      '2 changes not accepted in Team API',
    ]);
  });
});
