// @vitest-environment jsdom
/**
 * "Add to Mock" on a spec's tab: a button of its own, and the window a
 * press opens — a mock of the workspace or a new one, and every
 * operation of the saved spec as the route it makes, a tick a route. A
 * row names each answer of its route and which body was made from a
 * schema; a route the mock holds and an operation that makes none stay
 * on their rows with the reason and take no tick. One Add hands the
 * ticked routes to the one write and the message says what it made and
 * leads to the mock. The button is drawn for whoever may make a mock,
 * asked of the workspace the tab shows; where the header has no room for
 * it beside the spec's name it is not drawn, and its press is handed to
 * the tab.
 */

import type { AnswersMockRoute, Mock } from '@openheaders/core/types';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import AddSpecToMockButton from '@openheaders/ui/workbench/components/mock/AddSpecToMockButton';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../helpers/held-acts';
import '../helpers/resize-observer';

const ORDERS_API = `openapi: 3.1.0
info:
  title: Orders API
  version: 1.0.0
paths:
  /orders:
    get:
      responses:
        '200':
          description: OK
          content:
            application/json:
              example:
                - id: 42
  /orders/{id}:
    get:
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                type: object
                properties:
                  id:
                    type: integer
        '404':
          description: Not found
    delete:
      responses:
        '204':
          description: Deleted
  /health:
    get:
      responses:
        default:
          description: Any answer
`;

function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/orders-mock0001',
    name: 'Orders',
    key: 'orders',
    port: 8141,
    allowedOrigins: [],
    routes: [
      {
        uid: 'route001',
        kind: 'answers',
        method: 'GET',
        path: '/orders/:orderId',
        answers: [{ uid: 'answer01', name: 'Edited by hand', when: [], status: 200, headers: [], body: '{}' }],
      },
    ],
    ...overrides,
  };
}

let mocksState: Mock[] = [];

vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({
  useMocks: () => mocksState,
}));

// Mutable so a case seats who looks at the tab, and reads which workspace was asked about.
let lookingAs: HeldActs = A_PERSON_WHO_HOLDS_EVERYTHING;
const askedAbout = vi.fn<(workspaceId: string | null) => void>();

vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => {
    askedAbout(workspaceId);
    return lookingAs;
  },
}));

// Mutable so a case says whether the header has room for the button beside the spec's name.
let nameKeepsRoom = true;

vi.mock('@openheaders/ui/workbench/components/shell/use-name-keeps-room', () => ({
  useNameKeepsRoom: () => nameKeepsRoom,
}));

const { addRoutes } = vi.hoisted(() => ({ addRoutes: vi.fn() }));

vi.mock('@openheaders/ui/shared/sync/mock-write-client', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/shared/sync/mock-write-client')>()),
  applyMockAddRoutes: addRoutes,
}));

const onOpenMock = vi.fn();
const onFolded = vi.fn<(press: (() => void) | null) => void>();

function draw(props: Partial<React.ComponentProps<typeof AddSpecToMockButton>> = {}): void {
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AddSpecToMockButton
          workspaceId="ws-1"
          specName="Orders API"
          content={ORDERS_API}
          editorDirty={false}
          nameRef={{ current: null }}
          onFolded={onFolded}
          onOpenMock={onOpenMock}
          {...props}
        />
      </App>
    </ConfigProvider>,
  );
}

async function openWindow(): Promise<void> {
  fireEvent.click(screen.getByTestId('spec-add-to-mock'));
  await screen.findByTestId('add-spec-to-mock');
}

/** Each row as it reads: its standing, and its text with the tick's own box left out. */
function rows(): Array<[string | undefined, string]> {
  return screen
    .getAllByTestId('add-spec-to-mock-row')
    .map((row) => [row.dataset.standing, (row.textContent ?? '').replace(/\s+/g, ' ').trim()]);
}

function tickOf(at: number): HTMLInputElement {
  const box = screen
    .getAllByTestId('add-spec-to-mock-row')
    [at].querySelector<HTMLInputElement>('input[type="checkbox"]');
  if (!box) throw new Error(`row ${at} has no tick`);
  return box;
}

const confirm = () => screen.getByTestId<HTMLButtonElement>('add-spec-to-mock-confirm');

/** The routes the one write was handed, as a method and a path each. */
function handedRoutes(): string[] {
  return (addRoutes.mock.calls[0][1] as AnswersMockRoute[]).map((route) => `${route.method} ${route.path}`);
}

