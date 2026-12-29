// @vitest-environment jsdom
/**
 * A mock's Log tab: a row a call, the newest first — when, the method,
 * the path, what answered and the status — with a call nothing of the
 * mock answered marked apart; the lines for a mock that never started,
 * one with no calls yet, one that stopped, and calls that could not be
 * read; the foot that says what a log keeps. The rows that are no call
 * — the mock started, was updated, stopped — sit among the calls, open
 * nothing, and say "stopped" in the line's place. A press opens the call raw
 * beside the list, by its number: its line with "Open the route", its
 * two halves — the query, the headers, the body — and what is said when
 * the log gave the call up, the place gave its bodies up, or the place
 * could not be asked. A call opened in another log is shut. Where the
 * tab is told to open a call masked it asks for that view, shows what
 * came, and says nothing of bodies that were never to come. Over the
 * calls a bar narrows them — a part of the path, the method, the
 * status, when — and says how many it leaves; the rows that are no call
 * wait while it does, a filter that leaves no call says so with the way
 * to let it go, and an opened call stays opened.
 */

import {
  getHostBridge,
  type HostBridge,
  type MockCallDetailWire,
  type MockCallRowWire,
  type MockCallViewWire,
  type MockLogEventWire,
  type MockReadRefusalWire,
  setHostBridge,
} from '@openheaders/core/bridge';
import type { Mock, MockRoute } from '@openheaders/core/types';
import { type MockLogFilter, NO_LOG_FILTER } from '@openheaders/ui/workbench/components/mock/mock-log-filter';
import type { MockCallToSend } from '@openheaders/ui/workbench/components/mock/route-request';
import type { OpenedMockCall } from '@openheaders/ui/workbench/components/mock/use-mock-calls';
import type { MockCallsReading } from '@openheaders/ui/workbench/data/mock-calls-store';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../helpers/resize-observer';

// The viewer mounts the code editor, which jsdom cannot host — the
// pane's own job here is which text each half hands it.
vi.mock('@openheaders/ui/workbench/components/shared/TimelineMessageViewer', () => ({
  default: ({ text, defaultFormat, testIdPrefix }: { text: string; defaultFormat: string; testIdPrefix: string }) => (
    <pre data-testid={`${testIdPrefix}-body`} data-format={defaultFormat}>
      {text}
    </pre>
  ),
  useTimelineViewerModes: () => ({
    modeOf: () => ({ format: null, view: 'pretty' }),
    setMode: () => undefined,
    actionsOf: () => ({ current: null }),
  }),
}));

const { default: MockLogTab } = await import('@openheaders/ui/workbench/components/mock/MockLogTab');

const STARTED = 1_700_000_000_000;

const LIST: MockRoute = { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' };
const READ: MockRoute = {
  uid: 'route001',
  kind: 'answers',
  method: 'GET',
  path: '/notes/:id',
  answers: [
    { uid: 'answer01', name: 'Found', when: [], status: 200, headers: [], body: '{}' },
    { uid: 'answer02', name: '', when: [], status: 404, headers: [], body: '{}' },
  ],
};

function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: [],
    routes: [LIST, READ],
    ...overrides,
  };
}

function makeRow(seq: number, overrides: Partial<MockCallRowWire> = {}): MockCallRowWire {
  return {
    seq,
    at: STARTED + seq * 1000,
    method: 'GET',
    path: '/notes/7',
    status: 200,
    routeUid: 'route001',
    answerUid: 'answer01',
    ...overrides,
  };
}

function makeReading(calls: MockCallRowWire[], overrides: Partial<MockCallsReading> = {}): MockCallsReading {
  return { startedAt: STARTED, calls, events: [], refused: null, ...overrides };
}

function makeDetail(row: MockCallRowWire, overrides: Partial<MockCallDetailWire> = {}): MockCallDetailWire {
  return {
    row,
    query: [{ key: 'page', value: '2' }],
    callHeaders: [
      { key: 'Host', value: '127.0.0.1:8141' },
      { key: 'Content-Type', value: 'application/json' },
    ],
    replyHeaders: [{ key: 'Content-Type', value: 'text/plain' }],
    bodies: { call: '{"title":"Buy milk"}', reply: 'saved' },
    ...overrides,
  };
}

