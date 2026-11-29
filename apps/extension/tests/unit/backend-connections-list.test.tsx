/**
 * "Synced with" and its row in progress — `BackendConnectionsList` with
 * `BackendDraftRow` over the flow in `backend-row-in-progress.ts`.
 *
 * Pins what the page shows and what each press reaches:
 *   - "Sign in to a server…" opens the row with the caret in its field
 *     and turns both verbs off; nothing is stored;
 *   - one line per answer of the address, with its one action;
 *   - Enter signs in; the waiting line for a browser window and for a
 *     code; how a try that ended reads;
 *   - the pairing code and the token under the row, and their refusals;
 *   - Esc in a field of the row ends the row and reaches nobody above;
 *   - the record of a row that is landing stays off the list, then
 *     carries a strip that says what joining brought, until dismissed;
 *   - a row's address reads as its page, never as the socket URL;
 *   - "Connect desktop app" opens the desktop app's row already pairing,
 *     with no field; its fallback's lines, primary and code; "Require
 *     verified pairing"; its landing; the verb gone once it has a row;
 *   - a row whose credential expired says what brings it back, by place;
 *     its button draws the row in progress in that row's place, under
 *     its own name, with every other way in off; the ✕ gives the listed
 *     row back; landed, it says who is signed in again, and "Not you?"
 *     signs that session out; no popover opens from the list;
 *   - the ⋯ menu by kind: Connect or Disconnect, Rename, Change address…
 *     for a server, Remove…, and no Edit;
 *   - Rename turns the name into a field holding what the row reads as;
 *     Enter and a press elsewhere save the label, Esc leaves it, and no
 *     wire is touched; a name saved as the row's default is saved empty;
 *   - Change address… draws the field in the row's place behind the
 *     row's own dot, with Save off until the new address answers as the
 *     same server; Save writes it, and the strip says so once the wire
 *     opened again; the ✕ gives the row back as it was;
 *   - the row's own Connect opens no overlay: the row reads
 *     "Connecting…", and says under itself why a Connect was turned down.
 */

import {
  __clearBackendsForTests,
  createBackend,
  getBackends,
  refreshBackendsFromHostStorage,
  updateBackend,
} from '@openheaders/core/backends';
import { getHostBridge, type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import {
  type NmAutoPairResult,
  type PairWithCodeResult,
  registerCapability,
  type ServerMetaRead,
  type ServerSignInApi,
  type ServerSignInPollResult,
  type ServerSignInStartResult,
  unregisterCapability,
} from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  type ProbeConnectionResult,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
} from '@openheaders/core/identity';
import { type HostStorage, setHostStorage } from '@openheaders/core/storage';
import type {
  BackendConnection,
  BackendSyncStatus,
  BackendSyncStatusSnapshot,
  ExtensionWorkspace,
  Org,
} from '@openheaders/core/types';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { BackendConnectionsList } from '@openheaders/ui/workbench/settings/components/backend-connections-list';
import {
  __resetRowInProgressForTests,
  ADDRESS_INVALID_PAUSE_MS,
  getRowInProgress,
  isRowSurfaceMounted,
  setRowSurfaceAdopt,
} from '@openheaders/ui/workbench/settings/components/backend-row-in-progress';
import { set as setSetting } from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type { ReactElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const live = vi.hoisted(() => ({
  workspaces: [] as Array<{ id: string; name: string; orgId: string }>,
  /** The workspace list has been read: a surface draws once before it has. */
  ready: true,
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useWorkspaces', () => ({
  useWorkspaces: (): { workspaces: Array<Pick<ExtensionWorkspace, 'id' | 'name' | 'orgId'>>; isReady: boolean } => ({
    workspaces: live.ready ? live.workspaces : [],
    isReady: live.ready,
  }),
}));

const ADDRESS = 'https://team.openheaders.io';
const URL_WS = 'wss://team.openheaders.io';
const LINK = 'https://team.openheaders.io/auth/oauth/verify?user_code=BCDF-GHJK';
const DESKTOP_WS = 'ws://127.0.0.1:8137';
const ACME: Org = { id: 'org-acme', name: 'Acme', hostKind: 'desktop', isPrivate: false };

/** A pause of the flow plus room for the answer to be drawn. */
const AFTER_PAUSE = { timeout: ADDRESS_INVALID_PAUSE_MS + 1_500 };

const scrolledIntoView: Element[] = [];

beforeAll(() => {
  // The row brings itself into view from a ResizeObserver; this one reports once, on observe.
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly report: ResizeObserverCallback) {}
    observe(): void {
      this.report([], this);
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  (globalThis as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver = ResizeObserverStub;
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element): void {
    scrolledIntoView.push(this);
  };
});

function createHostStorageFake(): HostStorage {
  const map = new Map<string, unknown>();
  return {
    get: async (spec) => map.get(spec.key) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(specs)) out[k] = map.get(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      map.set(spec.key, value);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) map.set(spec.key, value);
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) map.delete(spec.key);
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: () => () => undefined,
  };
}

const json = (payload: unknown): ServerMetaRead => ({ answer: 'json', payload });
const CLAIMED = json({ unclaimed: false, requiresCode: false });
const PASSWORD_SERVER: Record<string, ServerMetaRead> = {
  '/auth/setup/meta': CLAIMED,
  '/auth/password/meta': json({ enabled: true }),
};
const SSO_SERVER: Record<string, ServerMetaRead> = {
  '/auth/setup/meta': CLAIMED,
  '/auth/oidc/meta': json({ enabled: true, provider: 'Company SSO' }),
};
const CODE_ONLY_SERVER: Record<string, ServerMetaRead> = { '/auth/setup/meta': CLAIMED };
const UNCLAIMED_SERVER: Record<string, ServerMetaRead> = {
  '/auth/setup/meta': json({ unclaimed: true, requiresCode: false }),
};

const REDIRECT: ServerSignInStartResult = { ok: true, kind: 'redirect', handle: 'h1', expiresAt: Date.now() + 600_000 };
const DEVICE: ServerSignInStartResult = {
  ok: true,
  kind: 'device',
  handle: 'h1',
  userCode: 'BCDF-GHJK',
  verificationUri: 'https://team.openheaders.io/auth/oauth/verify',
  verificationUriComplete: LINK,
  expiresAt: Date.now() + 300_000,
  intervalSeconds: 5,
};
const PENDING: ServerSignInPollResult = { status: 'pending', retryAfterMs: 1_000 };
const APPROVED: ServerSignInPollResult = { status: 'approved', secret: 'oh_session' };
const WELCOMED: ProbeConnectionResult = {
  ok: true,
  latencyMs: 4,
  protocolVersion: 1,
  role: 'daemon',
  agent: 'daemon',
  orgId: 'org-acme',
  orgName: 'Acme',
  user: { displayName: 'John Doe', email: 'john.doe@openheaders.io' },
};
const NOT_WELCOMED: ProbeConnectionResult = { ok: false, reason: 'handshake-rejected', rejectReason: 'auth-required' };
const GRANTED: NmAutoPairResult = { ok: true, token: 'nm_session', browser: 'chrome' };

interface Rig {
  /** What each meta route answers; a route left out answers as a page that is not the server's. */
  meta: Record<string, ServerMetaRead>;
  fetchMeta: ReturnType<typeof vi.fn<ServerSignInApi['fetchMeta']>>;
  start: ReturnType<typeof vi.fn<ServerSignInApi['start']>>;
  poll: ReturnType<typeof vi.fn<ServerSignInApi['poll']>>;
  cancel: ReturnType<typeof vi.fn<ServerSignInApi['cancel']>>;
  signOut: ReturnType<typeof vi.fn<ServerSignInApi['signOut']>>;
  probe: ReturnType<typeof vi.fn<(url: string, opts: { authToken?: string }) => Promise<ProbeConnectionResult>>>;
  pair: ReturnType<typeof vi.fn<(input: { url: string; code: string }) => Promise<PairWithCodeResult>>>;
  open: ReturnType<typeof vi.fn<(url: string) => Promise<{ ok: boolean }>>>;
  handOff: ReturnType<typeof vi.fn<(input: { url: string }) => Promise<NmAutoPairResult>>>;
}

