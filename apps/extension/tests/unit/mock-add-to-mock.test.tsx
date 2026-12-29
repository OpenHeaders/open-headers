// @vitest-environment jsdom
/**
 * "Add to Mock": the button on a surface that holds one call and its
 * answer. A press opens a pick — the workspace's mocks, a new one last —
 * with the route's line; Add hands the exchange to the one write and the
 * message says what it made, where the answer stands, what was left
 * out, and leads to the mock at the route. An exchange that makes no
 * route is not offered a press and says why. The button is drawn for
 * whoever may make a mock, asked of the workspace the surface shows.
 */

import type { ExchangeRouteWrite, MockExchange } from '@openheaders/core/mock';
import type { Mock } from '@openheaders/core/types';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import AddToMockButton from '@openheaders/ui/workbench/components/mock/AddToMockButton';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../helpers/held-acts';
import '../helpers/resize-observer';

function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/orders-mock0001',
    name: 'Orders',
    key: 'orders',
    port: 8141,
    allowedOrigins: [],
    routes: [],
    ...overrides,
  };
}

let mocksState: Mock[] = [];

vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({
  useMocks: () => mocksState,
}));

// Mutable so a case seats who looks at the surface, and reads which workspace was asked about.
let lookingAs: HeldActs = A_PERSON_WHO_HOLDS_EVERYTHING;
const askedAbout = vi.fn<(workspaceId: string | null) => void>();

vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => {
    askedAbout(workspaceId);
    return lookingAs;
  },
}));

const { addExchange } = vi.hoisted(() => ({ addExchange: vi.fn() }));

vi.mock('@openheaders/ui/shared/sync/mock-write-client', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/shared/sync/mock-write-client')>()),
  applyMockAddExchange: addExchange,
}));

const EXCHANGE: MockExchange = {
  name: '404 — not found',
  method: 'GET',
  address: '{{baseUrl}}/orders/:id',
  status: 404,
  headers: [{ key: 'Content-Type', value: 'application/json' }],
  body: '{"error":"No such order"}',
};

function written(overrides: Partial<ExchangeRouteWrite> = {}): ExchangeRouteWrite {
  return {
    route: { uid: 'route009', kind: 'answers', method: 'GET', path: '/orders/:id', answers: [] },
    kind: 'new-route',
    answerUid: 'answer09',
    headersLeftOut: 0,
    behindList: false,
    ...overrides,
  };
}

const onOpenMock = vi.fn();

function draw(props: Partial<React.ComponentProps<typeof AddToMockButton>> = {}): void {
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AddToMockButton
          workspaceId="ws-1"
          exchange={EXCHANGE}
          newMockName="Get order"
          title="Adds this example's response to a mock, as a route's answer"
          onOpenMock={onOpenMock}
          {...props}
        />
      </App>
    </ConfigProvider>,
  );
}

async function openPick(): Promise<void> {
  fireEvent.click(screen.getByTestId('add-to-mock'));
  await screen.findByTestId('add-to-mock-card');
}

