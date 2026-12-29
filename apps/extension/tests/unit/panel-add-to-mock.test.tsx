// @vitest-environment jsdom
/**
 * "Add to Mock" on a response observed in the panel: what a row hands a
 * mock, and the button that hands it.
 *
 * A row hands the call's method, its path as observed and the answer
 * the SERVER gave: where a response rule changed what the page received,
 * the server's side of the rule's capture, and nothing where the rule
 * made the answer up. A header named as a secret is left out and
 * counted; the body goes where it is text. A row that is no call and its
 * answer hands nothing and says why.
 *
 * The button wears the "api" mark beside "Override Response", opens the
 * workbench's own pick, writes as the panel, and its message leads to
 * the mock's tab in the workbench. It is drawn for whoever may make a
 * mock.
 */

import type { ExchangeRouteWrite } from '@openheaders/core/mock';
import type { RequestLifecycle, ResponseOverride } from '@openheaders/core/request-lifecycle';
import type { InspectorHarBody, Mock } from '@openheaders/core/types';
import AddToMockAction from '@openheaders/ui/panel/components/detail/AddToMockAction';
import { observedExchange } from '@openheaders/ui/panel/data/mock-exchange';
import { PanelOffersProvider } from '@openheaders/ui/panel/offers/PanelOffersContext';
import { EVERY_PANEL_OFFER } from '@openheaders/ui/panel/offers/panel-offers';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type LifecycleOverrides, makeLifecycle } from '../__factories__/lifecycle';
import '../helpers/resize-observer';

const ORDER_URL = 'https://api.openheaders.io/orders/42?expand=items';
const NOT_FOUND = '{"error":"not_found","message":"No order has the id 42."}';

const SERVER_HEADERS = [
  { name: 'Content-Type', value: 'application/json; charset=utf-8' },
  { name: 'X-Request-Id', value: 'req_8f2c1d' },
  { name: 'X-CSRF-Token', value: 'q1w2e3r4t5y6' },
  { name: 'Set-Cookie', value: 'session=abc123; Path=/; HttpOnly' },
  { name: 'Access-Control-Allow-Origin', value: 'https://shop.openheaders.io' },
];

/** A finished call to the order's address, answered 404 with a JSON body the panel kept. */
function makeOrderCall(over: LifecycleOverrides = {}): RequestLifecycle {
  return makeLifecycle({
    url: ORDER_URL,
    resourceType: 'fetch',
    completedAtMs: 1200,
    statusCode: 404,
    statusText: 'Not Found',
    harOverrides: {
      status: 404,
      statusText: 'Not Found',
      mimeType: 'application/json',
      responseHeaders: SERVER_HEADERS,
    },
    harBodyByHop: [keptBody(NOT_FOUND)],
    ...over,
  });
}

/** A response body as the panel keeps it for the order's call. */
function keptBody(content: string, over: Partial<InspectorHarBody> = {}): InspectorHarBody {
  return {
    method: 'GET',
    url: ORDER_URL,
    startedDateTime: new Date(1000).toISOString(),
    content,
    encoding: '',
    ...over,
  };
}

function withRule(lc: RequestLifecycle, override: ResponseOverride): RequestLifecycle {
  return { ...lc, responseOverride: override };
}

describe('what an observed call hands a mock', () => {
  it('hands the method, the path as observed, the status and the body, named by the status', () => {
    const result = observedExchange(makeOrderCall(), true);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { exchange, newMockName, body } = result.observed;
    expect(exchange.name).toBe('404 Not Found');
    expect(exchange.method).toBe('GET');
    expect(exchange.address).toBe('/orders/42');
    expect(exchange.status).toBe(404);
    expect(exchange.body).toBe(NOT_FOUND);
    expect(newMockName).toBe('api.openheaders.io');
    expect(body).toBe('carried');
  });

  it('leaves out the headers named as secrets and counts them, and hands the rest as they came', () => {
    const result = observedExchange(makeOrderCall(), true);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.observed.exchange.headers).toEqual([
      { key: 'Content-Type', value: 'application/json; charset=utf-8' },
      { key: 'X-Request-Id', value: 'req_8f2c1d' },
      { key: 'Access-Control-Allow-Origin', value: 'https://shop.openheaders.io' },
    ]);
    expect(result.observed.secretHeadersLeftOut).toBe(2);
  });

  it('names an answer with no status text by its status alone', () => {
    const result = observedExchange(makeOrderCall({ statusText: '' }), true);
    expect(result.ok && result.observed.exchange.name).toBe('404');
  });

  it('writes the path decoded, and hands nothing for a path no route takes again', () => {
    const decoded = observedExchange(makeOrderCall({ url: 'https://api.openheaders.io/caf%C3%A9/42' }), true);
    expect(decoded.ok && decoded.observed.exchange.address).toBe('/café/42');
    expect(observedExchange(makeOrderCall({ url: 'https://api.openheaders.io/my%20file' }), true)).toEqual({
      ok: false,
      reason: 'path',
    });
  });
});

