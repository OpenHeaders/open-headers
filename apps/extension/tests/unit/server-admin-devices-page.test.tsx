/**
 * The three Paired devices pages — Devices, Sign-in sessions, Revoked or
 * expired: each is one list in a bordered box, its head the list's name,
 * how many lines it holds and one sentence of it; a list with no line
 * keeps its box and says so inside it. A search narrows a
 * list, and so does each column's filter, whose values say how many
 * lines they would list. A line says its state in the Status column. A
 * press on a line opens it under its row, one at a time, with what its
 * client said and what the ledger keeps of its token. Generate token and Pair a device are dialogs
 * that ask first who the device is for, from the directory's active
 * users; Rotate and Revoke each ask first, a sign-in by its own words,
 * and a press on them is not a press on the row. Nothing waits for a
 * Save.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { personFill } from '@openheaders/ui/workbench/components/server-admin/person-colour';
import ServerAdminTab from '@openheaders/ui/workbench/components/server-admin/ServerAdminTab';
import { __resetServerAdminStatusForTests } from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import type { DirectoryUser } from '@openheaders/ui/workbench/components/server-admin/use-server-directory';
import type { TokenRow } from '@openheaders/ui/workbench/settings/components/backend-tokens/use-token-ledger';
import type { PairedDevicesSection } from '@openheaders/ui/workbench/types';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { funnel, pickValues, valuesOffered } from '../helpers/column-filter';
import { makeDirectoryUser } from '../helpers/directory-user';
import { fieldAt } from '../helpers/form-fields';
import { ownersOffered, pickKind, pickOwner } from '../helpers/new-device-form';
import { makeTokenRow } from '../helpers/token-row';
import '../helpers/resize-observer';
// The editors' header reads the save shortcut's label from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

// Ant's responsive observer probes matchMedia, which jsdom lacks; its Table measures itself by the helper above.
window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const { mockCall, mockSubscribe } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  mockSubscribe: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: mockSubscribe, broadcast: vi.fn(), presence: vi.fn() },
  };
});

vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminGitSection', () => ({ default: () => null }));
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminAuditSection', () => ({ default: () => null }));
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminServerSection', () => ({
  default: () => null,
}));

const DAY = 86_400_000;

let ledger: TokenRow[];
let connected: string[];
let directory: DirectoryUser[];
/** Channels the stand-in server refuses, for a case that needs one. */
let refusals: Set<string>;

function standingLedger(): TokenRow[] {
  const now = Date.now();
  return [
    makeTokenRow({
      id: 'tok-laptop',
      label: "Jane's MacBook",
      userId: 'u-jane',
      createdAt: now - 9 * DAY,
      lastUsedAt: now - 60_000,
      client: {
        kind: 'desktop',
        version: '2026.11.3',
        platform: 'macos',
        deviceName: 'Janes-MacBook-Pro.local',
        saidAt: now,
      },
    }),
    makeTokenRow({ id: 'tok-plain', createdAt: now - 8 * DAY }),
    makeTokenRow({
      id: 'tok-nm',
      label: 'NM: Chrome · ab12',
      kind: 'nmSession',
      createdAt: now - 7 * DAY,
      lastUsedAt: now - 2 * DAY,
      client: { kind: 'extension', browser: 'chrome', platform: 'macos', saidAt: now },
    }),
    makeTokenRow({
      id: 'tok-old',
      label: 'Old laptop',
      userId: 'u-richard',
      createdAt: now - 30 * DAY,
      lastUsedAt: now - 20 * DAY,
      revokedAt: now - 10 * DAY,
    }),
    makeTokenRow({
      id: 'ses-jane',
      label: 'password:jane.doe@openheaders.io',
      userId: 'u-jane',
      kind: 'session',
      createdAt: now - 2 * DAY,
      expiresAt: now + 28 * DAY,
      lastUsedAt: now - 5_000,
      client: { kind: 'web', version: '2026.11.3', browser: 'firefox', platform: 'windows', saidAt: now },
    }),
    makeTokenRow({
      id: 'ses-richard',
      label: 'password:richard.roe@openheaders.io',
      userId: 'u-richard',
      kind: 'session',
      createdAt: now - 40 * DAY,
      expiresAt: now - DAY,
      lastUsedAt: now - 3 * DAY,
    }),
  ];
}