function makeRig(): Rig {
  const rig: Rig = {
    meta: PASSWORD_SERVER,
    fetchMeta: vi.fn(async ({ path }) => rig.meta[path] ?? { answer: 'other', status: 200 }),
    start: vi.fn(async () => REDIRECT),
    poll: vi.fn(async () => PENDING),
    cancel: vi.fn(async () => undefined),
    signOut: vi.fn(async () => ({ ok: true })),
    probe: vi.fn(async () => WELCOMED),
    pair: vi.fn(async (): Promise<PairWithCodeResult> => ({ ok: true, token: 'oh_paired', tokenId: 't1' })),
    open: vi.fn(async () => ({ ok: true })),
    handOff: vi.fn(async (): Promise<NmAutoPairResult> => GRANTED),
  };
  const api: ServerSignInApi = {
    start: rig.start,
    poll: rig.poll,
    cancel: rig.cancel,
    signOut: rig.signOut,
    fetchMeta: rig.fetchMeta,
  };
  registerCapability('serverSignIn', () => api);
  registerCapability('backendProbe', rig.probe);
  registerCapability('pairWithCode', rig.pair);
  registerCapability('openExternalUrl', rig.open);
  registerCapability('nmAutoPair', rig.handOff);
  return rig;
}

function page(surfaceWorkspaceId: string | null): ReactElement {
  return (
    <AntApp>
      <EditingScopeWorkspaceProvider workspaceId={surfaceWorkspaceId}>
        <BackendConnectionsList host="extension" />
      </EditingScopeWorkspaceProvider>
    </AntApp>
  );
}

function mount(surfaceWorkspaceId: string | null = null): ReturnType<typeof render> {
  return render(page(surfaceWorkspaceId));
}

const button = (name: string): HTMLButtonElement => screen.getByRole('button', { name }) as HTMLButtonElement;
const field = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Server address' }) as HTMLInputElement;
const draft = (): HTMLElement | null => screen.queryByTestId('synced-draft-row');
const codePanel = (): HTMLElement | null => screen.queryByRole('group', { name: 'Pairing code' });
const codeCells = (): HTMLInputElement[] => Array.from(codePanel()?.querySelectorAll('input') ?? []);

/** The row's primary, by its word: while its spinner leaves, its accessible name still carries "loading". */
function primary(word: string): HTMLButtonElement {
  const found = within(draft() as HTMLElement)
    .getByText(word)
    .closest('button');
  if (found === null) throw new Error(`"${word}" is not on a button`);
  return found;
}

/** The primary once it is no longer busy — a button drops a press while its loading state lingers. */
async function ready(word: string): Promise<HTMLButtonElement> {
  const found = primary(word);
  await waitFor(() => expect(found.className).not.toContain('ant-btn-loading'));
  return found;
}

function openRow(): void {
  fireEvent.click(button('Sign in to a server…'));
}

function connectDesktopApp(): void {
  fireEvent.click(button('Connect desktop app'));
}

const desktopVerb = (): HTMLElement | null => screen.queryByRole('button', { name: 'Connect desktop app' });

function typeAddress(text: string): void {
  fireEvent.change(field(), { target: { value: text } });
}

function pressEnter(element: Element): void {
  fireEvent.keyDown(element, { key: 'Enter' });
  fireEvent.keyUp(element, { key: 'Enter' });
}

/** The row landed and its join settled — a pin that ends sooner leaves the flow running into the next one. */
async function landed(): Promise<void> {
  await waitFor(() => expect(getRowInProgress().landings).toHaveLength(1));
}

/** The row open on `text`, asked at once by Enter. */
function ask(text = ADDRESS): void {
  openRow();
  typeAddress(text);
  pressEnter(field());
}

const EXPIRED: BackendSyncStatus = {
  state: 'red',
  message: 'Back-end requires authentication',
  context: { phase: 'rejected', reason: 'auth-required' },
};
const GREEN: BackendSyncStatus = { state: 'green', message: 'Synced' };

let slots: BackendSyncStatusSnapshot = {};
let slotListeners = new Set<(payload: BackendSyncStatusSnapshot) => void>();
let restoreBridge: () => void = () => undefined;

/** The wire's slot of one connection, as the background would report it. */
function setSlot(backendId: string, entry: BackendSyncStatus): void {
  slots = { ...slots, [backendId]: entry };
  for (const fn of [...slotListeners]) fn(slots);
}

/** A bridge that answers the per-backend slots a pin sets; {@link restoreBridge} puts the earlier one back. */
function installSlotFeed(): void {
  slots = {};
  slotListeners = new Set();
  const previous = getHostBridge();
  const bridge: HostBridge = {
    async call(type, ..._args) {
      if (type === 'getBackendSyncStatusSnapshot') return { snapshot: slots } as never;
      throw new Error(`unexpected rpc ${String(type)}`);
    },
    broadcast: () => {},
    subscribe: (type, handler) => {
      const fn = handler as (payload: BackendSyncStatusSnapshot) => void;
      if (type === 'backendSyncStatusUpdated') slotListeners.add(fn);
      return () => slotListeners.delete(fn);
    },
    presence: () => () => {},
  };
  setHostBridge(bridge);
  restoreBridge = () => {
    if (previous) setHostBridge(previous);
  };
}

const listed = (): HTMLElement[] => screen.queryAllByTestId('synced-row');
const xButton = (): HTMLElement => within(draft() as HTMLElement).getByRole('button', { name: 'Cancel' });

/** Open a listed row's ⋯ and answer one of its items: the menu is drawn outside the row. */
async function menuItem(row: HTMLElement, name: string): Promise<HTMLElement> {
  fireEvent.click(within(row).getByTestId('synced-row-menu'));
  const found = await screen.findAllByRole('menuitem', { name });
  return found[found.length - 1];
}

let rig: Rig;

beforeEach(async () => {
  setCurrentHost('extension');
  setHostStorage(createHostStorageFake());
  __clearBackendsForTests();
  await refreshBackendsFromHostStorage();
  clearIdentitySnapshot();
  await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-11-29T00:00:00.000Z' });
  __resetRowInProgressForTests();
  live.workspaces = [];
  live.ready = true;
  scrolledIntoView.length = 0;
  rig = makeRig();
});

afterEach(() => {
  cleanup();
  for (const name of ['serverSignIn', 'backendProbe', 'pairWithCode', 'openExternalUrl', 'nmAutoPair'] as const) {
    unregisterCapability(name);
  }
});

describe('the verb and the draft row', () => {
  it('opens the row with the caret in its field, turns both verbs off, and stores nothing', () => {
    mount();
    expect(isRowSurfaceMounted()).toBe(true);
    expect(draft()).toBeNull();

    openRow();

    expect(document.activeElement).toBe(field());
    expect(button('Sign in to a server…').disabled).toBe(true);
    expect(button('Connect desktop app').disabled).toBe(true);
    expect(primary('Sign in').disabled).toBe(true);
    expect(screen.getByText(/^The address your administrator gave you/)).toBeTruthy();
    expect(scrolledIntoView).toContain(draft());
    expect(getBackends()).toEqual([]);
  });

  it('the ✕ ends the row and gives the verbs back', () => {
    mount();
    openRow();
    fireEvent.click(within(draft() as HTMLElement).getByRole('button', { name: 'Cancel' }));
    expect(draft()).toBeNull();
    expect(button('Sign in to a server…').disabled).toBe(false);
  });

  it('leaving the page says so to the flow, and the row is there on return', () => {
    const page = mount();
    openRow();
    typeAddress('team');
    page.unmount();
    expect(isRowSurfaceMounted()).toBe(false);

    mount();
    expect(field().value).toBe('team');
  });
});

