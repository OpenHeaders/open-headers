// @vitest-environment jsdom
/**
 * Administration › Mocks as the list of every mock that runs on the
 * server: one line a mock and every fact a column — the mock, its
 * workspace, its address or who it is shown to, whose values it answers
 * with, when it started and the calls it took; no line opens. Stop
 * stands at a line's end behind a confirm and is the server's own verb.
 * The list is read again whenever the server says what runs changed. A
 * server on which no mock runs keeps the box and says so inside it, and
 * one with no address for mocks says that instead.
 */

import type { ServerMocksWire, ServerRunningMockWire } from '@openheaders/core/bridge';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickValues, valuesOffered } from '../helpers/column-filter';
import { makeDirectoryUser } from '../helpers/directory-user';
import '../helpers/resize-observer';
// The header row names the save shortcut, read from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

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

const { mockCall, mockSubscribe } = vi.hoisted(() => ({ mockCall: vi.fn(), mockSubscribe: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: mockSubscribe, broadcast: vi.fn(), presence: vi.fn() },
  };
});

import ServerAdminMocksSection from '@openheaders/ui/workbench/components/server-admin/ServerAdminMocksSection';

const ADDRESS = 'https://mocks.openheaders.io';
const HOUR = 3_600_000;

function running(overrides: Partial<ServerRunningMockWire>): ServerRunningMockWire {
  return {
    workspaceId: 'ws-platform',
    mockUid: 'mock-notes',
    name: 'Notes API',
    startedAt: Date.now() - 2 * HOUR,
    calls: 0,
    ...overrides,
  };
}

/** Four mocks: two the reader may read the workspace of, two in a workspace they are no member of. */
function standing(): ServerRunningMockWire[] {
  return [
    running({
      address: `${ADDRESS}/notes-7f3k9q2m`,
      valuesBy: { userId: 'u-jane', you: false },
      calls: 1204,
    }),
    running({
      workspaceId: 'ws-checkout',
      mockUid: 'mock-billing',
      name: 'Billing sandbox',
      valuesBy: { userId: 'u-john', you: false },
      startedAt: Date.now() - 72 * HOUR,
      calls: 58_211,
    }),
    running({
      workspaceId: 'ws-checkout',
      mockUid: 'mock-auth',
      name: 'Auth stub',
      valuesBy: { userId: 'u-gone', you: false },
      startedAt: Date.now() - 45 * 24 * HOUR,
    }),
    running({
      workspaceId: 'ws-mobile',
      mockUid: 'mock-search',
      name: 'Search v2',
      address: `${ADDRESS}/search-v2-b5n1c8zh`,
      valuesBy: { userId: 'u-me', you: true },
      startedAt: Date.now() - 12 * 60_000,
      calls: 37,
    }),
  ];
}

/** What the server says of its mocks in a case. */
let said: ServerMocksWire;
/** What a Stop answers. */
let stopAnswer: { ok: true; stopped: boolean } | { ok: false; error: string };

const calls = (channel: string): unknown[] =>
  mockCall.mock.calls.filter(([asked]) => asked === channel).map(([, payload]) => payload);

/** Tell the page that what runs on the server changed. */
function tellChanged(): void {
  for (const [event, handler] of mockSubscribe.mock.calls) if (event === 'runningMocksChanged') handler({});
}

beforeEach(() => {
  said = { address: ADDRESS, stated: true, mocks: standing() };
  stopAnswer = { ok: true, stopped: true };
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => undefined);
  mockCall.mockReset();
  mockCall.mockImplementation(async (channel: string, payload?: { workspaceId?: string; mockUid?: string }) => {
    switch (channel) {
      case 'oh.daemon.users.list':
        return {
          users: [
            makeDirectoryUser({ userId: 'u-me', displayName: 'Mary Major' }),
            makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe' }),
            makeDirectoryUser({ userId: 'u-john', displayName: 'John Doe' }),
            makeDirectoryUser({ userId: 'u-gone', displayName: 'Richard Roe', deactivatedAt: 900 }),
          ],
        };
      case 'oh.daemon.workspaces.list':
        return {
          workspaces: [
            { id: 'ws-platform', name: 'Platform' },
            { id: 'ws-checkout', name: 'Checkout' },
            { id: 'ws-mobile', name: 'Mobile' },
          ],
        };
      case 'oh.daemon.auth.meta':
        return { passwordLogin: true, ssoProvider: null };
      case 'oh.daemon.mocks.list':
        return said;
      case 'oh.daemon.mocks.stop':
        if (stopAnswer.ok) {
          said = {
            ...said,
            mocks: said.mocks.filter(
              (mock) => mock.workspaceId !== payload?.workspaceId || mock.mockUid !== payload?.mockUid,
            ),
          };
        }
        return stopAnswer;
      default:
        throw new Error(`no answer for ${channel}`);
    }
  });
});

afterEach(cleanup);