let detailAnswer: { detail: MockCallDetailWire | null; refused?: MockReadRefusalWire } | Record<string, never> = {};
const call = vi.fn(
  async (type: string, _payload?: unknown): Promise<unknown> => (type === 'getMockCallDetail' ? detailAnswer : {}),
);
const onOpenRoute = vi.fn<(routeUid: string) => void>();
let bridgeBefore: HostBridge | null = null;

beforeEach(() => {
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
  if (bridgeBefore !== null) setHostBridge(bridgeBefore);
  detailAnswer = {};
  call.mockClear();
  onOpenRoute.mockClear();
});

interface HarnessProps {
  reading: MockCallsReading;
  running?: boolean;
  mock?: Mock;
  callView?: MockCallViewWire;
  atServer?: boolean;
  onOpenRequest?: () => void;
  onOpenCall?: (call: MockCallToSend) => void;
}

/** The tab with the opened call and the filter held as its editor holds them. */
function Harness({
  reading,
  running = true,
  mock = makeMock(),
  callView = 'raw',
  atServer = false,
  onOpenRequest,
  onOpenCall,
}: HarnessProps) {
  const [opened, setOpened] = useState<OpenedMockCall | null>(null);
  const [filter, setFilter] = useState<MockLogFilter>(NO_LOG_FILTER);
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <MockLogTab
          workspaceId="ws-1"
          mock={mock}
          backendId={null}
          atServer={atServer}
          callView={callView}
          running={running}
          reading={reading}
          opened={opened}
          onOpen={setOpened}
          filter={filter}
          onFilterChange={setFilter}
          onOpenRoute={onOpenRoute}
          onOpenRequest={onOpenRequest}
          onOpenCall={onOpenCall}
        />
      </App>
    </ConfigProvider>
  );
}

const rowIds = (): string[] =>
  [...screen.getByTestId('mock-log').querySelectorAll('[data-testid^="mock-log-row-"]')].map(
    (el) => el.getAttribute('data-testid') ?? '',
  );
const answerOf = (seq: number): string =>
  screen.getByTestId(`mock-log-row-${seq}`).querySelector('.oh-mock-log-answer')?.textContent ?? '';
const missed = (seq: number): boolean =>
  screen.getByTestId(`mock-log-row-${seq}`).getAttribute('data-missed') === 'true';

describe('the Log tab — the lines', () => {
  it('a mock that never started says to start it; a running one with no calls says so', () => {
    const view = render(<Harness reading={makeReading([], { startedAt: null })} running={false} />);
    expect(screen.getByTestId('mock-log-empty').textContent).toContain('Start the mock to see its calls here.');
    expect(screen.queryByTestId('mock-log')).toBeNull();

    view.rerender(<Harness reading={makeReading([])} />);
    expect(screen.getByTestId('mock-log-empty').textContent).toContain('No calls yet.');
  });

  it('stopped, the rows stay under a line that says so; the foot says what a log keeps', () => {
    const view = render(<Harness reading={makeReading([makeRow(1)])} />);
    expect(screen.queryByTestId('mock-log-stopped')).toBeNull();
    expect(screen.getByTestId('mock-log-foot').textContent).toBe(
      'The latest 500 calls, kept until the mock starts again.',
    );

    view.rerender(<Harness reading={makeReading([makeRow(1)])} running={false} />);
    expect(screen.getByTestId('mock-log-stopped').textContent).toBe(
      'The mock is stopped. These are the calls of its last run.',
    );
    expect(rowIds()).toEqual(['mock-log-row-1']);
  });

  it('says so when the calls could not be read, and keeps the rows it holds', () => {
    render(<Harness reading={makeReading([makeRow(1)], { refused: { reason: 'place-unreachable' } })} />);
    expect(screen.getByTestId('mock-log-refused').textContent).toBe(
      'The desktop app did not answer; a mock started there may still be running.',
    );
    expect(rowIds()).toEqual(['mock-log-row-1']);
  });
});