describe('what the address answered', () => {
  it('says the text does not read as an address, after its pause', async () => {
    mount();
    openRow();
    typeAddress('nope host');
    expect(await screen.findByText('That does not read as an address.', {}, AFTER_PAUSE)).toBeTruthy();
    expect(primary('Sign in').disabled).toBe(true);
  });

  it('says it is looking, and that the sign-in opens when the address answers', () => {
    rig.fetchMeta.mockReturnValue(new Promise(() => undefined));
    mount();
    ask();
    expect(screen.getByText('Looking for a server at team.openheaders.io…')).toBeTruthy();
    expect(screen.getByText('The sign-in opens as soon as it answers.')).toBeTruthy();
    expect(primary('Sign in').className).toContain('ant-btn-loading');
    expect(rig.start).not.toHaveBeenCalled();
  });

  it('names a server, reads its address back as its page, and says how a person signs in there', async () => {
    mount();
    openRow();
    typeAddress('team.openheaders.io');
    expect(await screen.findByText('OpenHeaders Server', {}, AFTER_PAUSE)).toBeTruthy();
    expect(screen.getByText(ADDRESS)).toBeTruthy();
    expect(screen.getByText('You sign in on its page, with your own account.')).toBeTruthy();
    expect(primary('Sign in').disabled).toBe(false);
    expect(rig.start).not.toHaveBeenCalled();
  }, 10_000);

  it('names the identity provider of a server that signs in through one', async () => {
    rig.meta = SSO_SERVER;
    mount();
    openRow();
    typeAddress(ADDRESS);
    expect(await screen.findByText('You sign in on its page, with Company SSO.', {}, AFTER_PAUSE)).toBeTruthy();
  }, 10_000);

  it('warns of plain http to a public name', async () => {
    mount();
    openRow();
    typeAddress('http://team.openheaders.io');
    expect(await screen.findByText(/^Not encrypted\./, {}, AFTER_PAUSE)).toBeTruthy();
  }, 10_000);

  it.each([
    ['a page that is not the server', {}, 'team.openheaders.io answers, but it is not an OpenHeaders Server.'],
    [
      'a name the server does not accept',
      { '/auth/setup/meta': { answer: 'other', status: 403 } },
      'team.openheaders.io answers, but does not accept that name.',
    ],
    [
      'a device the server refuses for now',
      { '/auth/setup/meta': { answer: 'other', status: 429 } },
      'team.openheaders.io is refusing requests from this device for now.',
    ],
    ['silence', { '/auth/setup/meta': { answer: 'none' } }, 'Nothing answered at team.openheaders.io.'],
  ] as const)('%s reads as its own line, and the primary asks again', async (_name, meta, title) => {
    rig.meta = meta;
    mount();
    ask();
    expect(await screen.findByText(title)).toBeTruthy();

    rig.meta = PASSWORD_SERVER;
    fireEvent.click(await ready('Try again'));
    expect(await screen.findByText('OpenHeaders Server')).toBeTruthy();
    expect(rig.start).not.toHaveBeenCalled();
  });

  it('a server with no administrator opens its page, and is asked again when the window comes back', async () => {
    rig.meta = UNCLAIMED_SERVER;
    mount();
    ask();
    expect(await screen.findByText('This server has no administrator yet.')).toBeTruthy();
    expect(primary('Sign in').disabled).toBe(true);

    fireEvent.click(button('Open team.openheaders.io'));
    expect(rig.open).toHaveBeenCalledWith(ADDRESS);

    rig.meta = PASSWORD_SERVER;
    fireEvent(window, new Event('focus'));
    expect(await screen.findByText('OpenHeaders Server')).toBeTruthy();
  });

  it('an address the list already holds shows that row, and the draft ends', async () => {
    const held = await createBackend({ url: URL_WS, label: 'Acme' });
    mount();
    ask();
    expect(await screen.findByText('Already connected — Acme.')).toBeTruthy();
    expect(screen.getByText('This browser syncs with that server now.')).toBeTruthy();
    expect(primary('Sign in').disabled).toBe(true);
    scrolledIntoView.length = 0;

    fireEvent.click(button('Show it in the list'));

    expect(draft()).toBeNull();
    expect(scrolledIntoView.map((row) => (row as HTMLElement).dataset.backendId)).toEqual([held.id]);
    expect(rig.fetchMeta).not.toHaveBeenCalled();
  });

  it("the desktop app's own address offers its verb, which ends the draft and starts the desktop app's row", async () => {
    rig.handOff.mockReturnValue(new Promise(() => undefined));
    mount();
    ask('127.0.0.1:8137');
    expect(await screen.findByText('That is the desktop app on this computer.')).toBeTruthy();
    expect(screen.getByText('It connects in one click, with no sign-in.')).toBeTruthy();

    fireEvent.click(within(draft() as HTMLElement).getByRole('button', { name: 'Connect desktop app' }));

    const row = within(draft() as HTMLElement);
    expect(row.getByText('Pairing…')).toBeTruthy();
    expect(row.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getBackends()).toEqual([]);
  });

  it('the desktop app that already has a row is shown in the list', async () => {
    await createBackend({ url: DESKTOP_WS });
    mount();
    ask('127.0.0.1:8137');
    expect(await screen.findByText('It is in the list already.')).toBeTruthy();
    fireEvent.click(button('Show it in the list'));
    expect(draft()).toBeNull();
  });
});

describe('the sign-in', () => {
  it('Enter signs in; the wait names the host, reads the address back, and can be cancelled', async () => {
    mount();
    ask();
    expect(await screen.findByText('Waiting for you in the browser…')).toBeTruthy();
    expect(rig.start).toHaveBeenCalledWith({ url: URL_WS });
    const row = within(draft() as HTMLElement);
    expect(row.getByText('team.openheaders.io')).toBeTruthy();
    expect(row.getByText(ADDRESS)).toBeTruthy();
    expect(row.queryByRole('textbox')).toBeNull();

    fireEvent.click(row.getByRole('button', { name: 'Cancel' }));

    expect(rig.cancel).toHaveBeenCalledWith({ handle: 'h1' });
    expect(field().value).toBe(ADDRESS);
    expect(primary('Sign in').disabled).toBe(false);
  });

  it('"Open the page again" starts a fresh browser window', async () => {
    mount();
    ask();
    fireEvent.click(await screen.findByText('Open the page again'));
    await waitFor(() => expect(rig.start).toHaveBeenCalledTimes(2));
    expect(rig.cancel).toHaveBeenCalledWith({ handle: 'h1' });
  });

  it('a code grant shows the code and its link, and opens the link again when asked', async () => {
    rig.start.mockResolvedValue(DEVICE);
    mount();
    ask();
    expect(await screen.findByText('Approve the code in the browser…')).toBeTruthy();
    expect(screen.getByTestId('draft-row-sign-in-code').textContent).toBe('BCDF-GHJK');
    expect(screen.getByTestId('draft-row-sign-in-link').textContent).toContain(LINK);
    expect(rig.open).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Open the page again'));
    expect(rig.open).toHaveBeenCalledTimes(2);
    expect(rig.start).toHaveBeenCalledTimes(1);
  });

  it('a try that ended is one more line, and the primary tries again', async () => {
    rig.start.mockResolvedValueOnce({ ok: false, reason: 'too-many-pending' });
    mount();
    ask();
    expect(await screen.findByText('team.openheaders.io has too many sign-ins waiting.')).toBeTruthy();
    expect(screen.getByText('Try again in a few minutes.')).toBeTruthy();
    expect(screen.getByText('OpenHeaders Server')).toBeTruthy();

    fireEvent.click(await ready('Try again'));
    expect(await screen.findByText('Waiting for you in the browser…')).toBeTruthy();
  });

  it('a sign-in the live connection refused keeps its credential: the primary connects again', async () => {
    rig.poll.mockResolvedValueOnce(APPROVED);
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'open-failed' });
    mount();
    ask();
    expect(await screen.findByText('Signed in, but the live connection is blocked.', {}, AFTER_PAUSE)).toBeTruthy();
    expect(screen.queryByText('Have a pairing code or token?')).toBeNull();

    fireEvent.click(await ready('Connect again'));
    await landed();
    expect(getBackends()).toHaveLength(1);
    expect(rig.start).toHaveBeenCalledTimes(1);
  }, 10_000);
});