async function mount(): Promise<void> {
  render(
    <AntApp>
      <ServerAdminMocksSection />
    </AntApp>,
  );
  await screen.findByTestId('server-admin-mocks-list');
}

const line = (id: string): HTMLElement => screen.getByTestId(`server-admin-mock-row-${id}`);
const cellsOf = (id: string): string[] =>
  within(line(id))
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
const listed = (): string[] =>
  screen
    .queryAllByTestId(/^server-admin-mock-row-/)
    .map((row) => (row.getAttribute('data-testid') ?? '').replace('server-admin-mock-row-', ''));

/** The confirm a press opened, found by its question. */
async function confirmBox(question: string): Promise<HTMLElement> {
  const asked = await screen.findByText(question);
  const box = asked.closest('.ant-popconfirm');
  if (!(box instanceof HTMLElement)) throw new Error(`no confirm asks "${question}"`);
  return box;
}

describe('Administration › Mocks — the list', () => {
  it('stands under the family’s head and lists every running mock, whichever workspace it belongs to', async () => {
    await mount();
    const page = screen.getByTestId('server-admin-mocks');
    expect(within(page).getByText('Organization › Mocks')).toBeTruthy();
    expect(within(page).getByRole('heading', { level: 2 }).textContent).toBe('Mocks');
    expect(
      within(page).getByText('The mocks that run on this server, whichever workspace they belong to.'),
    ).toBeTruthy();
    expect(screen.getByTestId('administration-page-count').textContent).toBe('4');
    expect(listed()).toEqual([
      'ws-platform mock-notes',
      'ws-checkout mock-billing',
      'ws-checkout mock-auth',
      'ws-mobile mock-search',
    ]);
    expect(screen.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
      'Mock',
      'Workspace',
      'Address',
      'Answers with',
      'Started',
      'Calls',
      '',
    ]);
  });

  it('says every fact of a mock on its one line: the mock, its workspace, its address, whose values, since when, its calls', async () => {
    await mount();
    expect(cellsOf('ws-platform mock-notes').slice(0, 6)).toEqual([
      'Notes API',
      'Platform',
      `${ADDRESS}/notes-7f3k9q2m`,
      'JDJane Doe',
      '2h ago',
      '1,204',
    ]);
  });

  it('says a mock’s address only where the server said it: one of a workspace the reader is no member of reads who it is shown to', async () => {
    await mount();
    expect(screen.getByTestId('server-admin-mock-address-ws-platform mock-notes').textContent).toBe(
      `${ADDRESS}/notes-7f3k9q2m`,
    );
    expect(screen.getByTestId('server-admin-mock-address-withheld-ws-checkout mock-billing').textContent).toBe(
      'Shown to members of Checkout',
    );
    expect(screen.queryByTestId('server-admin-mock-address-ws-checkout mock-billing')).toBeNull();
    expect(within(line('ws-checkout mock-billing')).queryByRole('button', { name: 'Copy' })).toBeNull();
    expect(within(line('ws-platform mock-notes')).getByRole('button', { name: 'Copy' })).toBeTruthy();
  });

  it('names whose values a mock answers with: the reader as You, anyone else by name, a deactivated user still named', async () => {
    await mount();
    expect(cellsOf('ws-mobile mock-search')[3]).toBe('MMYou');
    expect(cellsOf('ws-checkout mock-billing')[3]).toBe('JDJohn Doe');
    expect(cellsOf('ws-checkout mock-auth')[3]).toBe('RRRichard Roe');
  });

  it('shows a dash for a mock that names no person, and the ID of one the directory holds no record of', async () => {
    said = {
      ...said,
      mocks: [
        running({ mockUid: 'mock-none' }),
        running({ mockUid: 'mock-unknown', valuesBy: { userId: 'u-unknown', you: false } }),
      ],
    };
    await mount();
    expect(cellsOf('ws-platform mock-none')[3]).toBe('—');
    expect(cellsOf('ws-platform mock-unknown')[3]).toBe('u-unknown');
  });

  it('opens no line: a press on a row changes nothing, and a row says nothing of being open', async () => {
    await mount();
    const row = line('ws-platform mock-notes');
    expect(row.hasAttribute('aria-expanded')).toBe(false);
    fireEvent.click(row);
    expect(listed()).toHaveLength(4);
    expect(row.hasAttribute('aria-expanded')).toBe(false);
  });

  it('reads the list again when the server says that what runs changed', async () => {
    await mount();
    expect(calls('oh.daemon.mocks.list')).toHaveLength(1);
    said = { ...said, mocks: said.mocks.slice(0, 1) };
    await act(async () => {
      tellChanged();
    });
    await waitFor(() => expect(listed()).toEqual(['ws-platform mock-notes']));
    expect(calls('oh.daemon.mocks.list')).toHaveLength(2);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('1');
  });
});