beforeEach(() => {
  mocksState = [makeMock(), makeMock({ uid: 'mock0002', name: 'Billing', key: 'billing', port: 8142 })];
  lookingAs = A_PERSON_WHO_HOLDS_EVERYTHING;
  askedAbout.mockClear();
  addExchange.mockReset();
  onOpenMock.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('the pick', () => {
  it('shows the route’s line and stands on the workspace’s first mock', async () => {
    draw();
    await openPick();
    expect(screen.getByTestId('add-to-mock-route').textContent).toBe('GET /orders/:id → 404');
    expect(screen.getByTestId('add-to-mock-card').textContent).toContain('Orders');
    expect(screen.queryByTestId('add-to-mock-name')).toBeNull();
  });

  it('adds to the mock it stands on, and the message leads to the mock at the route', async () => {
    addExchange.mockResolvedValue({ ok: true, mock: { uid: 'mock0001', name: 'Orders' }, write: written() });
    draw();
    await openPick();
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    await waitFor(() => expect(addExchange).toHaveBeenCalledTimes(1));
    expect(addExchange).toHaveBeenCalledWith({ mockUid: 'mock0001' }, EXCHANGE, {
      workspaceId: 'ws-1',
      surfaceId: 'workbench',
    });
    const said = await screen.findByTestId('add-to-mock-said');
    expect(said.textContent).toContain('GET /orders/:id added to Orders.');
    fireEvent.click(screen.getByTestId('add-to-mock-open'));
    expect(onOpenMock).toHaveBeenCalledWith('mock0001', 'Orders', false, 'route009');
  });

  it('offers a new mock alone where the workspace holds none, under the name it was handed', async () => {
    mocksState = [];
    addExchange.mockResolvedValue({ ok: true, mock: { uid: 'mock0009', name: 'Get order' }, write: written() });
    draw();
    await openPick();
    const name = screen.getByTestId<HTMLInputElement>('add-to-mock-name');
    expect(name.value).toBe('Get order');
    fireEvent.change(name, { target: { value: '  Orders API ' } });
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    await waitFor(() => expect(addExchange).toHaveBeenCalledTimes(1));
    expect(addExchange.mock.calls[0][0]).toEqual({ newMockName: 'Orders API' });
  });

  it('takes no press for a new mock with no name', async () => {
    mocksState = [];
    draw();
    await openPick();
    fireEvent.change(screen.getByTestId('add-to-mock-name'), { target: { value: '   ' } });
    expect(screen.getByTestId<HTMLButtonElement>('add-to-mock-confirm').disabled).toBe(true);
  });
});

describe('what the message says', () => {
  it('says an answer was placed first on a route the mock held, the headers left out and the surface’s own notes', async () => {
    addExchange.mockResolvedValue({
      ok: true,
      mock: { uid: 'mock0001', name: 'Orders' },
      write: written({ kind: 'new-answer', headersLeftOut: 3 }),
    });
    draw({ notes: ['The body is not text and was left out.'] });
    await openPick();
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    const said = await screen.findByTestId('add-to-mock-said');
    expect(said.dataset.kind).toBe('new-answer');
    expect(said.textContent).toContain('Answer added to GET /orders/:id in Orders, placed first.');
    expect(said.textContent).toContain('Headers left out: 3.');
    expect(said.textContent).toContain('The body is not text and was left out.');
  });

  it('says a list of the mock answers the route first', async () => {
    addExchange.mockResolvedValue({
      ok: true,
      mock: { uid: 'mock0001', name: 'Orders' },
      write: written({ behindList: true }),
    });
    draw();
    await openPick();
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    const said = await screen.findByTestId('add-to-mock-said');
    expect(said.textContent).toContain('A list in Orders answers GET /orders/:id first.');
  });

  it('says the route could not be added, and keeps the pick open', async () => {
    addExchange.mockResolvedValue({ ok: false, reason: 'other' });
    draw();
    await openPick();
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    expect(await screen.findByText('The route could not be added.')).toBeTruthy();
    expect(screen.getByTestId('add-to-mock-card')).toBeTruthy();
  });
});

describe('who is offered the button', () => {
  it('asks what the person holds in the workspace the surface shows', () => {
    draw({ workspaceId: 'ws-team' });
    expect(screen.getByTestId('add-to-mock')).toBeTruthy();
    expect(askedAbout).toHaveBeenCalledWith('ws-team');
  });

  it('draws nothing for a person who only reads, whatever the exchange', () => {
    lookingAs = A_PERSON_WHO_ONLY_READS;
    draw();
    expect(screen.queryByTestId('add-to-mock')).toBeNull();
    cleanup();
    draw({ exchange: { ...EXCHANGE, status: 0 } });
    expect(screen.queryByTestId('add-to-mock')).toBeNull();
  });
});

describe('an exchange that makes no route', () => {
  it('takes no press for a status no answer holds', () => {
    draw({ exchange: { ...EXCHANGE, status: 0 } });
    const button = screen.getByTestId<HTMLButtonElement>('add-to-mock');
    expect([button.disabled, button.dataset.refused]).toEqual([true, 'status']);
  });

  it('takes no press for an address with no path a route takes', () => {
    draw({ exchange: { ...EXCHANGE, address: '{{baseUrl}}/{{path}}' } });
    const button = screen.getByTestId<HTMLButtonElement>('add-to-mock');
    expect([button.disabled, button.dataset.refused]).toEqual([true, 'path']);
  });
});