describe('the body', () => {
  it('leaves out a body that is not text', () => {
    const image = makeOrderCall({
      statusCode: 200,
      harOverrides: { mimeType: 'image/png', responseHeaders: [{ name: 'Content-Type', value: 'image/png' }] },
      harBodyByHop: [keptBody('iVBORw0KGgo=', { encoding: 'base64' })],
    });
    const result = observedExchange(image, true);
    expect(result.ok && [result.observed.body, result.observed.exchange.body]).toEqual(['not-text', '']);
  });

  it('reads bytes as text where the answer says they are text', () => {
    const bytes = makeOrderCall({
      harBodyByHop: [keptBody(Buffer.from(NOT_FOUND).toString('base64'), { encoding: 'base64' })],
    });
    const result = observedExchange(bytes, true);
    expect(result.ok && [result.observed.body, result.observed.exchange.body]).toEqual(['carried', NOT_FOUND]);
  });

  it('leaves out a body nothing kept, and one that is not here yet', () => {
    const notHere = observedExchange(makeOrderCall({ harBodyByHop: [] }), true);
    expect(notHere.ok && [notHere.observed.body, notHere.observed.exchange.body]).toEqual(['not-kept', '']);
  });

  it('says a body still arriving is not whole', () => {
    const arriving = makeOrderCall({
      completedAtMs: undefined,
      harBodyByHop: [keptBody('{"error":', { soFar: true })],
    });
    const result = observedExchange(arriving, true);
    expect(result.ok && [result.observed.body, result.observed.exchange.body]).toEqual(['so-far', '{"error":']);
  });

  it('carries no body for an answer that has none', () => {
    const noContent = observedExchange(
      makeOrderCall({ statusCode: 204, statusText: 'No Content', harBodyByHop: [] }),
      true,
    );
    expect(noContent.ok && [noContent.observed.body, noContent.observed.exchange.body]).toEqual(['carried', '']);
  });
});

describe('a call a response rule answered', () => {
  const served = {
    statusCode: 200,
    headers: [{ name: 'Content-Type', value: 'application/json' }],
    body: { content: '{"id":42,"made":"by a rule"}', encoding: '' as const },
  };

  it('hands what the server sent, not what the rule gave the page', () => {
    const changed = withRule(makeOrderCall({ statusCode: 200, statusText: 'OK' }), {
      ruleUid: 'rule0001',
      served,
      original: {
        statusCode: 404,
        statusText: 'Not Found',
        headers: SERVER_HEADERS,
        body: { content: NOT_FOUND, encoding: '' },
      },
    });
    const result = observedExchange(changed, true);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.observed.exchange.status).toBe(404);
    expect(result.observed.exchange.name).toBe('404 Not Found');
    expect(result.observed.exchange.body).toBe(NOT_FOUND);
    expect(result.observed.exchange.headers.map((header) => header.key)).toEqual([
      'Content-Type',
      'X-Request-Id',
      'Access-Control-Allow-Origin',
    ]);
  });

  it('hands nothing where the rule made the answer up and no server was reached', () => {
    const madeUp = withRule(makeOrderCall({ statusCode: 200, statusText: 'OK' }), { ruleUid: 'rule0001', served });
    expect(observedExchange(madeUp, true)).toEqual({ ok: false, reason: 'rule-answered' });
  });
});

describe('a row that is no call and its answer', () => {
  it.each<[string, LifecycleOverrides, string]>([
    ['a preflight', { resourceType: 'preflight', method: 'OPTIONS', statusCode: 204 }, 'preflight'],
    ['a WebSocket', { resourceType: 'websocket', statusCode: 101 }, 'websocket'],
    [
      'an event stream',
      { statusCode: 200, harOverrides: { mimeType: 'text/event-stream', responseHeaders: [] } },
      'event-stream',
    ],
    ['a 304', { statusCode: 304, statusText: 'Not Modified', harBodyByHop: [] }, 'not-modified'],
    ['a call with no answer yet', { statusCode: undefined, completedAtMs: undefined }, 'no-answer'],
    [
      'a call that failed',
      { statusCode: undefined, phase: 'failed', error: { code: 'net::ERR_FAILED', reason: 'failed' } },
      'no-answer',
    ],
    ['a status no answer holds', { statusCode: 103, statusText: 'Early Hints' }, 'status'],
  ])('hands nothing for %s', (_label, over, reason) => {
    expect(observedExchange(makeOrderCall(over), true)).toEqual({ ok: false, reason });
  });
});

// ── The button ──────────────────────────────────────────────────────

let mocksState: Mock[] = [];

vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({
  useMocks: () => mocksState,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => 'ws-shop',
}));

const { addExchange, openWorkspace } = vi.hoisted(() => ({ addExchange: vi.fn(), openWorkspace: vi.fn() }));

vi.mock('@openheaders/ui/shared/sync/mock-write-client', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/shared/sync/mock-write-client')>()),
  applyMockAddExchange: addExchange,
}));

vi.mock('@openheaders/ui/shared/workspace-intent', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/shared/workspace-intent')>()),
  openWorkspace,
}));