describe('Administration › Mocks — a server on which none runs', () => {
  it('keeps the box and says inside it that no mock is running, under heads that are their names alone', async () => {
    said = { address: ADDRESS, stated: true, mocks: [] };
    await mount();
    const box = within(screen.getByTestId('server-admin-mocks-list'));
    expect(box.getByTestId('server-admin-empty-list').textContent).toBe(
      'No mock is runningA mock a member starts on this server is listed here.',
    );
    expect(box.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
      'Mock',
      'Workspace',
      'Address',
      'Answers with',
      'Started',
      'Calls',
      '',
    ]);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('0');
    expect(screen.queryByTestId('server-admin-filter-workspace')).toBeNull();
  });

  it('says a server with no address for mocks takes none, and where that is told', async () => {
    said = { address: null, stated: false, mocks: [] };
    await mount();
    expect(screen.getByTestId('server-admin-empty-list').textContent).toBe(
      'This server has no address for mocksIt takes no mock until one is stated in its config. Administration › Server says how.',
    );
  });
});

describe('Administration › Mocks — Stop', () => {
  it('asks first, in a confirm of its own that names who can start the mock again, and stops nothing on Cancel', async () => {
    await mount();
    const stop = screen.getByTestId('server-admin-mock-stop-ws-checkout mock-billing');
    const actions = stop.closest('.oh-admin-row-actions');
    expect(actions?.getAttribute('data-held')).toBe('false');
    fireEvent.click(stop);
    const box = await confirmBox('Stop this mock?');
    expect(
      within(box).getByText('Its address stops answering until a member of Checkout starts it again.'),
    ).toBeTruthy();
    expect(actions?.getAttribute('data-held')).toBe('true');
    fireEvent.click(within(box).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(actions?.getAttribute('data-held')).toBe('false'));
    expect(calls('oh.daemon.mocks.stop')).toEqual([]);
    expect(listed()).toHaveLength(4);
  });

  it('stops a mock of a workspace the reader is no member of, says so, and reads the list again', async () => {
    await mount();
    fireEvent.click(screen.getByTestId('server-admin-mock-stop-ws-checkout mock-billing'));
    const box = await confirmBox('Stop this mock?');
    fireEvent.click(within(box).getByRole('button', { name: 'Stop' }));
    await waitFor(() =>
      expect(calls('oh.daemon.mocks.stop')).toEqual([{ workspaceId: 'ws-checkout', mockUid: 'mock-billing' }]),
    );
    expect(await screen.findByText('Billing sandbox stopped.')).toBeTruthy();
    await waitFor(() =>
      expect(listed()).toEqual(['ws-platform mock-notes', 'ws-checkout mock-auth', 'ws-mobile mock-search']),
    );
    expect(calls('oh.daemon.mocks.list')).toHaveLength(2);
  });

  it('says why a stop the server refused was not made, and keeps the line', async () => {
    stopAnswer = { ok: false, error: 'daemon-admin: permission denied' };
    await mount();
    fireEvent.click(screen.getByTestId('server-admin-mock-stop-ws-platform mock-notes'));
    const box = await confirmBox('Stop this mock?');
    fireEvent.click(within(box).getByRole('button', { name: 'Stop' }));
    expect(await screen.findByText('The mock could not be stopped: daemon-admin: permission denied')).toBeTruthy();
    expect(listed()).toHaveLength(4);
  });
});

describe('Administration › Mocks — what narrows it', () => {
  it('narrows by the search — a mock’s name, its workspace, its address — and the head says how many of the whole', async () => {
    await mount();
    const search = screen.getByTestId('server-admin-mocks-search');
    fireEvent.change(search, { target: { value: 'checkout' } });
    expect(listed()).toEqual(['ws-checkout mock-billing', 'ws-checkout mock-auth']);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('2 of 4');
    fireEvent.change(search, { target: { value: 'search-v2-b5n1' } });
    expect(listed()).toEqual(['ws-mobile mock-search']);
    fireEvent.change(search, { target: { value: 'nothing such' } });
    expect(listed()).toEqual([]);
    expect(screen.getByText('No mock matches.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('server-admin-clear-filters'));
    expect(listed()).toHaveLength(4);
  });

  it('filters by workspace, by whose values and by when a mock started', async () => {
    await mount();
    fireEvent.click(screen.getByTestId('server-admin-filter-workspace'));
    expect(valuesOffered('workspace')).toEqual(['Checkout 2', 'Mobile 1', 'Platform 1']);
    fireEvent.click(screen.getByTestId('server-admin-filter-workspace'));
    pickValues('workspace', 'ws-checkout');
    expect(listed()).toEqual(['ws-checkout mock-billing', 'ws-checkout mock-auth']);
    pickValues('valuesBy', 'u-john');
    expect(listed()).toEqual(['ws-checkout mock-billing']);
    pickValues('valuesBy', 'u-john');
    pickValues('started', 'stale');
    expect(listed()).toEqual(['ws-checkout mock-auth']);
  });
});