describe('a pairing code or a token', () => {
  it('a server that takes a code only opens the code at once, and pairs on six digits', async () => {
    rig.meta = CODE_ONLY_SERVER;
    mount();
    ask();
    expect(await screen.findByText('It takes a pairing code or a token from its administrator.')).toBeTruthy();
    expect(codeCells()).toHaveLength(6);
    expect(document.activeElement).toBe(field());
    expect(primary('Pair').disabled).toBe(true);
    expect(screen.queryByText("Sign in on the server's page instead")).toBeNull();
    expect(rig.start).not.toHaveBeenCalled();

    fireEvent.input(codeCells()[0], { target: { value: '123456' } });
    expect(primary('Pair').disabled).toBe(false);
    fireEvent.click(await ready('Pair'));

    await landed();
    expect(rig.pair).toHaveBeenCalledWith({ url: URL_WS, code: '123456' });
    expect(getBackends()[0]).toMatchObject({ url: URL_WS, authToken: 'oh_paired', enabled: true });
  });

  it('a refused code is said under the cells and the code stays to be fixed; Enter in a cell pairs', async () => {
    rig.meta = CODE_ONLY_SERVER;
    rig.pair.mockResolvedValueOnce({ ok: false, reason: 'expired' });
    mount();
    ask();
    await screen.findByText('It takes a pairing code or a token from its administrator.');

    fireEvent.input(codeCells()[0], { target: { value: '000000' } });
    pressEnter(codeCells()[5]);

    expect(await screen.findByText('That code was not accepted.')).toBeTruthy();
    expect(screen.getByText('Get a fresh one and try again.')).toBeTruthy();
    expect(codeCells().map((cell) => cell.value)).toEqual(['0', '0', '0', '0', '0', '0']);
    expect(getBackends()).toEqual([]);
  });

  it('a token the server refuses is said under the field once the row is back', async () => {
    rig.meta = CODE_ONLY_SERVER;
    rig.probe.mockResolvedValueOnce(NOT_WELCOMED);
    mount();
    ask();
    fireEvent.click(await screen.findByText('Use a token instead'));
    const token = screen.getByLabelText('Token') as HTMLInputElement;
    expect(document.activeElement).toBe(token);
    expect(primary('Pair').disabled).toBe(true);

    fireEvent.change(token, { target: { value: 'oh_wrong' } });
    fireEvent.click(await ready('Pair'));

    expect(await screen.findByText('That token was not accepted.')).toBeTruthy();
    expect(rig.probe).toHaveBeenCalledWith(URL_WS, expect.objectContaining({ authToken: 'oh_wrong' }));
    expect((screen.getByLabelText('Token') as HTMLInputElement).value).toBe('');
    expect(screen.getByText('Use a pairing code instead')).toBeTruthy();
    expect(getBackends()).toEqual([]);
  });

  it('a server with a page sign-in offers the code on a link, and the way back to its page', async () => {
    mount();
    openRow();
    typeAddress(ADDRESS);
    fireEvent.click(await screen.findByText('Have a pairing code or token?', {}, AFTER_PAUSE));

    expect(document.activeElement).toBe(codeCells()[0]);
    expect(primary('Pair').disabled).toBe(true);
    pressEnter(field());
    expect(rig.start).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Sign in on the server's page instead"));
    expect(codePanel()).toBeNull();
    expect(primary('Sign in').disabled).toBe(false);
  }, 10_000);

  it('a server with no administrator yet offers the code under its line, and a token connects', async () => {
    rig.meta = UNCLAIMED_SERVER;
    mount();
    ask();
    expect(await screen.findByText('This server has no administrator yet.')).toBeTruthy();
    expect(codePanel()).toBeNull();

    fireEvent.click(screen.getByText('Have a pairing code or token?'));
    expect(codeCells()).toHaveLength(6);
    expect(primary('Pair').disabled).toBe(true);
    expect(screen.queryByText("Sign in on the server's page instead")).toBeNull();
    expect(screen.getByText('This server has no administrator yet.')).toBeTruthy();

    // The window coming back asks the address again only while nothing is being typed under the row.
    rig.fetchMeta.mockClear();
    fireEvent(window, new Event('focus'));
    expect(rig.fetchMeta).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Use a token instead'));
    fireEvent.change(screen.getByLabelText('Token'), { target: { value: 'oh_operator' } });
    fireEvent.click(await ready('Pair'));

    await landed();
    expect(rig.start).not.toHaveBeenCalled();
    expect(getBackends()[0]).toMatchObject({ url: URL_WS, authToken: 'oh_operator', enabled: true });
  });

  it('a connection blocked at a server with no administrator yet is said under its line', async () => {
    rig.meta = UNCLAIMED_SERVER;
    rig.probe.mockResolvedValueOnce({ ok: false, reason: 'open-failed' });
    mount();
    ask();
    fireEvent.click(await screen.findByText('Have a pairing code or token?'));
    fireEvent.click(screen.getByText('Use a token instead'));
    fireEvent.change(screen.getByLabelText('Token'), { target: { value: 'oh_operator' } });
    fireEvent.click(await ready('Pair'));

    expect(await screen.findByText('Signed in, but the live connection is blocked.')).toBeTruthy();
    expect(screen.getByText('This server has no administrator yet.')).toBeTruthy();
    expect(getBackends()).toEqual([]);

    fireEvent.click(await ready('Connect again'));
    await landed();
    expect(getBackends()).toHaveLength(1);
  });
});

describe('Esc', () => {
  it('in a field of the row ends the row, and nobody above the row hears it', async () => {
    rig.meta = CODE_ONLY_SERVER;
    const above = vi.fn();
    const onWindow = vi.fn();
    const hearEscape = (hear: () => void) => (e: { key: string }) => {
      if (e.key === 'Escape') hear();
    };
    const onWindowKey = hearEscape(onWindow);
    window.addEventListener('keydown', onWindowKey);
    render(
      <AntApp>
        <div role="dialog" aria-label="Settings" onKeyDown={hearEscape(above)}>
          <BackendConnectionsList host="extension" />
        </div>
      </AntApp>,
    );

    openRow();
    typeAddress('team');
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(draft()).toBeNull();

    ask();
    await screen.findByText('It takes a pairing code or a token from its administrator.');
    fireEvent.keyDown(codeCells()[0], { key: 'Escape' });
    expect(draft()).toBeNull();
    expect(above).not.toHaveBeenCalled();
    expect(onWindow).not.toHaveBeenCalled();

    openRow();
    fireEvent.keyDown(within(draft() as HTMLElement).getByRole('button', { name: 'Cancel' }), { key: 'Escape' });
    expect(draft()).not.toBeNull();
    expect(above).toHaveBeenCalledTimes(1);
    expect(onWindow).toHaveBeenCalledTimes(1);
    window.removeEventListener('keydown', onWindowKey);
  });
});

describe('landing', () => {
  it('the record of a row that is landing stays off the list; landed, its row says what joining brought', async () => {
    let settle: () => void = () => undefined;
    setRowSurfaceAdopt(() => new Promise<void>((resolve) => (settle = resolve)));
    rig.meta = CODE_ONLY_SERVER;
    const page = mount('ws-payments');
    ask();
    await screen.findByText('It takes a pairing code or a token from its administrator.');
    fireEvent.input(codeCells()[0], { target: { value: '123456' } });
    fireEvent.click(await ready('Pair'));

    expect(await screen.findByText('Signed in as John Doe. Syncing workspaces…')).toBeTruthy();
    await waitFor(() => expect(getRowInProgress().pendingRecordId).not.toBeNull());
    const [record] = getBackends();
    expect(screen.queryAllByTestId('synced-row')).toEqual([]);
    expect(within(draft() as HTMLElement).queryByRole('button')).toBeNull();

    await recordJoinedOrg(ACME, record.id);
    await refreshIdentitySnapshotFromHostStorage();
    live.workspaces = [
      { id: 'ws-payments', name: 'Payments API', orgId: ACME.id },
      { id: 'ws-billing', name: 'Billing', orgId: ACME.id },
      { id: 'ws-own', name: 'Personal', orgId: 'org-home' },
    ];
    settle();

    const strip = within(await screen.findByTestId('synced-row-landed'));
    expect(draft()).toBeNull();
    expect(screen.getAllByTestId('synced-row')).toHaveLength(1);
    expect(strip.getByText('2 workspaces synced. Payments API is open.')).toBeTruthy();
    expect(strip.getByText('Signed in as John Doe.')).toBeTruthy();
    expect(button('Sign in to a server…').disabled).toBe(false);

    fireEvent.click(strip.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByTestId('synced-row-landed')).toBeNull();
    expect(getRowInProgress().landings).toEqual([]);
    page.unmount();
  });

  it('a place that shares no workspace yet says so, with the way to its page', async () => {
    rig.meta = CODE_ONLY_SERVER;
    mount();
    ask();
    await screen.findByText('It takes a pairing code or a token from its administrator.');
    fireEvent.input(codeCells()[0], { target: { value: '123456' } });
    fireEvent.click(await ready('Pair'));

    const strip = within(await screen.findByTestId('synced-row-landed'));
    expect(strip.getByText('No workspaces are shared with you yet.')).toBeTruthy();
    expect(strip.getByText('An administrator grants them. Signed in as John Doe.')).toBeTruthy();

    fireEvent.click(strip.getByRole('button', { name: 'Open team.openheaders.io' }));
    expect(rig.open).toHaveBeenCalledWith(ADDRESS);
  });

  it('says nothing of what joining brought until the workspace list is read', async () => {
    rig.meta = CODE_ONLY_SERVER;
    live.ready = false;
    const mounted = mount();
    ask();
    await screen.findByText('It takes a pairing code or a token from its administrator.');
    fireEvent.input(codeCells()[0], { target: { value: '123456' } });
    fireEvent.click(await ready('Pair'));

    await landed();
    await waitFor(() => expect(listed()).toHaveLength(1));
    expect(screen.queryByTestId('synced-row-landed')).toBeNull();
    expect(screen.queryByText('No workspaces are shared with you yet.')).toBeNull();

    live.ready = true;
    mounted.rerender(page(null));
    expect(await screen.findByText('No workspaces are shared with you yet.')).toBeTruthy();
  });
});