describe('the Log tab — the rows', () => {
  it('lists the calls newest first, each with its method, its path and its status', () => {
    render(
      <Harness reading={makeReading([makeRow(1), makeRow(2, { method: 'POST', path: '/notes', status: 201 })])} />,
    );
    expect(rowIds()).toEqual(['mock-log-row-2', 'mock-log-row-1']);
    const latest = screen.getByTestId('mock-log-row-2');
    expect(latest.textContent).toContain('POST');
    expect(latest.querySelector('.oh-mock-route-path')?.textContent).toBe('/notes');
    expect(latest.querySelector('.oh-mock-status')?.textContent).toBe('201');
  });

  it('names what answered: the answer, the list, the mock itself, or what left the mock since', () => {
    render(
      <Harness
        reading={makeReading([
          makeRow(1),
          makeRow(2, { answerUid: 'answer02', status: 404 }),
          makeRow(3, { routeUid: 'list0001', answerUid: null, path: '/notes' }),
          makeRow(4, { routeUid: null, answerUid: null, method: 'OPTIONS', status: 204 }),
          makeRow(5, { routeUid: 'route999' }),
          makeRow(6, { answerUid: 'answer99' }),
        ])}
      />,
    );
    expect(answerOf(1)).toBe('Found');
    expect(answerOf(2)).toBe('Unnamed');
    expect(answerOf(3)).toBe('The list');
    expect(answerOf(4)).toBe("The mock's own answer");
    expect(answerOf(5)).toBe('no longer in the mock');
    expect(answerOf(6)).toBe('no longer in the mock');
    expect([1, 2, 3, 4, 5, 6].some(missed)).toBe(false);
  });

  it('marks apart a call no route took, a refused call, and one no answer held for', () => {
    render(
      <Harness
        reading={makeReading([
          makeRow(1, { routeUid: null, answerUid: null, status: 404 }),
          makeRow(2, { routeUid: null, answerUid: null, status: 403 }),
          makeRow(3, { answerUid: null, status: 404 }),
        ])}
      />,
    );
    expect(answerOf(1)).toBe('No route matched');
    expect(answerOf(2)).toBe('Refused');
    expect(answerOf(3)).toBe('No answer matched');
    expect([1, 2, 3].every(missed)).toBe(true);
  });

  it('reads a call that came without the key the mock asks as refused too', () => {
    render(<Harness reading={makeReading([makeRow(1, { routeUid: null, answerUid: null, status: 401 })])} />);
    expect(answerOf(1)).toBe('Refused');
    expect(missed(1)).toBe(true);
  });
});