function standingDirectory(): DirectoryUser[] {
  return [
    makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe', email: 'jane.doe@openheaders.io' }),
    makeDirectoryUser({ userId: 'u-richard', displayName: 'Richard Roe', email: 'richard.roe@openheaders.io' }),
    makeDirectoryUser({
      userId: 'u-gone',
      displayName: 'Mary Major',
      email: 'mary.major@openheaders.io',
      deactivatedAt: 900,
    }),
  ];
}

function calls(channel: string): unknown[] {
  return mockCall.mock.calls.filter(([called]) => called === channel).map(([, message]) => message);
}

/** The page in front's lines, in order. */
function rowIds(): Array<string | null> {
  return screen.queryAllByTestId(/^server-admin-device-row-/).map((row) => row.getAttribute('data-testid'));
}

function row(id: string): ReturnType<typeof within> {
  return within(screen.getByTestId(`server-admin-device-row-${id}`));
}

function stateOf(id: string): string | null {
  return screen.getByTestId(`server-admin-device-state-${id}`).getAttribute('data-state');
}

/** Whether a line's open part shows: the table draws the open one alone. */
function isOpen(id: string): boolean {
  return screen.queryByTestId(`server-admin-device-open-${id}`) !== null;
}

function fact(id: string, of: string): string | null {
  return screen.getByTestId(`server-admin-device-fact-${of}-${id}`).textContent;
}