describe('the rows', () => {
  it("a server's address reads as its page and the desktop app's as host and port", async () => {
    await createBackend({ url: URL_WS, label: 'Acme' });
    await createBackend({ url: DESKTOP_WS });
    mount();
    const rows = screen.getAllByTestId('synced-row');
    expect(within(rows[0]).getByText(ADDRESS)).toBeTruthy();
    expect(within(rows[1]).getByText('127.0.0.1:8137')).toBeTruthy();
    expect(screen.queryByText(URL_WS)).toBeNull();
  });
});

describe('the desktop app', () => {
  const UNANSWERED = 'The desktop app did not answer, or could not verify this browser.';

  afterEach(() => {
    setSetting('backend.requireNmIdentity', false);
  });

  it('the verb opens its row already pairing: no field, no button, both verbs out of reach, nothing stored', () => {
    rig.handOff.mockReturnValue(new Promise(() => undefined));
    mount();
    connectDesktopApp();

    const row = within(draft() as HTMLElement);
    expect(row.getByText('Desktop app on this computer')).toBeTruthy();
    expect(row.getByText('Pairing…')).toBeTruthy();
    expect(row.getByText('127.0.0.1:8137')).toBeTruthy();
    expect(row.queryByRole('textbox')).toBeNull();
    expect(row.queryByRole('button')).toBeNull();
    expect(desktopVerb()).toBeNull();
    expect(button('Sign in to a server…').disabled).toBe(true);
    expect(rig.handOff).toHaveBeenCalledWith({ url: DESKTOP_WS });
    expect(getBackends()).toEqual([]);
  });

  it('a granted hand-off lands as its row: the count and the open workspace, no person, no page, the verb gone', async () => {
    let settle: () => void = () => undefined;
    setRowSurfaceAdopt(() => new Promise<void>((resolve) => (settle = resolve)));
    const page = mount('ws-payments');
    connectDesktopApp();

    expect(await screen.findByText('Syncing workspaces…')).toBeTruthy();
    await waitFor(() => expect(getRowInProgress().pendingRecordId).not.toBeNull());
    const [record] = getBackends();
    expect(record).toMatchObject({ url: DESKTOP_WS, authToken: 'nm_session', enabled: true });
    expect(screen.queryAllByTestId('synced-row')).toEqual([]);

    await recordJoinedOrg(ACME, record.id);
    await refreshIdentitySnapshotFromHostStorage();
    live.workspaces = [
      { id: 'ws-payments', name: 'Payments API', orgId: ACME.id },
      { id: 'ws-billing', name: 'Billing', orgId: ACME.id },
    ];
    settle();

    const strip = within(await screen.findByTestId('synced-row-landed'));
    expect(strip.getByText('2 workspaces synced. Payments API is open.')).toBeTruthy();
    expect(strip.queryByText(/Signed in as/)).toBeNull();
    expect(strip.queryByRole('button', { name: /^Open / })).toBeNull();
    expect(desktopVerb()).toBeNull();
    expect(button('Sign in to a server…').disabled).toBe(false);
    page.unmount();
  });

  it('a desktop app that has brought no workspace yet says the count alone', async () => {
    mount();
    connectDesktopApp();
    const strip = within(await screen.findByTestId('synced-row-landed'));
    expect(strip.getByText('0 workspaces synced.')).toBeTruthy();
    expect(strip.queryByText('No workspaces are shared with you yet.')).toBeNull();
    expect(strip.queryByRole('button', { name: /^Open / })).toBeNull();
  });

  it('a desktop app that does not answer says so on the row, and "Try again" sends the hand-off again', async () => {
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'unreachable' });
    mount();
    connectDesktopApp();

    expect(await screen.findByText(UNANSWERED)).toBeTruthy();
    const row = within(draft() as HTMLElement);
    expect(row.getByText('Not paired')).toBeTruthy();
    expect(row.getByText('Open it on this computer, then try again.')).toBeTruthy();
    expect(row.getByText('Pair with a code instead')).toBeTruthy();
    expect(codePanel()).toBeNull();
    expect(desktopVerb()).toBeNull();
    expect(getBackends()).toEqual([]);

    fireEvent.click(await ready('Try again'));

    await landed();
    expect(rig.handOff).toHaveBeenCalledTimes(2);
    expect(getBackends()[0]).toMatchObject({ url: DESKTOP_WS, authToken: 'nm_session', enabled: true });
  });

  it('"Pair with a code instead" opens the code and says where it comes from; the way back sends the hand-off', async () => {
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'refused' });
    rig.pair.mockResolvedValueOnce({ ok: false, reason: 'expired' });
    mount();
    connectDesktopApp();
    fireEvent.click(await screen.findByText('Pair with a code instead'));

    expect(
      screen.getByText('Pairing code — from the desktop app: Backup and Sync › Your devices › Pair a device'),
    ).toBeTruthy();
    expect(document.activeElement).toBe(codeCells()[0]);
    expect(primary('Pair').disabled).toBe(true);

    fireEvent.input(codeCells()[0], { target: { value: '000000' } });
    pressEnter(codeCells()[5]);

    expect(await screen.findByText('That code was not accepted.')).toBeTruthy();
    expect(rig.pair).toHaveBeenCalledWith({ url: DESKTOP_WS, code: '000000' });
    expect(codeCells().map((cell) => cell.value)).toEqual(['0', '0', '0', '0', '0', '0']);
    expect(getBackends()).toEqual([]);

    fireEvent.click(screen.getByText('Try automatic pairing instead'));

    await landed();
    expect(rig.handOff).toHaveBeenCalledTimes(2);
  });

  it('a code from the desktop app pairs on six digits', async () => {
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'refused' });
    mount();
    connectDesktopApp();
    fireEvent.click(await screen.findByText('Pair with a code instead'));
    fireEvent.input(codeCells()[0], { target: { value: '123456' } });
    fireEvent.click(await ready('Pair'));

    await landed();
    expect(getBackends()[0]).toMatchObject({ url: DESKTOP_WS, authToken: 'oh_paired', enabled: true });
    expect(rig.handOff).toHaveBeenCalledTimes(1);
  });

  it('a token the desktop app refuses brings the row back open on the token', async () => {
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'refused' });
    rig.probe.mockResolvedValueOnce(NOT_WELCOMED);
    mount();
    connectDesktopApp();
    fireEvent.click(await screen.findByText('Pair with a code instead'));
    fireEvent.click(screen.getByText('Use a token instead'));
    fireEvent.change(screen.getByLabelText('Token'), { target: { value: 'oh_wrong' } });
    fireEvent.click(await ready('Pair'));

    expect(await screen.findByText('That token was not accepted.')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('Token'));
    expect(screen.queryByText(UNANSWERED)).toBeNull();
    expect(getBackends()).toEqual([]);
  });

  it('under "Require verified pairing" the row says why there is no code, and offers "Try again" alone', async () => {
    setSetting('backend.requireNmIdentity', true);
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'refused' });
    mount();
    connectDesktopApp();

    expect(await screen.findByText(UNANSWERED)).toBeTruthy();
    expect(screen.getByText('A pairing code is not an option here: "Require verified pairing" is on.')).toBeTruthy();
    expect(screen.queryByText('Pair with a code instead')).toBeNull();
    expect(codePanel()).toBeNull();
    expect((await ready('Try again')).disabled).toBe(false);
  });

  it('a browser with no hand-off opens on the code, and Esc in a cell ends the row', () => {
    unregisterCapability('nmAutoPair');
    mount();
    connectDesktopApp();

    expect(codeCells()).toHaveLength(6);
    expect(document.activeElement).toBe(codeCells()[0]);
    expect(primary('Pair').disabled).toBe(true);
    expect(screen.queryByText('Try automatic pairing instead')).toBeNull();
    expect(screen.queryByText(UNANSWERED)).toBeNull();

    fireEvent.keyDown(codeCells()[0], { key: 'Escape' });
    expect(draft()).toBeNull();
    expect(button('Connect desktop app').disabled).toBe(false);
  });

  it('the verb is not drawn once the desktop app has a row; a daemon on another port is a server', async () => {
    await createBackend({ url: 'ws://127.0.0.1:9000' });
    const page = mount();
    expect(desktopVerb()).not.toBeNull();
    page.unmount();

    await createBackend({ url: DESKTOP_WS });
    mount();
    expect(desktopVerb()).toBeNull();
    expect(button('Sign in to a server…').disabled).toBe(false);
  });
});