describe('the Log tab — the rows that are no call', () => {
  const STARTED_ROW: MockLogEventWire = { kind: 'started', at: STARTED, afterSeq: 0, port: 8141 };
  const UPDATED_ROW: MockLogEventWire = { kind: 'updated', at: STARTED + 2500, afterSeq: 2 };
  const STOPPED_ROW: MockLogEventWire = { kind: 'stopped', at: STARTED + 9000, afterSeq: 3 };
  const everyRowId = (): string[] =>
    [...screen.getByTestId('mock-log').querySelectorAll('.oh-mock-log-row')].map(
      (el) => el.getAttribute('data-testid') ?? '',
    );
  const wordsOf = (kind: MockLogEventWire['kind']): string =>
    screen.getAllByTestId(`mock-log-event-${kind}`)[0].querySelector('.oh-mock-log-event-words')?.textContent ?? '';

  it('a mock that just started shows its "Started" row with the port, in place of "No calls yet."', () => {
    render(<Harness reading={makeReading([], { events: [STARTED_ROW] })} />);
    expect(screen.queryByTestId('mock-log-empty')).toBeNull();
    expect(wordsOf('started')).toBe('Started on :8141');
    expect(rowIds()).toEqual([]);
  });

  it('the "Started" row carries "Send Request" where the tab can open a request, and no other row does', () => {
    const onOpenRequest = vi.fn();
    const reading = makeReading([makeRow(1)], { events: [STARTED_ROW, STOPPED_ROW] });
    const view = render(<Harness reading={reading} />);
    expect(screen.queryByTestId('mock-log-send-request')).toBeNull();

    view.rerender(<Harness reading={reading} onOpenRequest={onOpenRequest} />);
    const links = screen.getAllByTestId('mock-log-send-request');
    expect(links).toHaveLength(1);
    expect(screen.getByTestId('mock-log-event-started').contains(links[0])).toBe(true);
    expect(links[0].textContent).toBe('Send Request');

    fireEvent.click(links[0]);
    expect(onOpenRequest).toHaveBeenCalledTimes(1);
  });

  it('at the workspace’s server the row says "Started" alone: the port is no door a caller writes', () => {
    const served: MockLogEventWire = { kind: 'started', at: STARTED, afterSeq: 0, port: 443 };
    render(<Harness atServer reading={makeReading([], { events: [served] })} />);
    expect(screen.queryByTestId('mock-log-empty')).toBeNull();
    expect(wordsOf('started')).toBe('Started');
  });

  it('sets each among the calls, the newest first, after the call whose number it names', () => {
    render(
      <Harness
        reading={makeReading([makeRow(1), makeRow(2), makeRow(3)], {
          events: [STARTED_ROW, UPDATED_ROW, { ...UPDATED_ROW, at: STARTED + 2600 }, STOPPED_ROW],
        })}
        running={false}
      />,
    );
    expect(everyRowId()).toEqual([
      'mock-log-event-stopped',
      'mock-log-row-3',
      'mock-log-event-updated',
      'mock-log-event-updated',
      'mock-log-row-2',
      'mock-log-row-1',
      'mock-log-event-started',
    ]);
    expect([wordsOf('updated'), wordsOf('stopped')]).toEqual(['Updated', 'Stopped']);
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-2', 'mock-log-row-1']);
  });

  it('the "Stopped" row says the mock is stopped: no line over the rows, and a run with no calls still shows', () => {
    render(
      <Harness reading={makeReading([], { events: [STARTED_ROW, { ...STOPPED_ROW, afterSeq: 0 }] })} running={false} />,
    );
    expect(screen.queryByTestId('mock-log-stopped')).toBeNull();
    expect(screen.queryByTestId('mock-log-empty')).toBeNull();
    expect(everyRowId()).toEqual(['mock-log-event-stopped', 'mock-log-event-started']);
  });

  it('a press on one opens nothing', () => {
    render(<Harness reading={makeReading([makeRow(1)], { events: [STARTED_ROW] })} />);
    const started = screen.getByTestId('mock-log-event-started');
    expect(started.tagName).toBe('DIV');
    fireEvent.click(started);
    expect(screen.getByTestId('mock-log').getAttribute('data-opened')).toBeNull();
    expect(call).not.toHaveBeenCalled();
  });
});