/** A hex colour as the page's style reads it back. */
function rgbOf(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r},${g},${b})`;
}

/** How many the page's head says its list holds. */
function total(): string | null {
  return screen.getByTestId('administration-page-count').textContent;
}

/** The funnels that narrow the list in front, by their columns. */
function narrowedBy(): string[] {
  return ['entry', 'user', 'state', 'lastUsed'].filter(
    (column) => funnel(column).getAttribute('aria-pressed') === 'true',
  );
}

const pageOf = (list: PairedDevicesSection): React.ReactElement => (
  // A write's toast rides antd's App context, which the tab expects its shell to provide.
  <AntApp>
    <ServerAdminTab section={list} />
  </AntApp>
);

/** Moves the one tab to another of the three pages. */
let show: (list: PairedDevicesSection) => void;

function renderPage(list: PairedDevicesSection = 'devices'): void {
  const { rerender } = render(pageOf(list));
  show = (next) => rerender(pageOf(next));
}

/** The page once its list is drawn. */
async function drawnPage(list: PairedDevicesSection = 'devices'): Promise<void> {
  renderPage(list);
  await screen.findByTestId(`server-admin-devices-list-${list}`);
}

/** The confirm a press opened, found by its question. */
async function confirmBox(question: string): Promise<HTMLElement> {
  const asked = await screen.findByText(question);
  const box = asked.closest('.ant-popconfirm');
  if (!(box instanceof HTMLElement)) throw new Error(`no confirm asks "${question}"`);
  return box;
}

beforeEach(() => {
  __resetServerAdminStatusForTests();
  registerCapability('serverAdmin', () => true);
  ledger = standingLedger();
  connected = ['tok-laptop', 'ses-jane'];
  directory = standingDirectory();
  refusals = new Set();
  let minted = 0;
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
  mockCall.mockReset();
  mockCall.mockImplementation((channel: string, message: { label?: string; userId?: string; tokenId?: string }) => {
    if (refusals.has(channel)) return Promise.resolve({ ok: false, error: 'refused by the server' });
    switch (channel) {
      case 'oh.daemon.admin.status':
        return Promise.resolve({ admin: true, user: { displayName: 'John Doe', email: 'john.doe@openheaders.io' } });
      case 'oh.daemon.users.list':
        return Promise.resolve({ users: directory });
      case 'oh.daemon.workspaces.list':
        return Promise.resolve({ workspaces: [] });
      case 'oh.daemon.auth.meta':
        return Promise.resolve({ passwordLogin: true, ssoProvider: null });
      case 'oh.daemon.tokens.list':
        return Promise.resolve({ tokens: ledger });
      case 'oh.daemon.tokens.connected':
        return Promise.resolve({ tokenIds: connected });
      case 'oh.daemon.tokens.mint': {
        const tokenId = `tok-new-${++minted}`;
        ledger = [
          ...ledger,
          makeTokenRow({ id: tokenId, label: message.label, userId: message.userId, createdAt: Date.now() }),
        ];
        return Promise.resolve({ ok: true, tokenId, secret: `oh_secret_${minted}` });
      }
      case 'oh.daemon.pairing.start':
        return Promise.resolve({
          ok: true,
          code: '123456',
          expiresAt: Date.now() + 300_000,
          port: 8137,
          pairingUrls: [{ host: '127.0.0.1', url: 'http://127.0.0.1:8137/pair/123456' }],
        });
      case 'oh.daemon.pairing.list':
        return Promise.resolve({
          pairs: [{ code: '123456', createdAt: 1, expiresAt: Date.now() + 300_000, status: 'pending' }],
        });
      case 'oh.daemon.tokens.revoke':
        ledger = ledger.map((held) => (held.id === message.tokenId ? { ...held, revokedAt: Date.now() } : held));
        return Promise.resolve({ ok: true });
      default:
        return Promise.resolve({ ok: true });
    }
  });
});

afterEach(() => {
  unregisterCapability('serverAdmin');
  cleanup();
  vi.restoreAllMocks();
});

describe('the Paired devices page — what it lists', () => {
  it('is one list a page: its name, how many lines it holds and one sentence of it, the newest first', async () => {
    await drawnPage();
    const said = (): Array<string | null> => {
      const head = screen.getByRole('heading', { level: 2 }).closest('header');
      return [head?.firstElementChild?.textContent ?? null, head?.querySelector('h2')?.textContent ?? null, total()];
    };
    expect(said()).toEqual(['Organization › Paired devices › Devices', 'Devices', '3']);
    expect(screen.getByText('Each connects with an access token of its own.')).toBeTruthy();
    expect(rowIds()).toEqual([
      'server-admin-device-row-tok-nm',
      'server-admin-device-row-tok-plain',
      'server-admin-device-row-tok-laptop',
    ]);

    show('sessions');
    expect(said()).toEqual(['Organization › Paired devices › Sign-in sessions', 'Sign-in sessions', '1']);
    expect(screen.getByText('A sign-in starts one; it ends on its own, or when it is revoked.')).toBeTruthy();
    expect(rowIds()).toEqual(['server-admin-device-row-ses-jane']);

    show('ended');
    expect(said()).toEqual(['Organization › Paired devices › Revoked or expired', 'Revoked or expired', '2']);
    expect(screen.getByText('They can no longer connect; kept for the record.')).toBeTruthy();
    // The last to end first: the sign-in expired a day ago, the laptop was revoked ten days ago.
    expect(rowIds()).toEqual(['server-admin-device-row-ses-richard', 'server-admin-device-row-tok-old']);
  });

  it('adds a device from Devices alone, and a move between the pages reads the directory no second time', async () => {
    await drawnPage();
    expect(screen.getByTestId('server-admin-devices-generate')).toBeTruthy();
    expect(screen.getByTestId('server-admin-devices-pair')).toBeTruthy();
    const reads = calls('oh.daemon.users.list').length;
    for (const list of ['sessions', 'ended'] as const) {
      show(list);
      expect(screen.queryByTestId('server-admin-devices-generate')).toBeNull();
      expect(screen.queryByTestId('server-admin-devices-pair')).toBeNull();
    }
    expect(calls('oh.daemon.users.list')).toHaveLength(reads);
  });

  it('names a device by its label and a sign-in by what it signed in from, each one’s person under User', async () => {
    await drawnPage();
    const laptop = row('tok-laptop');
    expect(laptop.getByText("Jane's MacBook")).toBeTruthy();
    expect(laptop.getByText('Desktop app')).toBeTruthy();
    expect(laptop.getByText('Janes-MacBook-Pro.local')).toBeTruthy();
    // When it was added is the open line's to say.
    expect(laptop.queryByText(/added/i)).toBeNull();
    // The bound user stands in the User column.
    expect(laptop.getByText('Jane Doe')).toBeTruthy();
    expect(row('tok-plain').getByText('No label')).toBeTruthy();
    expect(row('tok-plain').getByText('No user')).toBeTruthy();
    expect(row('tok-plain').getByText('Never used')).toBeTruthy();

    show('sessions');
    const jane = row('ses-jane');
    expect(jane.getByText('Firefox on Windows')).toBeTruthy();
    expect(jane.getByText('Browser tab')).toBeTruthy();
    expect(jane.getByText('Jane Doe')).toBeTruthy();
    // A sign-in's label and its dates are the open line's, never the line's.
    expect(jane.queryByText(/signed in|expires/i)).toBeNull();
    expect(jane.queryByText('password:jane.doe@openheaders.io')).toBeNull();
  });

  it('heads every list with the same columns: Device, User, Status, Last used', async () => {
    await drawnPage();
    for (const list of ['devices', 'sessions', 'ended'] as const) {
      show(list);
      const heads = within(screen.getByTestId(`server-admin-devices-list-${list}`)).getAllByRole('columnheader');
      expect(heads.map((head) => head.textContent)).toEqual(['Device', 'User', 'Status', 'Last used', '']);
    }
  });

  it('draws each line’s person in their own colour, and fades them with a revoked line', async () => {
    await drawnPage();
    const line = (id: string): HTMLElement => screen.getByTestId(`server-admin-device-row-${id}`);
    const avatar = (id: string, initials: string): HTMLElement | null =>
      within(line(id)).getByText(initials).closest<HTMLElement>('.ant-avatar');
    expect((avatar('tok-laptop', 'JD')?.style.background ?? '').replace(/\s/g, '')).toBe(rgbOf(personFill('u-jane')));
    show('sessions');
    expect((avatar('ses-jane', 'JD')?.style.background ?? '').replace(/\s/g, '')).toBe(rgbOf(personFill('u-jane')));
    show('ended');
    const userCell = (id: string): HTMLElement | null => within(line(id)).getByText('Richard Roe').parentElement;
    expect(userCell('tok-old')?.style.opacity).toBe('0.55');
    // An expired line is not faded, as its other cells are not.
    expect(userCell('ses-richard')?.style.opacity).toBe('1');
  });

  it('marks a browser its own machine handed a token with a key at its corner, and no other line', async () => {
    await drawnPage();
    expect(screen.getByTestId('server-admin-device-key-tok-nm')).toBeTruthy();
    expect(screen.getAllByTestId(/^server-admin-device-key-/)).toHaveLength(1);
    for (const list of ['sessions', 'ended'] as const) {
      show(list);
      expect(screen.queryAllByTestId(/^server-admin-device-key-/)).toEqual([]);
    }
  });

  it('says each state in the Status column: connected, not connected, revoked, expired', async () => {
    await drawnPage();
    expect(stateOf('tok-laptop')).toBe('connected');
    expect(row('tok-laptop').getByText('Connected')).toBeTruthy();
    expect(stateOf('tok-plain')).toBe('idle');
    expect(row('tok-plain').getByText('Not connected')).toBeTruthy();
    show('ended');
    expect(stateOf('tok-old')).toBe('revoked');
    expect(row('tok-old').getByText('Revoked')).toBeTruthy();
    expect(stateOf('ses-richard')).toBe('expired');
    expect(row('ses-richard').getByText('Expired')).toBeTruthy();
  });

  it('offers Rotate on every device that is not revoked, a same-machine browser included, and on no sign-in', async () => {
    await drawnPage();
    expect(screen.getByTestId('server-admin-device-rotate-tok-nm')).toBeTruthy();
    expect(screen.getByTestId('server-admin-device-rotate-tok-plain')).toBeTruthy();
    show('sessions');
    expect(screen.queryByTestId('server-admin-device-rotate-ses-jane')).toBeNull();
    expect(screen.getByTestId('server-admin-device-revoke-ses-jane')).toBeTruthy();
    show('ended');
    expect(screen.queryByTestId('server-admin-device-rotate-tok-old')).toBeNull();
    expect(screen.queryByTestId('server-admin-device-revoke-tok-old')).toBeNull();
    expect(screen.getByTestId('server-admin-device-revoke-ses-richard')).toBeTruthy();
  });

  it('draws no list and says nothing of the ledger until it has answered', async () => {
    const answer = mockCall.getMockImplementation();
    mockCall.mockImplementation((channel: string, message: unknown) =>
      channel === 'oh.daemon.tokens.list' ? new Promise(() => {}) : answer?.(channel, message),
    );
    renderPage();
    const page = await screen.findByTestId('server-admin-devices');
    await waitFor(() => expect(calls('oh.daemon.users.list').length).toBeGreaterThan(0));
    expect(page.querySelector('.ant-spin')).not.toBeNull();
    expect(screen.queryByTestId(/^server-admin-devices-list-/)).toBeNull();
    expect(screen.queryByTestId('server-admin-empty-list')).toBeNull();
    expect(screen.queryByTestId('administration-page-count')).toBeNull();
  });

  it('keeps the box of a list that holds no line and says so inside it, each in its own words, under heads that are their names alone', async () => {
    ledger = [];
    await drawnPage();
    /** What a list says inside its box, under the same heads as a list with lines. */
    const says = (list: PairedDevicesSection): string | null => {
      const box = within(screen.getByTestId(`server-admin-devices-list-${list}`));
      expect(box.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
        'Device',
        'User',
        'Status',
        'Last used',
        '',
      ]);
      expect(screen.queryAllByTestId(/^server-admin-filter-/)).toEqual([]);
      expect(total()).toBe('0');
      return box.getByTestId('server-admin-empty-list').textContent;
    };
    expect(says('devices')).toBe(
      'No devices yetGenerate a token and paste it into a device, or pair a device and have it enter the code.',
    );
    // The ways to a first device stay where they stand on a list with lines.
    expect(screen.getByTestId('server-admin-devices-generate')).toBeTruthy();
    expect(screen.getByTestId('server-admin-devices-pair')).toBeTruthy();
    show('sessions');
    expect(says('sessions')).toBe('No sign-in session is open');
    show('ended');
    expect(says('ended')).toBe('Nothing has been revoked or has expired');
  });
});

describe('the Paired devices page — an open line', () => {
  it('opens one line at a time under its row, by a press or the keyboard, and closes on a second', async () => {
    await drawnPage();
    const laptop = screen.getByTestId('server-admin-device-row-tok-laptop');
    expect(laptop.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(laptop);
    expect(await screen.findByTestId('server-admin-device-open-tok-laptop')).toBeTruthy();
    expect(laptop.getAttribute('aria-expanded')).toBe('true');

    fireEvent.keyDown(screen.getByTestId('server-admin-device-row-tok-nm'), { key: 'Enter' });
    expect(await screen.findByTestId('server-admin-device-open-tok-nm')).toBeTruthy();
    expect(isOpen('tok-nm')).toBe(true);
    expect(isOpen('tok-laptop')).toBe(false);
    expect(laptop.getAttribute('aria-expanded')).toBe('false');

    fireEvent.keyDown(screen.getByTestId('server-admin-device-row-tok-nm'), { key: ' ' });
    expect(isOpen('tok-nm')).toBe(false);
  });

  it("lists what a device's client said and what the ledger keeps: its label, when it was added, its whole ID", async () => {
    await drawnPage();
    expect(screen.queryByText('tok-laptop')).toBeNull();
    fireEvent.click(screen.getByTestId('server-admin-device-row-tok-laptop'));
    const open = within(await screen.findByTestId('server-admin-device-open-tok-laptop'));
    expect(open.getByText('Client')).toBeTruthy();
    expect(open.getByText('Token')).toBeTruthy();
    expect(fact('tok-laptop', 'kind')).toBe('Desktop app');
    expect(fact('tok-laptop', 'version')).toBe('2026.11.3');
    expect(fact('tok-laptop', 'system')).toBe('macOS');
    expect(fact('tok-laptop', 'machine')).toBe('Janes-MacBook-Pro.local');
    expect(fact('tok-laptop', 'label')).toBe("Jane's MacBook");
    expect(fact('tok-laptop', 'id')).toBe('tok-laptop');
    expect(open.getByText('Added')).toBeTruthy();
    expect(open.queryByText('Expires')).toBeNull();
  });

  it("lists a sign-in's label and when it was made and ends, and says so of a client that said nothing", async () => {
    await drawnPage('sessions');
    fireEvent.click(screen.getByTestId('server-admin-device-row-ses-jane'));
    const jane = within(await screen.findByTestId('server-admin-device-open-ses-jane'));
    expect(jane.getByText('Session')).toBeTruthy();
    expect(fact('ses-jane', 'label')).toBe('password:jane.doe@openheaders.io');
    expect(fact('ses-jane', 'browser')).toBe('Firefox');
    expect(jane.getByText('Signed in')).toBeTruthy();
    expect(jane.getByText('Expires')).toBeTruthy();

    show('devices');
    fireEvent.click(screen.getByTestId('server-admin-device-row-tok-plain'));
    const plain = within(await screen.findByTestId('server-admin-device-open-tok-plain'));
    expect(plain.getByText('Its client has not said what it is.')).toBeTruthy();
    expect(screen.queryByTestId('server-admin-device-fact-label-tok-plain')).toBeNull();
  });

  it('takes a press on Rotate or Revoke as theirs, not the row’s, and holds them shown while a confirm asks', async () => {
    await drawnPage();
    const revoke = screen.getByTestId('server-admin-device-revoke-tok-plain');
    const actions = revoke.closest('.oh-device-row-actions');
    expect(actions?.getAttribute('data-held')).toBe('false');
    expect(screen.getByTestId('server-admin-device-row-tok-plain').className).toContain('oh-device-row');
    expect(screen.getByTestId('server-admin-device-row-tok-plain').className).toContain('oh-admin-row');

    fireEvent.click(revoke);
    const box = await confirmBox('Revoke this token?');
    expect(actions?.getAttribute('data-held')).toBe('true');
    expect(screen.getByTestId('server-admin-device-row-tok-plain').getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(within(box).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(actions?.getAttribute('data-held')).toBe('false'));
    expect(screen.getByTestId('server-admin-device-row-tok-plain').getAttribute('aria-expanded')).toBe('false');
    expect(calls('oh.daemon.tokens.revoke')).toEqual([]);
  });

  it('leaves a row’s hover to the stylesheet: the pointer over a row marks no cell by script', async () => {
    await drawnPage();
    const laptop = screen.getByTestId('server-admin-device-row-tok-laptop');
    const before = laptop.getAttribute('style');
    const cells = within(laptop).getAllByRole('cell');
    fireEvent.mouseEnter(cells[0]);
    expect(laptop.getAttribute('style')).toBe(before);
    for (const cell of cells) expect(cell.style.background).toBe('');
  });
});

describe('the Paired devices page — what narrows it', () => {
  it('narrows by the search, and says so when nothing is left; the head says how many of the whole', async () => {
    await drawnPage();
    const search = screen.getByTestId('server-admin-devices-search');
    fireEvent.change(search, { target: { value: 'jane' } });
    expect(rowIds()).toEqual(['server-admin-device-row-tok-laptop']);
    expect(total()).toBe('1 of 3');
    fireEvent.change(search, { target: { value: 'nobody' } });
    expect(rowIds()).toEqual([]);
    expect(total()).toBe('0 of 3');
    expect(screen.getByText('No device or session matches.')).toBeTruthy();
  });

  it('filters by a column’s values, each said with how many lines it would list', async () => {
    await drawnPage();
    fireEvent.click(funnel('state'));
    expect(valuesOffered('state')).toEqual(['Connected 1', 'Not connected 2']);
    fireEvent.click(screen.getByTestId('server-admin-filter-state-value-connected'));
    expect(rowIds()).toEqual(['server-admin-device-row-tok-laptop']);
    expect(total()).toBe('1 of 3');
    expect(narrowedBy()).toEqual(['state']);
    fireEvent.click(funnel('state'));

    // Another column counts what is left beside it.
    fireEvent.click(funnel('entry'));
    expect(valuesOffered('entry')).toEqual(['Browser extension 0', 'Desktop app 1', 'Unknown 0']);
    fireEvent.click(screen.getByTestId('server-admin-filter-entry-value-extension'));
    expect(rowIds()).toEqual([]);
    expect(narrowedBy()).toEqual(['entry', 'state']);
    expect(screen.getByTestId('server-admin-devices-list-devices')).toBeTruthy();
  });

  it('lets one column go by its Clear, and everything by the press a list with no match offers', async () => {
    await drawnPage();
    fireEvent.click(funnel('user'));
    expect(valuesOffered('user')).toEqual(['Jane Doe 1', 'No user 2']);
    fireEvent.click(screen.getByTestId('server-admin-filter-user-value-u-jane'));
    expect(rowIds()).toHaveLength(1);
    fireEvent.click(screen.getByTestId('server-admin-filter-user-clear'));
    expect(rowIds()).toHaveLength(3);
    expect(total()).toBe('3');

    pickValues('lastUsed', 'never');
    expect(rowIds()).toEqual(['server-admin-device-row-tok-plain']);
    fireEvent.change(screen.getByTestId('server-admin-devices-search'), { target: { value: 'jane' } });
    expect(rowIds()).toEqual([]);
    fireEvent.click(screen.getByTestId('server-admin-clear-filters'));
    expect(rowIds()).toHaveLength(3);
    expect(fieldAt('server-admin-devices-search').value).toBe('');
    expect(narrowedBy()).toEqual([]);
  });

  it('offers on the ended their own two states, and sorts by every column', async () => {
    await drawnPage('ended');
    fireEvent.click(funnel('state'));
    expect(valuesOffered('state')).toEqual(['Expired 1', 'Revoked 1']);
    fireEvent.click(funnel('state'));
    show('devices');
    const heads = screen.getAllByRole('columnheader');
    const firstBy = (column: number): string | null => {
      fireEvent.click(heads[column]);
      return rowIds()[0];
    };
    expect(firstBy(0)).toBe('server-admin-device-row-tok-laptop');
    expect(firstBy(1)).toBe('server-admin-device-row-tok-laptop');
    expect(firstBy(2)).toBe('server-admin-device-row-tok-laptop');
    expect(firstBy(3)).toBe('server-admin-device-row-tok-plain');
    expect(heads.map((head) => head.getAttribute('aria-sort'))).toEqual([null, null, null, 'ascending', null]);
  });

  it('opens each page as it is: what narrowed the last one, and the line open on it, stay behind', async () => {
    await drawnPage('sessions');
    pickValues('state', 'connected');
    fireEvent.change(screen.getByTestId('server-admin-devices-search'), { target: { value: 'jane' } });
    fireEvent.click(screen.getByTestId('server-admin-device-row-ses-jane'));
    show('devices');
    expect(rowIds()).toHaveLength(3);
    expect(narrowedBy()).toEqual([]);
    expect(fieldAt('server-admin-devices-search').value).toBe('');
    show('sessions');
    expect(isOpen('ses-jane')).toBe(false);
  });
});

describe('the Paired devices page — its writes', () => {
  it('generates a token from a dialog for the user picked, under the name typed, and lists it under that user', async () => {
    await drawnPage();
    expect(screen.queryByTestId('server-admin-generate-name')).toBeNull();
    fireEvent.click(screen.getByTestId('server-admin-devices-generate'));
    pickKind('server-admin-generate', 'desktop');
    pickOwner('server-admin-generate', 'u-richard');
    fireEvent.change(fieldAt('server-admin-generate-name'), { target: { value: '  build box  ' } });
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));

    expect((await screen.findByTestId('server-admin-made-secret')).textContent).toBe('oh_secret_1');
    expect(calls('oh.daemon.tokens.mint')).toEqual([{ label: 'build box', userId: 'u-richard' }]);
    // The dialog shows its own token: the dialog of a rotated one stays shut.
    expect(screen.queryByTestId('backend-tokens-secret')).toBeNull();
    expect(await screen.findByTestId('server-admin-device-row-tok-new-1')).toBeTruthy();
    expect(row('tok-new-1').getByText('build box')).toBeTruthy();
    expect(row('tok-new-1').getByText('Richard Roe')).toBeTruthy();
    await waitFor(() => expect(total()).toBe('4'));
  });

  it('offers the directory’s users who are still active for a new token, and nobody', async () => {
    await drawnPage();
    fireEvent.click(screen.getByTestId('server-admin-devices-generate'));
    await screen.findByTestId('server-admin-generate-owner');
    expect(ownersOffered('server-admin-generate')).toEqual(['u-jane', 'u-richard', 'oh:nobody']);
  });

  it('keeps the dialog on a refused generate, says why, and shows no token', async () => {
    refusals.add('oh.daemon.tokens.mint');
    await drawnPage();
    fireEvent.click(screen.getByTestId('server-admin-devices-generate'));
    pickKind('server-admin-generate', 'desktop');
    pickOwner('server-admin-generate', 'u-jane');
    fireEvent.change(fieldAt('server-admin-generate-name'), { target: { value: 'build box' } });
    fireEvent.click(screen.getByTestId('server-admin-generate-submit'));

    expect(await screen.findByText('Failed to mint token: refused by the server')).toBeTruthy();
    expect(screen.queryByTestId('server-admin-made-secret')).toBeNull();
    expect(fieldAt('server-admin-generate-name').value).toBe('build box');
  });

  it('rotates by making the new token with the same label and user, then revoking the old one', async () => {
    await drawnPage();
    fireEvent.click(screen.getByTestId('server-admin-device-rotate-tok-laptop'));
    fireEvent.click(within(await confirmBox('Rotate this token?')).getByRole('button', { name: 'Rotate' }));

    expect(((await screen.findByTestId('backend-tokens-secret')) as HTMLTextAreaElement).value).toBe('oh_secret_1');
    expect(screen.getByText('Copy the rotated token now')).toBeTruthy();
    expect(calls('oh.daemon.tokens.mint')).toEqual([{ label: "Jane's MacBook", userId: 'u-jane' }]);
    expect(calls('oh.daemon.tokens.revoke')).toEqual([{ tokenId: 'tok-laptop' }]);
    const order = mockCall.mock.calls.map(([channel]) => channel).filter((channel) => /mint|revoke/.test(channel));
    expect(order).toEqual(['oh.daemon.tokens.mint', 'oh.daemon.tokens.revoke']);
    // The old line leaves Devices for the list of what ended.
    await waitFor(() => expect(screen.queryByTestId('server-admin-device-row-tok-laptop')).toBeNull());
    show('ended');
    expect(stateOf('tok-laptop')).toBe('revoked');
  });

  it('revokes a device only after its confirm, and the line leaves for the ended, at their head', async () => {
    await drawnPage();
    fireEvent.click(screen.getByTestId('server-admin-device-revoke-tok-plain'));
    expect(calls('oh.daemon.tokens.revoke')).toEqual([]);
    fireEvent.click(within(await confirmBox('Revoke this token?')).getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(calls('oh.daemon.tokens.revoke')).toEqual([{ tokenId: 'tok-plain' }]));
    expect(await screen.findByText('Token revoked. Any device using it was disconnected.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('server-admin-device-row-tok-plain')).toBeNull());
    show('ended');
    expect(stateOf('tok-plain')).toBe('revoked');
    expect(rowIds()[0]).toBe('server-admin-device-row-tok-plain');
    expect(screen.queryByTestId('server-admin-device-revoke-tok-plain')).toBeNull();
  });

  it('revokes a sign-in by its own confirm and its own words, true of any way of signing in', async () => {
    await drawnPage('sessions');
    fireEvent.click(screen.getByTestId('server-admin-device-revoke-ses-jane'));
    const box = within(await confirmBox('Revoke this session?'));
    expect(
      box.getByText('The user is signed out and disconnected at once. They sign in again to come back.'),
    ).toBeTruthy();
    fireEvent.click(box.getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(calls('oh.daemon.tokens.revoke')).toEqual([{ tokenId: 'ses-jane' }]));
    expect(await screen.findByText('Session revoked. The user was signed out.')).toBeTruthy();
  });

  it('says why a refused revoke failed and leaves the line as it was', async () => {
    refusals.add('oh.daemon.tokens.revoke');
    await drawnPage();
    fireEvent.click(screen.getByTestId('server-admin-device-revoke-tok-plain'));
    fireEvent.click(within(await confirmBox('Revoke this token?')).getByRole('button', { name: 'Revoke' }));

    expect(await screen.findByText('Failed to revoke: refused by the server')).toBeTruthy();
    expect(stateOf('tok-plain')).toBe('idle');
  });

  it('pairs a device from the header row for the user picked, and reads the ledger again when its dialog closes', async () => {
    await drawnPage();
    expect(screen.queryByTestId('server-admin-pair-name')).toBeNull();
    fireEvent.click(screen.getByTestId('server-admin-devices-pair'));
    pickKind('server-admin-pair', 'extension');
    pickOwner('server-admin-pair', 'u-jane');
    fireEvent.change(fieldAt('server-admin-pair-name'), { target: { value: 'Front desk' } });
    fireEvent.click(screen.getByTestId('server-admin-pair-start'));

    expect((await screen.findByTestId('server-admin-pair-code')).textContent).toBe('123 456');
    expect(calls('oh.daemon.pairing.start')).toEqual([{ deviceLabel: 'Front desk', userId: 'u-jane' }]);
    const reads = calls('oh.daemon.tokens.list').length;
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(calls('oh.daemon.tokens.list').length).toBeGreaterThan(reads));
    expect(calls('oh.daemon.pairing.cancel')).toEqual([{ code: '123456' }]);
  });
});