describe('a credential the place no longer takes', () => {
  /** A listed connection whose credential expired: enabled, the old token stored, its slot refused. */
  async function expired(url: string, label = ''): Promise<BackendConnection> {
    const created = await createBackend({ url, label, authToken: 'oh_old' });
    await updateBackend(created.id, { enabled: true });
    setSlot(created.id, EXPIRED);
    return created;
  }

  beforeEach(installSlotFeed);

  afterEach(() => {
    cleanup();
    restoreBridge();
  });

  it('a row that landed and then needs a sign-in says that, and no longer who is signed in', async () => {
    rig.meta = CODE_ONLY_SERVER;
    mount();
    ask();
    await screen.findByText('It takes a pairing code or a token from its administrator.');
    fireEvent.input(codeCells()[0], { target: { value: '123456' } });
    fireEvent.click(await ready('Pair'));
    expect(await screen.findByTestId('synced-row-landed')).toBeTruthy();

    setSlot(getBackends()[0].id, EXPIRED);

    expect(await screen.findByRole('button', { name: 'Sign in again' })).toBeTruthy();
    expect(screen.queryByTestId('synced-row-landed')).toBeNull();
    expect(screen.queryByText(/Signed in as John Doe/)).toBeNull();
  });

  it('says what brings it back, by place, with the one button that does it — and opens no popover', async () => {
    await expired(URL_WS, 'Acme');
    await expired(DESKTOP_WS);
    rig.fetchMeta.mockReturnValue(new Promise(() => undefined));
    mount();

    const [server, desktopApp] = await waitFor(() => {
      expect(screen.getByText('Sign-in needed')).toBeTruthy();
      return listed();
    });
    expect(within(server).getByRole('status', { name: 'Sign-in needed' })).toBeTruthy();
    expect(within(server).getByRole('button', { name: 'Sign in again' })).toBeTruthy();
    expect(within(desktopApp).getByText('Pairing needed')).toBeTruthy();
    expect(within(desktopApp).getByRole('button', { name: 'Pair again' })).toBeTruthy();
    expect(screen.queryByText('Re-pair needed')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Re-pair' })).toBeNull();

    fireEvent.click(button('Sign in again'));
    expect(document.querySelector('.ant-popover')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('"Sign in again" draws the row in its place under its own name, with every other way in off', async () => {
    const record = await expired(URL_WS, 'Acme');
    await expired(DESKTOP_WS);
    let answer: (read: ServerMetaRead) => void = () => undefined;
    rig.fetchMeta.mockImplementation(
      ({ path }) =>
        new Promise((resolve) => {
          if (path === '/auth/setup/meta') answer = resolve;
          else resolve(rig.meta[path] ?? { answer: 'other', status: 200 });
        }),
    );
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in again' }));

    const row = within(draft() as HTMLElement);
    expect(row.getByText('Acme')).toBeTruthy();
    expect(row.getByText('Checking…')).toBeTruthy();
    expect(row.getByText(ADDRESS)).toBeTruthy();
    expect(row.queryByRole('textbox')).toBeNull();
    expect(row.queryByRole('button')).toBeNull();
    expect(listed()).toHaveLength(1);
    expect(draft()?.nextElementSibling).toBe(listed()[0]);
    expect(button('Pair again').disabled).toBe(true);
    expect(button('Sign in to a server…').disabled).toBe(true);
    expect(getBackends()[0]).toMatchObject({ id: record.id, authToken: 'oh_old' });

    answer(CLAIMED);
    expect(await screen.findByText('Waiting for you in the browser…')).toBeTruthy();
    expect(within(draft() as HTMLElement).getByText('Acme')).toBeTruthy();
    expect(rig.start).toHaveBeenCalledWith({ url: URL_WS });
    expect(getBackends()).toHaveLength(2);
  });

  it('a sign-in that was declined is said on the row; the ✕ gives the listed row back as it was', async () => {
    const record = await expired(URL_WS, 'Acme');
    rig.poll.mockResolvedValueOnce({ status: 'denied' });
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in again' }));

    expect(await screen.findByText("The sign-in was declined on the server's page.", {}, AFTER_PAUSE)).toBeTruthy();
    const row = within(draft() as HTMLElement);
    expect(row.getByText('Acme')).toBeTruthy();
    expect(row.getByText('Sign-in needed')).toBeTruthy();
    expect(row.getByText('Have a pairing code or token?')).toBeTruthy();
    expect(row.queryByText('OpenHeaders Server')).toBeNull();
    expect(row.queryByText('You sign in on its page, with your own account.')).toBeNull();
    expect((await ready('Try again')).disabled).toBe(false);

    fireEvent.click(xButton());

    expect(draft()).toBeNull();
    expect(listed()).toHaveLength(1);
    expect(button('Sign in again').disabled).toBe(false);
    expect(getBackends()).toMatchObject([{ id: record.id, authToken: 'oh_old', enabled: true }]);
  }, 10_000);

  it('a cancelled wait rests on "Sign in again" with how a person signs in there', async () => {
    await expired(URL_WS, 'Acme');
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in again' }));
    await screen.findByText('Waiting for you in the browser…');
    fireEvent.click(within(draft() as HTMLElement).getByRole('button', { name: 'Cancel' }));

    expect(screen.getByText('You sign in on its page, with your own account.')).toBeTruthy();
    fireEvent.click(await ready('Sign in again'));
    expect(await screen.findByText('Waiting for you in the browser…')).toBeTruthy();
    expect(rig.start).toHaveBeenCalledTimes(2);
  });

  it('a server that takes a code only rests on the code', async () => {
    await expired(URL_WS, 'Acme');
    rig.meta = CODE_ONLY_SERVER;
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in again' }));

    expect(await screen.findByText('It takes a pairing code or a token from its administrator.')).toBeTruthy();
    expect(codeCells()).toHaveLength(6);
    expect(primary('Pair').disabled).toBe(true);
    expect(within(draft() as HTMLElement).getByText('Sign-in needed')).toBeTruthy();
    expect(rig.start).not.toHaveBeenCalled();
  });

  it('an address that no longer answers says so, and "Try again" signs in once it does', async () => {
    await expired(URL_WS, 'Acme');
    rig.meta = { '/auth/setup/meta': { answer: 'none' } };
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in again' }));

    expect(await screen.findByText('Nothing answered at team.openheaders.io.')).toBeTruthy();
    expect(within(draft() as HTMLElement).getByText('Sign-in needed')).toBeTruthy();
    expect(rig.start).not.toHaveBeenCalled();

    rig.meta = PASSWORD_SERVER;
    fireEvent.click(await ready('Try again'));
    expect(await screen.findByText('Waiting for you in the browser…')).toBeTruthy();
  });

  it('landed, the listed row says who is signed in again; "Not you?" signs that session out and signs in again', async () => {
    const record = await expired(URL_WS, 'Acme');
    rig.poll.mockResolvedValueOnce(APPROVED);
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in again' }));

    expect(await screen.findByText('Signed in as John Doe. Syncing workspaces…', {}, AFTER_PAUSE)).toBeTruthy();
    await waitFor(() => expect(getBackends()[0].authToken).toBe('oh_session'));
    expect(getRowInProgress().pendingRecordId).toBeNull();
    setSlot(record.id, GREEN);

    const strip = within(await screen.findByTestId('synced-row-landed'));
    expect(draft()).toBeNull();
    expect(strip.getByText('Signed in again as John Doe.')).toBeTruthy();
    expect(strip.queryByText(/workspaces synced/)).toBeNull();
    expect(within(listed()[0]).getByText('Connected')).toBeTruthy();
    expect(getBackends()).toHaveLength(1);
    expect(button('Sign in to a server…').disabled).toBe(false);

    fireEvent.click(strip.getByText('Not you?'));

    expect(rig.signOut).toHaveBeenCalledTimes(1);
    expect(rig.signOut).toHaveBeenCalledWith({ url: URL_WS, token: 'oh_session' });
    expect(screen.queryByTestId('synced-row-landed')).toBeNull();
    expect(await screen.findByText('Waiting for you in the browser…')).toBeTruthy();
    expect(within(draft() as HTMLElement).getByText('Acme')).toBeTruthy();
  }, 10_000);

  it('a landing a code made names nobody to sign out', async () => {
    const record = await expired(URL_WS, 'Acme');
    rig.meta = CODE_ONLY_SERVER;
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in again' }));
    await screen.findByText('It takes a pairing code or a token from its administrator.');
    fireEvent.input(codeCells()[0], { target: { value: '123456' } });
    fireEvent.click(await ready('Pair'));
    await waitFor(() => expect(getBackends()[0].authToken).toBe('oh_paired'));
    setSlot(record.id, GREEN);

    const strip = within(await screen.findByTestId('synced-row-landed'));
    expect(strip.getByText('Signed in again as John Doe.')).toBeTruthy();
    expect(strip.queryByText('Not you?')).toBeNull();
  });

  it('"Pair again" sends the hand-off from the desktop app\'s own row, and lands with its count', async () => {
    const record = await expired(DESKTOP_WS);
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Pair again' }));

    await waitFor(() => expect(getBackends()[0].authToken).toBe('nm_session'));
    expect(rig.handOff).toHaveBeenCalledWith({ url: DESKTOP_WS });
    expect(within(draft() as HTMLElement).getByText('Desktop app on this computer')).toBeTruthy();
    setSlot(record.id, GREEN);

    const strip = within(await screen.findByTestId('synced-row-landed'));
    expect(strip.getByText('0 workspaces synced.')).toBeTruthy();
    expect(strip.queryByText(/Signed in/)).toBeNull();
    expect(getBackends()).toHaveLength(1);
    expect(desktopVerb()).toBeNull();
  });

  it('a desktop app that does not answer says so in its row, and the ✕ gives "Pair again" back', async () => {
    await expired(DESKTOP_WS);
    rig.handOff.mockResolvedValueOnce({ ok: false, reason: 'unreachable' });
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Pair again' }));

    expect(await screen.findByText('The desktop app did not answer, or could not verify this browser.')).toBeTruthy();
    const row = within(draft() as HTMLElement);
    expect(row.getByText('Desktop app on this computer')).toBeTruthy();
    expect(row.getByText('Not paired')).toBeTruthy();
    expect(row.getByText('Pair with a code instead')).toBeTruthy();
    expect(desktopVerb()).toBeNull();

    fireEvent.click(xButton());
    expect(draft()).toBeNull();
    expect(button('Pair again').disabled).toBe(false);
    expect(getBackends()).toMatchObject([{ authToken: 'oh_old' }]);
  });

  it('a new row in progress turns every repair button off', async () => {
    await expired(URL_WS, 'Acme');
    mount();
    await screen.findByRole('button', { name: 'Sign in again' });
    openRow();
    expect(button('Sign in again').disabled).toBe(true);
  });
});

describe('the ⋯ menu, Rename, Change address… and Connect', () => {
  const NEW_ADDRESS = 'https://acme.openheaders.io';
  const NEW_WS = 'wss://acme.openheaders.io';
  const OPENED_BEFORE = '2026-11-29T10:00:00.000Z';

  /** A listed server that is connected: enabled, its wire green, joined as Acme. */
  async function connected(label = ''): Promise<BackendConnection> {
    const created = await createBackend({ url: URL_WS, label, authToken: 'oh_token' });
    await updateBackend(created.id, { enabled: true, lastConnectedAt: OPENED_BEFORE });
    await recordJoinedOrg(ACME, created.id);
    await refreshIdentitySnapshotFromHostStorage();
    setSlot(created.id, GREEN);
    return created;
  }

  const nameField = (): HTMLInputElement =>
    screen.getByRole('textbox', { name: 'Connection name' }) as HTMLInputElement;
  const noNameField = (): boolean => screen.queryByRole('textbox', { name: 'Connection name' }) === null;
  const save = (): HTMLButtonElement => primary('Save');

  async function changeAddress(row: HTMLElement, text?: string): Promise<void> {
    fireEvent.click(await menuItem(row, 'Change address…'));
    if (text !== undefined) typeAddress(text);
  }

  beforeEach(installSlotFeed);

  afterEach(() => {
    cleanup();
    restoreBridge();
  });

  it("a server's menu is Disconnect, Rename, Change address… and Remove…; the desktop app's has no address", async () => {
    await connected();
    const desktopApp = await createBackend({ url: DESKTOP_WS });
    await updateBackend(desktopApp.id, { enabled: true });
    setSlot(desktopApp.id, GREEN);
    mount();
    await screen.findAllByText('Connected');

    await menuItem(listed()[0], 'Disconnect');
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Disconnect',
      'Rename',
      'Change address…',
      'Remove…',
    ]);
    expect(screen.queryByRole('menuitem', { name: 'Edit…' })).toBeNull();
    cleanup();

    mount();
    await screen.findAllByText('Connected');
    await menuItem(listed()[1], 'Rename');
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Disconnect',
      'Rename',
      'Remove…',
    ]);
  });

  it('Rename turns the name into a field holding what the row reads as; Enter saves it and touches no wire', async () => {
    const record = await connected();
    mount();
    await screen.findByText('Connected');
    fireEvent.click(await menuItem(listed()[0], 'Rename'));

    expect(nameField().value).toBe('Acme');
    expect(document.activeElement).toBe(nameField());
    expect([nameField().selectionStart, nameField().selectionEnd]).toEqual([0, 4]);
    expect(draft()).toBeNull();

    fireEvent.change(nameField(), { target: { value: '  Acme prod ' } });
    pressEnter(nameField());

    await waitFor(() => expect(getBackends()[0].label).toBe('Acme prod'));
    expect(noNameField()).toBe(true);
    expect(within(listed()[0]).getByText('Acme prod')).toBeTruthy();
    expect(within(listed()[0]).getByText('Connected')).toBeTruthy();
    expect(getBackends()).toMatchObject([
      { id: record.id, url: URL_WS, authToken: 'oh_token', enabled: true, lastConnectedAt: OPENED_BEFORE },
    ]);
    expect(rig.probe).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a press elsewhere saves the name too, and Esc leaves it — heard by nobody above the row', async () => {
    await connected('Acme');
    const above = vi.fn();
    render(
      <AntApp>
        <div role="dialog" aria-label="Settings" onKeyDown={(e) => e.key === 'Escape' && above()}>
          <BackendConnectionsList host="extension" />
        </div>
      </AntApp>,
    );
    await screen.findByText('Connected');

    fireEvent.click(await menuItem(listed()[0], 'Rename'));
    fireEvent.change(nameField(), { target: { value: 'Staging' } });
    fireEvent.blur(nameField());
    await waitFor(() => expect(getBackends()[0].label).toBe('Staging'));
    expect(noNameField()).toBe(true);

    fireEvent.click(await menuItem(listed()[0], 'Rename'));
    fireEvent.change(nameField(), { target: { value: 'Never saved' } });
    fireEvent.keyDown(nameField(), { key: 'Escape' });
    expect(noNameField()).toBe(true);
    expect(within(listed()[0]).getByText('Staging')).toBeTruthy();
    expect(getBackends()[0].label).toBe('Staging');
    expect(above).not.toHaveBeenCalled();
  });

  it("a name saved as the row's own default is saved empty, for the desktop app and for a server", async () => {
    const desktopApp = await createBackend({ url: DESKTOP_WS });
    const server = await connected();
    mount();
    await screen.findByText('Connected');

    fireEvent.click(await menuItem(listed()[0], 'Rename'));
    expect(nameField().value).toBe('Desktop app on this computer');
    fireEvent.change(nameField(), { target: { value: 'Mac mini' } });
    pressEnter(nameField());
    await waitFor(() => expect(getBackends()[0]).toMatchObject({ id: desktopApp.id, label: 'Mac mini' }));

    fireEvent.click(await menuItem(listed()[0], 'Rename'));
    fireEvent.change(nameField(), { target: { value: 'Desktop app on this computer' } });
    pressEnter(nameField());
    await waitFor(() => expect(getBackends()[0].label).toBe(''));

    fireEvent.click(await menuItem(listed()[1], 'Rename'));
    expect(nameField().value).toBe('Acme');
    pressEnter(nameField());
    expect(noNameField()).toBe(true);
    expect(getBackends()[1]).toMatchObject({ id: server.id, label: '' });

    fireEvent.click(await menuItem(listed()[1], 'Rename'));
    fireEvent.change(nameField(), { target: { value: '   ' } });
    pressEnter(nameField());
    expect(noNameField()).toBe(true);
    expect(within(listed()[1]).getByText('Acme')).toBeTruthy();
  });

  it("Change address… draws the field in the row's place behind its own dot, Save off, every other way in off", async () => {
    const record = await connected();
    const desktopApp = await createBackend({ url: DESKTOP_WS, authToken: 'oh_old' });
    await updateBackend(desktopApp.id, { enabled: true });
    setSlot(desktopApp.id, EXPIRED);
    mount();
    await screen.findByText('Connected');
    await changeAddress(listed()[0]);

    const row = within(draft() as HTMLElement);
    expect(field().value).toBe(ADDRESS);
    expect(document.activeElement).toBe(field());
    expect(row.getByRole('status', { name: 'Connected' })).toBeTruthy();
    expect(row.getByText('Acme stays connected at its current address until you save.')).toBeTruthy();
    expect(save().disabled).toBe(true);
    expect(listed()).toHaveLength(1);
    expect(draft()?.nextElementSibling).toBe(listed()[0]);
    expect(button('Pair again').disabled).toBe(true);
    expect(button('Sign in to a server…').disabled).toBe(true);
    expect(getBackends()[0]).toMatchObject({ id: record.id, url: URL_WS });
    expect(rig.probe).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(xButton());
    expect(draft()).toBeNull();
    expect(listed()).toHaveLength(2);
    expect(within(listed()[0]).getByText(ADDRESS)).toBeTruthy();
    expect(getBackends()[0]).toMatchObject({ url: URL_WS, authToken: 'oh_token', enabled: true });
  });

  it('an address that answers as the same server turns Save on; saved, the strip says so once the wire opened again', async () => {
    const record = await connected();
    mount();
    await screen.findByText('Connected');
    await changeAddress(listed()[0], NEW_ADDRESS);

    expect(await screen.findByText('Acme answers at this address.', {}, AFTER_PAUSE)).toBeTruthy();
    expect(screen.queryByText('This is its current address.')).toBeNull();
    expect(rig.probe).toHaveBeenCalledWith(NEW_WS, expect.objectContaining({ authToken: 'oh_token' }));
    expect(getBackends()[0].url).toBe(URL_WS);

    fireEvent.click(await ready('Save'));
    await waitFor(() => expect(getBackends()[0].url).toBe(NEW_WS));
    await waitFor(() => expect(draft()).toBeNull());
    expect(within(listed()[0]).getByText(NEW_ADDRESS)).toBeTruthy();
    expect(screen.queryByTestId('synced-row-landed')).toBeNull();
    expect(button('Sign in to a server…').disabled).toBe(false);

    await updateBackend(record.id, { lastConnectedAt: '2026-11-29T10:05:00.000Z' });
    const strip = within(await screen.findByTestId('synced-row-landed'));
    expect(strip.getByText('Connected at the new address.')).toBeTruthy();
    expect(strip.queryByText(/workspaces synced/)).toBeNull();
    fireEvent.click(strip.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByTestId('synced-row-landed')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  }, 10_000);

  it('its own address reads as its current one, and cannot be saved', async () => {
    await connected();
    mount();
    await screen.findByText('Connected');
    await changeAddress(listed()[0], 'team.openheaders.io');
    pressEnter(field());

    expect(await screen.findByText('This is its current address.')).toBeTruthy();
    expect(screen.getByText('Acme answers at this address.')).toBeTruthy();
    expect(save().disabled).toBe(true);
    expect(rig.probe).not.toHaveBeenCalled();
  });

  it('another server, a refused credential and silence each say their own line, and Save stays off', async () => {
    await connected();
    mount();
    await screen.findByText('Connected');

    rig.probe.mockResolvedValueOnce({ ...WELCOMED, orgId: 'org-other', orgName: 'Other' });
    await changeAddress(listed()[0], NEW_ADDRESS);
    pressEnter(field());
    expect(await screen.findByText('A different server answers at this address.')).toBeTruthy();
    expect(screen.getByText('Sign in to it as its own connection.')).toBeTruthy();
    expect(save().disabled).toBe(true);

    rig.probe.mockResolvedValueOnce(NOT_WELCOMED);
    typeAddress('https://moved.openheaders.io');
    pressEnter(field());
    expect(await screen.findByText('The server did not accept this sign-in.')).toBeTruthy();
    expect(screen.queryByText('A different server answers at this address.')).toBeNull();
    expect(save().disabled).toBe(true);

    rig.meta = { '/auth/setup/meta': { answer: 'none' } };
    typeAddress('https://gone.openheaders.io');
    pressEnter(field());
    expect(await screen.findByText('Nothing answered at gone.openheaders.io.')).toBeTruthy();
    expect(save().disabled).toBe(true);

    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(draft()).toBeNull();
    expect(getBackends()[0]).toMatchObject({ url: URL_WS, authToken: 'oh_token' });
  });

  it('a row that is off says nothing under its field until it is typed in', async () => {
    const record = await connected();
    await updateBackend(record.id, { enabled: false });
    mount();
    await screen.findByText('Off');
    await changeAddress(listed()[0]);

    expect(field().value).toBe(ADDRESS);
    expect(within(draft() as HTMLElement).getByRole('status', { name: 'Off' })).toBeTruthy();
    expect(screen.queryByText(/stays connected/)).toBeNull();
  });

  it('while a row is open Change address… is off, and Rename is not', async () => {
    await connected();
    mount();
    await screen.findByText('Connected');
    openRow();

    const item = await menuItem(listed()[0], 'Change address…');
    expect(item.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(item);
    expect(field().value).toBe('');

    fireEvent.click(screen.getAllByRole('menuitem', { name: 'Rename' })[0]);
    expect(nameField().value).toBe('Acme');
  });

  it("Connect opens no overlay: the row reads Connecting… while the gate's dial is out, then its own wire", async () => {
    const record = await connected();
    await updateBackend(record.id, { enabled: false });
    let welcome: (result: ProbeConnectionResult) => void = () => undefined;
    rig.probe.mockReturnValueOnce(new Promise((resolve) => (welcome = resolve)));
    mount();
    await screen.findByText('Off');

    fireEvent.click(await menuItem(listed()[0], 'Connect'));
    expect(await within(listed()[0]).findByText('Connecting…')).toBeTruthy();
    expect(document.querySelector('.ant-modal')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getBackends()[0].enabled).toBe(false);
    expect(rig.probe).toHaveBeenCalledWith(URL_WS, expect.objectContaining({ authToken: 'oh_token' }));

    welcome(WELCOMED);
    await waitFor(() => expect(getBackends()[0].enabled).toBe(true));
    expect(await within(listed()[0]).findByText('Connected')).toBeTruthy();
    expect(document.body.textContent).not.toContain('Connected to');
  });

  it('a Connect nothing answered says so under the row until dismissed, and the row stays off', async () => {
    const record = await connected();
    await updateBackend(record.id, { enabled: false });
    const desktopApp = await createBackend({ url: DESKTOP_WS });
    rig.probe.mockResolvedValue({ ok: false, reason: 'timeout' });
    mount();
    await screen.findAllByText('Off');

    fireEvent.click(await menuItem(listed()[0], 'Connect'));
    const strip = within(await within(listed()[0]).findByTestId('synced-row-connect-refused'));
    expect(strip.getByText('Nothing answered at team.openheaders.io.')).toBeTruthy();
    expect(within(listed()[0]).getByText('Off')).toBeTruthy();
    expect(getBackends()[0].enabled).toBe(false);
    expect(document.querySelector('.ant-notification')).toBeNull();
    fireEvent.click(strip.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByTestId('synced-row-connect-refused')).toBeNull();

    fireEvent.click(screen.getAllByTestId('synced-row-menu')[1]);
    const connects = await screen.findAllByRole('menuitem', { name: 'Connect' });
    fireEvent.click(connects[connects.length - 1]);
    expect(
      await within(listed()[1]).findByText('The desktop app did not answer, or could not verify this browser.'),
    ).toBeTruthy();
    expect(getBackends()[1]).toMatchObject({ id: desktopApp.id, enabled: false });
  });

  it('a Connect whose credential the place no longer takes turns the row on, to be signed in to again', async () => {
    const record = await connected();
    await updateBackend(record.id, { enabled: false });
    rig.probe.mockResolvedValueOnce(NOT_WELCOMED);
    mount();
    await screen.findByText('Off');

    fireEvent.click(await menuItem(listed()[0], 'Connect'));
    await waitFor(() => expect(getBackends()[0].enabled).toBe(true));
    setSlot(record.id, EXPIRED);

    expect(await screen.findByRole('button', { name: 'Sign in again' })).toBeTruthy();
    expect(screen.queryByTestId('synced-row-connect-refused')).toBeNull();
  });
});