function written(overrides: Partial<ExchangeRouteWrite> = {}): ExchangeRouteWrite {
  return {
    route: { uid: 'route009', kind: 'answers', method: 'GET', path: '/orders/42', answers: [] },
    kind: 'new-route',
    answerUid: 'answer09',
    headersLeftOut: 1,
    behindList: false,
    ...overrides,
  };
}

function draw(lifecycle: RequestLifecycle, offered = true): void {
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <PanelOffersProvider offers={{ ...EVERY_PANEL_OFFER, addToMock: offered }}>
          <AddToMockAction lifecycle={lifecycle} bodyOnDemand />
        </PanelOffersProvider>
      </App>
    </ConfigProvider>,
  );
}

describe('the button in the bar under the body', () => {
  beforeEach(() => {
    mocksState = [
      {
        schemaVersion: 5,
        uid: 'mock0001',
        path: 'mocks/orders-mock0001',
        name: 'orders',
        key: 'orders',
        port: 8141,
        allowedOrigins: [],
        routes: [],
      },
    ];
    addExchange.mockReset();
    openWorkspace.mockReset();
    openWorkspace.mockResolvedValue({ ok: true, tabId: 7, path: 'warm' });
  });

  afterEach(() => {
    cleanup();
  });

  it('reads "Add to Mock", wears the "api" mark and says what it does on hover', () => {
    draw(makeOrderCall());
    const button = screen.getByTestId<HTMLButtonElement>('add-to-mock');
    expect(button.textContent).toBe('Add to Mock');
    expect(button.className).toContain('dt-btn--api');
    expect(button.className).not.toContain('dt-btn--oh');
    expect(button.title).toBe("Add this call and the server's answer to a mock, as a route");
    expect(button.disabled).toBe(false);
  });

  it('opens the pick on the route as observed and writes as the panel, into the workspace the panel shows', async () => {
    addExchange.mockResolvedValue({ ok: true, mock: { uid: 'mock0001', name: 'orders' }, write: written() });
    draw(makeOrderCall());
    fireEvent.click(screen.getByTestId('add-to-mock'));
    await screen.findByTestId('add-to-mock-card');
    expect(screen.getByTestId('add-to-mock-route').textContent).toBe('GET /orders/42 → 404');
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    await waitFor(() => expect(addExchange).toHaveBeenCalledTimes(1));
    const [target, exchange, options] = addExchange.mock.calls[0];
    expect(target).toEqual({ mockUid: 'mock0001' });
    expect(exchange.address).toBe('/orders/42');
    expect(options).toEqual({ workspaceId: 'ws-shop', surfaceId: 'devpanel' });
  });

  it('counts the headers it left out with the ones an answer does not repeat', async () => {
    addExchange.mockResolvedValue({ ok: true, mock: { uid: 'mock0001', name: 'orders' }, write: written() });
    draw(makeOrderCall());
    fireEvent.click(screen.getByTestId('add-to-mock'));
    await screen.findByTestId('add-to-mock-card');
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    const said = await screen.findByTestId('add-to-mock-said');
    expect(said.textContent).toContain('GET /orders/42 added to orders.');
    expect(said.textContent).toContain('Headers left out: 3.');
  });

  it('says a body that was not kept was left out', async () => {
    addExchange.mockResolvedValue({
      ok: true,
      mock: { uid: 'mock0001', name: 'orders' },
      write: written({ headersLeftOut: 0 }),
    });
    draw(makeOrderCall({ harBodyByHop: [] }));
    fireEvent.click(screen.getByTestId('add-to-mock'));
    await screen.findByTestId('add-to-mock-card');
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    const said = await screen.findByTestId('add-to-mock-said');
    expect(said.textContent).toContain('The body was not kept and was left out.');
  });

  it('leads from the message to the mock’s tab in the workbench, at the route, in the mock’s workspace', async () => {
    addExchange.mockResolvedValue({ ok: true, mock: { uid: 'mock0001', name: 'orders' }, write: written() });
    draw(makeOrderCall());
    fireEvent.click(screen.getByTestId('add-to-mock'));
    await screen.findByTestId('add-to-mock-card');
    fireEvent.click(screen.getByTestId('add-to-mock-confirm'));
    fireEvent.click(await screen.findByTestId('add-to-mock-open'));
    expect(openWorkspace).toHaveBeenCalledWith(
      { kind: 'open-mock', uid: 'mock0001', routeUid: 'route009' },
      'devpanel',
      {
        workspaceId: 'ws-shop',
      },
    );
  });

  it('stays, drawn off, on a row that is no call and its answer, and says why', () => {
    draw(makeOrderCall({ resourceType: 'preflight', method: 'OPTIONS', statusCode: 204 }));
    const button = screen.getByTestId<HTMLButtonElement>('add-to-mock');
    expect([button.disabled, button.dataset.refused]).toEqual([true, 'preflight']);
    expect(button.title).toBe('A mock answers a preflight by itself.');
    fireEvent.click(button);
    expect(screen.queryByTestId('add-to-mock-card')).toBeNull();
  });

  it('is not drawn for who may not make a mock', () => {
    draw(makeOrderCall(), false);
    expect(screen.queryByTestId('add-to-mock')).toBeNull();
  });
});