describe('the Log tab — a call opened', () => {
  it('a press opens the call raw beside the list, by its number; a second press shuts it', async () => {
    const opened = makeRow(2);
    detailAnswer = { detail: makeDetail(opened) };
    render(<Harness reading={makeReading([makeRow(1), opened])} />);
    expect(screen.getByTestId('mock-log').getAttribute('data-opened')).toBeNull();

    fireEvent.click(screen.getByTestId('mock-log-row-2'));
    const callHalf = await screen.findByTestId('mock-call');
    expect(call).toHaveBeenCalledWith('getMockCallDetail', {
      workspaceId: 'ws-1',
      mockUid: 'mock0001',
      seq: 2,
      view: 'raw',
    });
    expect(screen.getByTestId('mock-log').getAttribute('data-opened')).toBe('true');
    expect(screen.getByTestId('mock-log-row-2').getAttribute('aria-current')).toBe('true');
    expect(screen.getByTestId('mock-call-answer').textContent).toBe('Found');

    expect(callHalf.textContent).toContain('page');
    expect(callHalf.textContent).toContain('127.0.0.1:8141');
    const callBody = within(callHalf).getByTestId('mock-call-body');
    expect(callBody.textContent).toBe('{"title":"Buy milk"}');
    expect(callBody.getAttribute('data-format')).toBe('json');
    const replyBody = within(screen.getByTestId('mock-reply')).getByTestId('mock-reply-body');
    expect(replyBody.textContent).toBe('saved');
    expect(replyBody.getAttribute('data-format')).toBe('text');

    fireEvent.click(screen.getByTestId('mock-log-row-2'));
    expect(screen.queryByTestId('mock-call-pane')).toBeNull();
  });

  it('"Open the route" names the call’s route; a call no route took has none; the close mark shuts the call', async () => {
    const taken = makeRow(1);
    const missedRow = makeRow(2, { routeUid: null, answerUid: null, status: 404 });
    detailAnswer = { detail: makeDetail(taken) };
    render(<Harness reading={makeReading([taken, missedRow])} />);

    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    fireEvent.click(await screen.findByTestId('mock-call-open-route'));
    expect(onOpenRoute).toHaveBeenCalledWith('route001');

    fireEvent.click(screen.getByTestId('mock-log-row-2'));
    await waitFor(() => expect(screen.getByTestId('mock-call-answer').textContent).toBe('No route matched'));
    expect(screen.queryByTestId('mock-call-open-route')).toBeNull();

    fireEvent.click(screen.getByTestId('mock-call-close'));
    expect(screen.queryByTestId('mock-call-pane')).toBeNull();
  });

  it('the mark on an opened call’s line hands the call over where the tab can open a request, and stands nowhere else', async () => {
    const onOpenCall = vi.fn<(call: MockCallToSend) => void>();
    const opened = makeRow(1, { method: 'POST', path: '/notes' });
    detailAnswer = { detail: makeDetail(opened) };
    const view = render(<Harness reading={makeReading([opened])} />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    await screen.findByTestId('mock-call');
    expect(screen.queryByTestId('mock-call-open-request')).toBeNull();

    view.rerender(<Harness reading={makeReading([opened])} onOpenCall={onOpenCall} />);
    const mark = screen.getByTestId('mock-call-open-request');
    expect(mark.getAttribute('aria-label')).toBe('Open in new request');
    fireEvent.click(mark);
    expect(onOpenCall).toHaveBeenCalledTimes(1);
    expect(onOpenCall.mock.calls[0][0]).toMatchObject({
      method: 'POST',
      path: '/notes',
      query: [{ key: 'page', value: '2' }],
      body: { text: '{"title":"Buy milk"}', format: 'json' },
    });
  });

  it('a call opened masked is handed over with no body, and one whose body is bytes too', async () => {
    const onOpenCall = vi.fn<(call: MockCallToSend) => void>();
    const opened = makeRow(1);
    detailAnswer = { detail: makeDetail(opened, { bodies: null }) };
    const view = render(<Harness reading={makeReading([opened])} callView="masked" onOpenCall={onOpenCall} />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    await screen.findByTestId('mock-call');
    fireEvent.click(screen.getByTestId('mock-call-open-request'));
    expect(onOpenCall.mock.calls[0][0]).toEqual({
      method: 'GET',
      path: '/notes/7',
      query: [{ key: 'page', value: '2' }],
      body: null,
    });

    detailAnswer = { detail: makeDetail(opened, { bodies: { call: 'AAEC', callEncoding: 'base64', reply: '' } }) };
    view.rerender(<Harness reading={makeReading([opened])} callView="raw" onOpenCall={onOpenCall} />);
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith('getMockCallDetail', expect.objectContaining({ view: 'raw' })),
    );
    await screen.findByTestId('mock-call-body');
    fireEvent.click(screen.getByTestId('mock-call-open-request'));
    expect(onOpenCall.mock.calls[1][0].body).toBeNull();
  });

  it('a half with no headers or no body says so', async () => {
    const opened = makeRow(1);
    detailAnswer = { detail: makeDetail(opened, { query: [], replyHeaders: [], bodies: { call: '', reply: '' } }) };
    render(<Harness reading={makeReading([opened])} />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));

    const reply = await screen.findByTestId('mock-reply');
    expect(reply.textContent).toContain('No headers.');
    expect(reply.textContent).toContain('No body.');
    expect(screen.getByTestId('mock-call').textContent).toContain('No body.');
    expect(screen.queryByTestId('mock-call-body')).toBeNull();
  });

  it('says so when the place gave the bodies up, and when the log gave the call up', async () => {
    const opened = makeRow(1);
    detailAnswer = { detail: makeDetail(opened, { bodies: null }) };
    const view = render(<Harness reading={makeReading([opened, makeRow(2)])} />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    expect((await screen.findByTestId('mock-call-bodies-gone')).textContent).toBe(
      'The bodies of this call are no longer kept.',
    );
    expect(screen.getByTestId('mock-call').textContent).toContain('127.0.0.1:8141');
    expect(screen.queryByTestId('mock-call-body')).toBeNull();

    detailAnswer = { detail: null };
    view.rerender(<Harness reading={makeReading([opened, makeRow(2)])} />);
    fireEvent.click(screen.getByTestId('mock-log-row-2'));
    expect((await screen.findByTestId('mock-call-gone')).textContent).toBe('The log no longer keeps this call.');
  });

  it('says so when the place could not be asked for the call', async () => {
    detailAnswer = { detail: null, refused: { reason: 'place-refused', error: 'Write access is required.' } };
    const view = render(<Harness reading={makeReading([makeRow(1), makeRow(2)])} />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    expect((await screen.findByTestId('mock-call-refused')).textContent).toBe(
      'The desktop app refused: Write access is required.',
    );

    // A call that got no fact at all reads as a place that did not answer.
    detailAnswer = {};
    view.rerender(<Harness reading={makeReading([makeRow(1), makeRow(2)])} />);
    fireEvent.click(screen.getByTestId('mock-log-row-2'));
    await waitFor(() =>
      expect(screen.getByTestId('mock-call-refused').textContent).toBe(
        'The desktop app did not answer; a mock started there may still be running.',
      ),
    );
  });

  it('opened masked, the call is asked for in that view, shows its headers, and says nothing of its bodies', async () => {
    const opened = makeRow(1);
    detailAnswer = {
      detail: makeDetail(opened, { callHeaders: [{ key: 'Authorization', value: '[redacted]' }], bodies: null }),
    };
    render(<Harness reading={makeReading([opened])} callView="masked" />);

    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    const callHalf = await screen.findByTestId('mock-call');
    expect(call).toHaveBeenCalledWith('getMockCallDetail', {
      workspaceId: 'ws-1',
      mockUid: 'mock0001',
      seq: 1,
      view: 'masked',
    });
    expect(callHalf.textContent).toContain('Authorization');
    expect(callHalf.textContent).toContain('[redacted]');
    expect(screen.getByTestId('mock-call-answer').textContent).toBe('Found');
    expect(screen.queryByTestId('mock-call-body')).toBeNull();
    expect(screen.queryByTestId('mock-reply-body')).toBeNull();
    expect(screen.queryByTestId('mock-call-bodies-gone')).toBeNull();
    expect(screen.queryByTestId('mock-call-refused')).toBeNull();
  });

  it('a call open when its view changes is asked for again in the new one', async () => {
    const opened = makeRow(1);
    detailAnswer = { detail: makeDetail(opened, { bodies: null }) };
    const view = render(<Harness reading={makeReading([opened])} callView="masked" />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    await screen.findByTestId('mock-call');
    expect(screen.queryByTestId('mock-call-body')).toBeNull();

    detailAnswer = { detail: makeDetail(opened) };
    view.rerender(<Harness reading={makeReading([opened])} callView="raw" />);
    expect((await screen.findByTestId('mock-call-body')).textContent).toBe('{"title":"Buy milk"}');
    expect(call.mock.calls.filter(([type]) => type === 'getMockCallDetail').map(([, payload]) => payload)).toEqual([
      { workspaceId: 'ws-1', mockUid: 'mock0001', seq: 1, view: 'masked' },
      { workspaceId: 'ws-1', mockUid: 'mock0001', seq: 1, view: 'raw' },
    ]);
  });

  it('a call open whole when its view becomes masked shows none of the whole call while the masked one is on its way', async () => {
    const opened = makeRow(1);
    detailAnswer = { detail: makeDetail(opened) };
    const view = render(<Harness reading={makeReading([opened])} callView="raw" />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    expect((await screen.findByTestId('mock-call-body')).textContent).toBe('{"title":"Buy milk"}');

    call.mockImplementationOnce(() => new Promise<unknown>(() => undefined));
    view.rerender(<Harness reading={makeReading([opened])} callView="masked" />);
    expect(screen.queryByTestId('mock-call-body')).toBeNull();
    expect(screen.queryByTestId('mock-call')).toBeNull();
    expect(screen.getByTestId('mock-call-pane')).toBeTruthy();
  });

  it('a call opened in another log is shut', async () => {
    const opened = makeRow(1);
    detailAnswer = { detail: makeDetail(opened) };
    const view = render(<Harness reading={makeReading([opened])} />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    await screen.findByTestId('mock-call');

    view.rerender(<Harness reading={makeReading([makeRow(1)], { startedAt: STARTED + 60_000 })} />);
    expect(screen.queryByTestId('mock-call-pane')).toBeNull();
    expect(screen.getByTestId('mock-log').getAttribute('data-opened')).toBeNull();
  });
});

describe('the Log tab — the filter', () => {
  const STARTED_ROW: MockLogEventWire = { kind: 'started', at: STARTED, afterSeq: 0, port: 8141 };
  const CALLS = [
    makeRow(1, { method: 'POST', path: '/auth/token', status: 401 }),
    makeRow(2, { path: '/notes/archived' }),
    makeRow(3, { method: 'POST', path: '/notes', status: 201 }),
  ];
  const typePath = (text: string): void => {
    fireEvent.change(screen.getByTestId('mock-log-filter-path'), { target: { value: text } });
  };
  const menu = (name: 'method' | 'status' | 'time' | 'header'): HTMLButtonElement =>
    screen.getByTestId<HTMLButtonElement>(`mock-log-filter-${name}`);
  const eventRows = (): number => screen.getByTestId('mock-log').querySelectorAll('.oh-mock-log-event').length;

  it('stands over a log that holds a call, and not over one that holds none', () => {
    const view = render(<Harness reading={makeReading([], { events: [STARTED_ROW] })} />);
    expect(screen.queryByTestId('mock-log-filter')).toBeNull();

    view.rerender(<Harness reading={makeReading(CALLS, { events: [STARTED_ROW] })} />);
    expect(screen.getByTestId('mock-log-filter-path').getAttribute('placeholder')).toBe('Filter path');
    expect([menu('method'), menu('status'), menu('time'), menu('header')].map((button) => button.textContent)).toEqual([
      'Method',
      'Status',
      'Time',
      'Header',
    ]);
    expect(screen.queryByTestId('mock-log-filter-count')).toBeNull();
  });

  it('the header menu is off toward a place that names no call’s headers, and offers the names of one that does', () => {
    const view = render(<Harness reading={makeReading(CALLS)} />);
    expect(menu('header').disabled).toBe(true);

    const named = [
      { ...CALLS[0], headerNames: ['host', 'authorization'] },
      { ...CALLS[1], headerNames: ['host'] },
      { ...CALLS[2], headerNames: ['host', 'authorization', 'x-trace'] },
    ];
    view.rerender(<Harness reading={makeReading(named)} />);
    expect(menu('header').disabled).toBe(false);
    fireEvent.click(menu('header'));
    expect(screen.getByTestId('mock-log-filter-header-value-authorization').textContent).toBe('authorization2');
    expect(screen.getByTestId('mock-log-filter-header-value-host').textContent).toBe('host3');

    fireEvent.click(screen.getByTestId('mock-log-filter-header-value-x-trace'));
    expect(rowIds()).toEqual(['mock-log-row-3']);
    expect(menu('header').textContent).toBe('x-trace');
    expect(screen.getByTestId('mock-log-filter-count').textContent).toBe('1 of 3');

    fireEvent.click(screen.getByTestId('mock-log-filter-header-value-authorization'));
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-1']);
    expect(menu('header').textContent).toBe('Header2');
  });

  it('a text in the box lists the calls whose path holds it, and says how many of the log’s', () => {
    render(<Harness reading={makeReading(CALLS)} />);
    typePath('NOTES');
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-2']);
    expect(screen.getByTestId('mock-log-filter-count').textContent).toBe('2 of 3');

    typePath('');
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-2', 'mock-log-row-1']);
    expect(screen.queryByTestId('mock-log-filter-count')).toBeNull();
  });

  it('a menu offers what the log holds with its counts; its picks narrow the list and its button reads them', () => {
    render(<Harness reading={makeReading(CALLS)} />);
    fireEvent.click(menu('method'));
    expect(screen.getByTestId('mock-log-filter-method-value-GET').textContent).toBe('GET1');
    expect(screen.getByTestId('mock-log-filter-method-value-POST').textContent).toBe('POST2');

    fireEvent.click(screen.getByTestId('mock-log-filter-method-value-POST'));
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-1']);
    expect(menu('method').textContent).toBe('POST');
    expect(menu('method').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('mock-log-filter-count').textContent).toBe('2 of 3');

    fireEvent.click(menu('status'));
    expect(screen.getByTestId('mock-log-filter-status-value-200').textContent).toBe('2000');
    fireEvent.click(screen.getByTestId('mock-log-filter-status-value-201'));
    expect(rowIds()).toEqual(['mock-log-row-3']);

    fireEvent.click(screen.getByTestId('mock-log-filter-status-value-401'));
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-1']);
    expect(menu('status').textContent).toBe('Status2');

    fireEvent.click(screen.getByTestId('mock-log-filter-status-clear'));
    expect(menu('status').textContent).toBe('Status');
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-1']);
  });

  it('the time menu is off for a log whose calls are all older than its spans, and lists by the clock for one that is not', () => {
    const view = render(<Harness reading={makeReading(CALLS)} />);
    expect(menu('time').disabled).toBe(true);

    const clock = vi.spyOn(Date, 'now').mockReturnValue(STARTED + 62_500);
    try {
      view.rerender(<Harness reading={makeReading([...CALLS])} />);
      expect(menu('time').disabled).toBe(false);
      fireEvent.click(menu('time'));
      fireEvent.click(screen.getByTestId('mock-log-filter-time-value-minute'));
      expect(rowIds()).toEqual(['mock-log-row-3']);
      expect(menu('time').textContent).toBe('Last minute');
    } finally {
      clock.mockRestore();
    }
  });

  it('the rows that are no call wait while a filter stands, and come back when it is let go', () => {
    render(
      <Harness
        reading={makeReading(CALLS, { events: [STARTED_ROW, { kind: 'stopped', at: STARTED + 9000, afterSeq: 3 }] })}
        running={false}
      />,
    );
    expect(eventRows()).toBe(2);
    typePath('notes');
    expect(eventRows()).toBe(0);
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-2']);
    typePath('');
    expect(eventRows()).toBe(2);
  });

  it('a filter that leaves no call says so under the heads, with the way to let it all go', () => {
    render(<Harness reading={makeReading(CALLS, { events: [STARTED_ROW] })} />);
    typePath('/nothing');
    expect(rowIds()).toEqual([]);
    expect(screen.getByTestId('mock-log').querySelector('.oh-mock-log-head')).not.toBeNull();
    expect(screen.getByTestId('mock-log-no-match').textContent).toBe('No call matches.Clear filters');
    expect(screen.getByTestId('mock-log-filter-count').textContent).toBe('0 of 3');

    fireEvent.click(screen.getByTestId('mock-log-filter-clear'));
    expect(screen.queryByTestId('mock-log-no-match')).toBeNull();
    expect(screen.getByTestId<HTMLInputElement>('mock-log-filter-path').value).toBe('');
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-2', 'mock-log-row-1']);
  });

  it('a filter that stands over a log a new Start emptied still says so, with its bar', () => {
    const view = render(<Harness reading={makeReading(CALLS)} />);
    typePath('notes');
    view.rerender(<Harness reading={makeReading([], { startedAt: STARTED + 60_000, events: [STARTED_ROW] })} />);
    expect(screen.getByTestId<HTMLInputElement>('mock-log-filter-path').value).toBe('notes');
    expect(screen.getByTestId('mock-log-no-match')).toBeTruthy();
    expect(eventRows()).toBe(0);
  });

  it('an opened call stays opened when the filter leaves its row out', async () => {
    detailAnswer = { detail: makeDetail(CALLS[0]) };
    render(<Harness reading={makeReading(CALLS)} />);
    fireEvent.click(screen.getByTestId('mock-log-row-1'));
    await screen.findByTestId('mock-call');

    typePath('notes');
    expect(rowIds()).toEqual(['mock-log-row-3', 'mock-log-row-2']);
    expect(screen.getByTestId('mock-call-pane')).toBeTruthy();
    expect(screen.getByTestId('mock-log').getAttribute('data-opened')).toBe('true');
  });
});