beforeEach(() => {
  mocksState = [makeMock(), makeMock({ uid: 'mock0002', name: 'Billing', key: 'billing', port: 8142, routes: [] })];
  lookingAs = A_PERSON_WHO_HOLDS_EVERYTHING;
  nameKeepsRoom = true;
  askedAbout.mockClear();
  addRoutes.mockReset();
  onOpenMock.mockReset();
  onFolded.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('who is offered the button', () => {
  it('asks what the person holds in the workspace the tab shows', () => {
    draw({ workspaceId: 'ws-team' });
    expect(screen.getByTestId('spec-add-to-mock').textContent).toBe('Add to Mock');
    expect(askedAbout).toHaveBeenCalledWith('ws-team');
  });

  it('draws nothing for a person who only reads', () => {
    lookingAs = A_PERSON_WHO_ONLY_READS;
    draw();
    expect(screen.queryByTestId('spec-add-to-mock')).toBeNull();
  });
});

describe('a header with no room for the button beside the spec’s name', () => {
  it('hands no press to the tab while the button is drawn', () => {
    draw();
    expect(screen.getByTestId('spec-add-to-mock')).toBeTruthy();
    expect(onFolded).toHaveBeenLastCalledWith(null);
  });

  it('draws no button and hands the tab its press, which opens the window', async () => {
    nameKeepsRoom = false;
    draw();
    expect(screen.queryByTestId('spec-add-to-mock')).toBeNull();
    const press = onFolded.mock.lastCall?.[0];
    expect(press).toBeTypeOf('function');
    act(() => press?.());
    expect(await screen.findByTestId('add-spec-to-mock')).toBeTruthy();
  });

  it('hands no press for a person who only reads', () => {
    nameKeepsRoom = false;
    lookingAs = A_PERSON_WHO_ONLY_READS;
    draw();
    expect(onFolded).toHaveBeenLastCalledWith(null);
  });
});

describe('the window', () => {
  it('stands on the workspace’s first mock and lists every operation as its route, in the spec’s order', async () => {
    draw();
    await openWindow();
    expect(screen.getByTestId('add-spec-to-mock-pick').textContent).toContain('Orders');
    expect(screen.queryByTestId('add-spec-to-mock-name')).toBeNull();
    expect(rows()).toEqual([
      ['new', 'GET/orders200 OK'],
      ['held', 'GET/orders/:idalready in Orders'],
      ['new', 'DEL/orders/:id204 Deleted'],
      ['left-out', 'GET/healthleft out: no status number'],
    ]);
    expect(screen.getByTestId('add-spec-to-mock-counts').textContent).toBe('2 routes · 2 answers');
    expect(confirm().textContent).toBe('Add 2 routes');
  });

  it('ticks every route it adds, and gives no tick to a route the mock holds or an operation left out', async () => {
    draw();
    await openWindow();
    expect([0, 1, 2, 3].map((at) => [tickOf(at).checked, tickOf(at).disabled])).toEqual([
      [true, false],
      [false, true],
      [true, false],
      [false, true],
    ]);
    expect(tickOf(0).getAttribute('aria-label')).toBe('GET /orders');
  });

  it('names each answer on its route’s row, and which body was made from a schema', async () => {
    mocksState = [];
    draw();
    await openWindow();
    expect(rows()[1]).toEqual(['new', 'GET/orders/:id200 OK (from schema)·404 Not found']);
    expect(screen.getByTestId('add-spec-to-mock-counts').textContent).toBe('3 routes · 4 answers');
  });

  it('says it reads the saved text over unsaved edits, and only then', async () => {
    draw({ editorDirty: true });
    await openWindow();
    expect(
      screen.getByText('Unsaved editor changes are not included — the routes are read from the last saved document.'),
    ).toBeTruthy();
    cleanup();
    draw();
    await openWindow();
    expect(screen.queryByText(/Unsaved editor changes/)).toBeNull();
  });

  it('says a text that does not parse does not, and lists nothing', async () => {
    draw({ content: 'asyncapi: 3.0.0' });
    await openWindow();
    expect(screen.getByText("This specification doesn't parse")).toBeTruthy();
    expect(screen.queryByTestId('add-spec-to-mock-row')).toBeNull();
    expect(confirm().disabled).toBe(true);
  });

  it('says a spec with no operation has none', async () => {
    draw({ content: 'openapi: 3.1.0\ninfo:\n  title: Empty\n  version: 1.0.0\npaths: {}\n' });
    await openWindow();
    expect(screen.getByText('This specification has no operation.')).toBeTruthy();
    expect(confirm().disabled).toBe(true);
  });
});

describe('Add', () => {
  it('hands the ticked routes to the one write, into the mock the chooser stands on', async () => {
    addRoutes.mockResolvedValue({ ok: true, mock: { uid: 'mock0001', name: 'Orders' } });
    draw();
    await openWindow();
    fireEvent.click(confirm());
    await waitFor(() => expect(addRoutes).toHaveBeenCalledTimes(1));
    expect(addRoutes.mock.calls[0][0]).toEqual({ mockUid: 'mock0001' });
    expect(handedRoutes()).toEqual(['GET /orders', 'DELETE /orders/:id']);
    expect(addRoutes.mock.calls[0][2]).toEqual({ workspaceId: 'ws-1', surfaceId: 'workbench' });
  });

  it('says what it made, closes the window, and leads to the mock at the first route', async () => {
    addRoutes.mockResolvedValue({ ok: true, mock: { uid: 'mock0001', name: 'Orders' } });
    draw();
    await openWindow();
    fireEvent.click(confirm());
    const said = await screen.findByTestId('add-spec-to-mock-said');
    expect(said.textContent).toContain('Added to Orders: 2 routes.');
    expect(said.textContent).not.toContain('Bodies made from a schema');
    await waitFor(() => expect(screen.queryByTestId('add-spec-to-mock')).toBeNull());
    fireEvent.click(screen.getByTestId('add-spec-to-mock-open'));
    const [first] = addRoutes.mock.calls[0][1] as AnswersMockRoute[];
    expect(onOpenMock).toHaveBeenCalledWith('mock0001', 'Orders', false, first.uid);
  });

  it('leaves out a route that was unticked, and counts what is left', async () => {
    addRoutes.mockResolvedValue({ ok: true, mock: { uid: 'mock0001', name: 'Orders' } });
    draw();
    await openWindow();
    fireEvent.click(tickOf(0));
    expect(confirm().textContent).toBe('Add 1 route');
    expect(screen.getByTestId('add-spec-to-mock-counts').textContent).toBe('1 route · 1 answer');
    fireEvent.click(confirm());
    await waitFor(() => expect(addRoutes).toHaveBeenCalledTimes(1));
    expect(handedRoutes()).toEqual(['DELETE /orders/:id']);
  });

  it('takes no press with no route ticked', async () => {
    draw();
    await openWindow();
    fireEvent.click(tickOf(0));
    fireEvent.click(tickOf(2));
    expect(confirm().disabled).toBe(true);
    fireEvent.click(confirm());
    expect(addRoutes).not.toHaveBeenCalled();
  });

  it('makes a new mock where the workspace holds none, under the spec’s name until another is written', async () => {
    mocksState = [];
    addRoutes.mockResolvedValue({ ok: true, mock: { uid: 'mock0009', name: 'Orders v2' } });
    draw();
    await openWindow();
    const name = screen.getByTestId<HTMLInputElement>('add-spec-to-mock-name');
    expect(name.value).toBe('Orders API');
    fireEvent.change(name, { target: { value: '  Orders v2 ' } });
    fireEvent.click(confirm());
    await waitFor(() => expect(addRoutes).toHaveBeenCalledTimes(1));
    expect(addRoutes.mock.calls[0][0]).toEqual({ newMockName: 'Orders v2' });
    expect(handedRoutes()).toEqual(['GET /orders', 'GET /orders/:id', 'DELETE /orders/:id']);
    const said = await screen.findByTestId('add-spec-to-mock-said');
    expect(said.textContent).toContain('Added to Orders v2: 3 routes.');
    expect(said.textContent).toContain('Bodies made from a schema: 1.');
  });

  it('takes no press for a new mock with no name', async () => {
    mocksState = [];
    draw();
    await openWindow();
    fireEvent.change(screen.getByTestId('add-spec-to-mock-name'), { target: { value: '   ' } });
    expect(confirm().disabled).toBe(true);
  });

  it('says the routes could not be added, and keeps the window open', async () => {
    addRoutes.mockResolvedValue({ ok: false, reason: 'other' });
    draw();
    await openWindow();
    fireEvent.click(confirm());
    expect(await screen.findByText('The routes could not be added.')).toBeTruthy();
    expect(screen.getByTestId('add-spec-to-mock')).toBeTruthy();
  });
});
