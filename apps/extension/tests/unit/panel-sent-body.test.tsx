// @vitest-environment jsdom
/**
 * The Payload section's body for a row whose record does not hold it.
 *
 * Pins the way the panel reads for a row — asked of the debugger while the
 * one that watched the request is on the tab, gone once it has left, never
 * kept where the capture keeps none, and nothing on a host that reads no
 * such body or a surface that knows no standing — then what is drawn: the
 * body as the host hands it back, and one notice for each reason it is not
 * there, with the control that brings Debug mode where that is the way —
 * and, for a body nothing kept that no control here brings, the way on: a
 * later copy of the request whose body is shown, else the host's reload —
 * or, once the page has loaded again without making the request, that said
 * in the sentence's place.
 */

import '../helpers/resize-observer';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { SentBodyAnswer } from '@openheaders/core/request-lifecycle';
import SentBodyView, { type SentBodyLinks } from '@openheaders/ui/panel/components/detail/SentBodyView';
import { BodyCaptureControlContext } from '@openheaders/ui/panel/data/body-capture-control';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { readSentBodyWay, type SentBodyWay } from '@openheaders/ui/panel/data/sent-body';
import {
  type TabDebugStanding,
  TabDebugStandingContext,
  type TabKeeping,
} from '@openheaders/ui/panel/data/tab-debug-standing';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeRow, type RowOverrides } from '../__factories__/lifecycle';

vi.mock('@openheaders/ui/panel/components/detail/TextBodyViewer', () => ({
  default: ({ text, declaredMime, toolbarAction }: { text: string; declaredMime: string; toolbarAction?: unknown }) => (
    <div data-testid="text-body" data-mime={declaredMime} data-has-action={toolbarAction ? 'yes' : 'no'}>
      {text}
    </div>
  ),
}));

const NOT_KEPT_TITLE = 'Request body not kept';
const NOT_SHOWN_TITLE = 'Request body not shown';
const NO_LONGER_KEPT = 'Debug mode no longer keeps this body.';
const KEPT_WITH_DEBUG_MODE = 'A request body is kept only with Debug mode on.';
const BEFORE_DEBUG_MODE = 'This request was made before Debug mode was on, so its body was not kept.';
const BEFORE_DEVTOOLS = 'This request was made before DevTools was open, so its body was not kept.';
const PAUSED = 'Debug mode is paused on this tab.';
const TOO_LARGE = 'Content is too large to show here.';
const NOT_READ = 'This body could not be read.';
const LOADED_AGAIN = 'The page has loaded again since, without making this request.';

type Mark = 'left-out' | 'no-feed' | 'none';

/** A POST as its capture built it: a body the debugger left out, one the capture with no feed never kept, or none. */
function posted(mark: Mark, over: RowOverrides = {}): InspectorRowWithFires {
  const row = makeRow({
    method: 'POST',
    requestId: 'r1',
    startedAtMs: 2_000,
    completedAtMs: 2_005,
    harOverrides: { method: 'POST' },
    ...over,
  });
  const [first, ...rest] = row.lifecycle.har;
  if (!first) throw new Error('the row holds no entry');
  const marked =
    mark === 'left-out'
      ? { ...first, _ohEntrySource: 'cdp' as const, _ohRequestHasBody: true as const }
      : { ...first, _ohEntrySource: mark === 'no-feed' ? ('webrequest-partial' as const) : ('cdp' as const) };
  return { ...row, lifecycle: { ...row.lifecycle, har: [marked, ...rest] } };
}

const way = (row: InspectorRowWithFires, standing: TabDebugStanding | null) =>
  readSentBodyWay(row.lifecycle, row.lifecycle.har[0] ?? null, standing);

function hostAnswers(answer: SentBodyAnswer | Promise<SentBodyAnswer>) {
  const read = vi.fn(async (_requestId: string) => answer);
  registerCapability('readSentBody', read);
  return read;
}

/** How Debug mode stands on the tab, with a control a case can find. */
function standing(keeping: TabKeeping): TabDebugStanding {
  return keeping === 'debug-mode'
    ? { keeping, debuggerSinceMs: 1_000 }
    : { keeping, control: <button type="button">way: {keeping}</button> };
}

function draw(sentWay: SentBodyWay, keeping: TabKeeping, action?: React.ReactNode) {
  return render(
    <TabDebugStandingContext.Provider value={standing(keeping)}>
      <SentBodyView requestId="r1" way={sentWay} declaredMime="application/json" toolbarAction={action} />
    </TabDebugStandingContext.Provider>,
  );
}

/** The same, on a host that offers a reload of the page, with where the notice can lead. */
function drawLed(sentWay: SentBodyWay, keeping: TabKeeping, links: SentBodyLinks = {}) {
  const onReload = vi.fn();
  render(
    <TabDebugStandingContext.Provider value={standing(keeping)}>
      <BodyCaptureControlContext.Provider value={{ control: null, reload: { onReload, shortcut: '' } }}>
        <SentBodyView requestId="r1" way={sentWay} links={links} declaredMime="application/json" />
      </BodyCaptureControlContext.Provider>
    </TabDebugStandingContext.Provider>,
  );
  return onReload;
}

const buttons = () => screen.queryAllByRole('button').map((button) => button.textContent);

afterEach(() => {
  cleanup();
  unregisterCapability('readSentBody');
});

describe('the way the panel reads for a row', () => {
  it('asks the debugger that watched the request while it is on the tab', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    expect(way(posted('left-out'), { keeping: 'debug-mode', debuggerSinceMs: 2_000 })).toBe('ask');
    expect(way(posted('left-out'), { keeping: 'debug-mode', debuggerSinceMs: 1_000 })).toBe('ask');
  });

  it.each([
    ['came onto the tab after the request started', { keeping: 'debug-mode', debuggerSinceMs: 2_001 }],
    ['is still on its way onto the tab', { keeping: 'debug-mode' }],
    ['is off', { keeping: 'nothing' }],
    ['is paused on the tab', { keeping: 'paused' }],
    ['gave way to the browser’s own tools', { keeping: 'devtools' }],
  ] as const)('reads the body as gone where the debugger %s', (_what, tabStanding) => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    expect(way(posted('left-out'), tabStanding)).toBe('gone');
  });

  it.each(['nothing', 'paused', 'debug-mode', 'devtools'] as const)(
    'reads a POST the capture with no feed built as never kept, with %s keeping the tab',
    (keeping) => {
      hostAnswers({ ok: false, reason: 'not-kept' });
      expect(way(posted('no-feed'), standing(keeping))).toBe('never-kept');
    },
  );

  it('reads no way for a GET the capture with no feed built', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    const row = posted('no-feed', { method: 'GET', harOverrides: { method: 'GET' } });
    expect(way(row, standing('nothing'))).toBeNull();
  });

  it('reads no way where the debugger announced no body, or the record holds it', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    expect(way(posted('none'), standing('debug-mode'))).toBeNull();
    const recorded = posted('left-out', { harOverrides: { method: 'POST', postDataText: '{"buyer":"John Doe"}' } });
    expect(way(recorded, standing('debug-mode'))).toBeNull();
  });

  it('reads no way on a host that reads no such body', () => {
    expect(way(posted('left-out'), { keeping: 'debug-mode', debuggerSinceMs: 1_000 })).toBeNull();
    expect(way(posted('no-feed'), standing('nothing'))).toBeNull();
  });

  it('reads no way on a surface that knows no standing of its tab', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    expect(way(posted('left-out'), null)).toBeNull();
    expect(way(posted('no-feed'), null)).toBeNull();
  });
});

describe('what the section draws', () => {
  it('asks the host for the row by its name and draws the text it hands back, with the section’s action', async () => {
    const read = hostAnswers({ ok: true, body: { content: '{"buyer":"John Doe"}', encoding: '' } });
    draw('ask', 'debug-mode', <button type="button">Override request body</button>);
    const body = await screen.findByTestId('text-body');
    expect(body.textContent).toBe('{"buyer":"John Doe"}');
    expect(body.getAttribute('data-mime')).toBe('application/json');
    expect(body.getAttribute('data-has-action')).toBe('yes');
    expect(read).toHaveBeenCalledExactlyOnceWith('r1');
    expect(screen.queryByTestId('sent-body-notice')).toBeNull();
  });

  it('draws bytes as a response’s bytes are drawn, not as a text', async () => {
    hostAnswers({ ok: true, body: { content: 'AP8QgEpvaG4=', encoding: 'base64' } });
    const { container } = draw('ask', 'debug-mode');
    await waitFor(() => expect(container.querySelector('.dt-response-toolbar')).not.toBeNull());
    expect(screen.queryByTestId('text-body')).toBeNull();
    expect(screen.queryByTestId('sent-body-notice')).toBeNull();
  });

  it('draws no notice and no body while the host has not answered', () => {
    hostAnswers(new Promise<SentBodyAnswer>(() => undefined));
    draw('ask', 'debug-mode');
    expect(screen.queryByTestId('text-body')).toBeNull();
    expect(screen.queryByTestId('sent-body-notice')).toBeNull();
  });

  it('says Debug mode no longer keeps the body where the host hands none back', async () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    draw('ask', 'debug-mode');
    expect(await screen.findByText(NO_LONGER_KEPT)).toBeTruthy();
    expect(screen.getByText(NOT_KEPT_TITLE)).toBeTruthy();
  });

  it('says the size of a body too large to show', async () => {
    hostAnswers({ ok: false, reason: 'too-large', bytes: 17_826_093 });
    draw('ask', 'debug-mode');
    expect(await screen.findByText('This body is too large to show here (17.8 MB).')).toBeTruthy();
    expect(screen.getByText(NOT_SHOWN_TITLE)).toBeTruthy();
  });

  it('says a body is too large with no size where the wire declared none', async () => {
    hostAnswers({ ok: false, reason: 'too-large' });
    draw('ask', 'debug-mode');
    expect(await screen.findByText(TOO_LARGE)).toBeTruthy();
  });

  it.each(['unavailable', 'unknown-request'] as const)(
    'says the body could not be read on a %s answer',
    async (reason) => {
      hostAnswers({ ok: false, reason });
      draw('ask', 'debug-mode');
      expect(await screen.findByText(NOT_READ)).toBeTruthy();
      expect(screen.getByText(NOT_SHOWN_TITLE)).toBeTruthy();
    },
  );

  it('says the same where the host’s ask itself fails', async () => {
    registerCapability('readSentBody', async () => {
      throw new Error('the page is gone');
    });
    draw('ask', 'debug-mode');
    expect(await screen.findByText(NOT_READ)).toBeTruthy();
  });

  it.each(['nothing', 'paused', 'debug-mode', 'devtools'] as const)(
    'says a body that stayed with a debugger now gone is no longer kept, with no control, under %s',
    (keeping) => {
      const read = hostAnswers({ ok: true, body: { content: 'hello', encoding: '' } });
      draw('gone', keeping);
      expect(screen.getByText(NOT_KEPT_TITLE)).toBeTruthy();
      expect(screen.getByText(NO_LONGER_KEPT)).toBeTruthy();
      expect(screen.queryByRole('button')).toBeNull();
      expect(read).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['nothing', KEPT_WITH_DEBUG_MODE, true],
    ['paused', PAUSED, true],
    ['debug-mode', BEFORE_DEBUG_MODE, false],
    ['devtools', BEFORE_DEVTOOLS, false],
  ] as const)('says of a body never kept, under %s: %s', (keeping, sentence, withControl) => {
    const read = hostAnswers({ ok: true, body: { content: 'hello', encoding: '' } });
    draw('never-kept', keeping);
    expect(screen.getByText(NOT_KEPT_TITLE)).toBeTruthy();
    expect(screen.getByText(sentence)).toBeTruthy();
    expect(screen.queryByText(`way: ${keeping}`) !== null).toBe(withControl);
    expect(read).not.toHaveBeenCalled();
  });

  it.each([
    ['never-kept', 'debug-mode'],
    ['never-kept', 'devtools'],
    ['gone', 'debug-mode'],
    ['gone', 'devtools'],
  ] as const)('leads a body %s on to the host’s reload, under %s', (sentWay, keeping) => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    const onReload = drawLed(sentWay, keeping);
    expect(buttons()).toEqual(['Reload page']);
    fireEvent.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('leads on to the reload where the host’s answer says nothing holds the body', async () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    drawLed('ask', 'debug-mode');
    expect(await screen.findByText(NO_LONGER_KEPT)).toBeTruthy();
    expect(buttons()).toEqual(['Reload page']);
  });

  it('leads on to a later copy of the request before the reload, where one is listed', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    const onOpenNewerRequest = vi.fn();
    const onReload = drawLed('gone', 'debug-mode', { onOpenNewerRequest });
    expect(buttons()).toEqual(['Open the newer request']);
    fireEvent.click(screen.getByTestId('open-newer-request'));
    expect(onOpenNewerRequest).toHaveBeenCalledTimes(1);
    expect(onReload).not.toHaveBeenCalled();
  });

  it.each([
    ['never-kept', BEFORE_DEBUG_MODE],
    ['gone', NO_LONGER_KEPT],
  ] as const)(
    'says the page has loaded again without making the request, a body %s, and offers no reload',
    (sentWay, ownSentence) => {
      hostAnswers({ ok: false, reason: 'not-kept' });
      drawLed(sentWay, 'debug-mode', { loadedAgain: true });
      expect(screen.getByText(NOT_KEPT_TITLE)).toBeTruthy();
      expect(screen.getByText(LOADED_AGAIN)).toBeTruthy();
      expect(screen.queryByText(ownSentence)).toBeNull();
      expect(buttons()).toEqual([]);
    },
  );

  it('keeps its own sentence beside a later copy of the request, the page loaded again or not', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    drawLed('never-kept', 'debug-mode', { loadedAgain: true, onOpenNewerRequest: () => undefined });
    expect(screen.getByText(BEFORE_DEBUG_MODE)).toBeTruthy();
    expect(screen.queryByText(LOADED_AGAIN)).toBeNull();
    expect(buttons()).toEqual(['Open the newer request']);
  });

  it('keeps its own sentence after the page has loaded again on a host with no reload', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    render(
      <TabDebugStandingContext.Provider value={standing('debug-mode')}>
        <SentBodyView requestId="r1" way="gone" links={{ loadedAgain: true }} declaredMime="application/json" />
      </TabDebugStandingContext.Provider>,
    );
    expect(screen.getByText(NO_LONGER_KEPT)).toBeTruthy();
    expect(screen.queryByText(LOADED_AGAIN)).toBeNull();
  });

  it('keeps the sentence of the control that brings Debug mode after the page has loaded again', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    drawLed('never-kept', 'nothing', { loadedAgain: true });
    expect(screen.getByText(KEPT_WITH_DEBUG_MODE)).toBeTruthy();
    expect(screen.queryByText(LOADED_AGAIN)).toBeNull();
    expect(buttons()).toEqual(['way: nothing']);
  });

  it.each(['nothing', 'paused'] as const)(
    'keeps the control that brings Debug mode in the way’s place, under %s',
    (keeping) => {
      hostAnswers({ ok: false, reason: 'not-kept' });
      drawLed('never-kept', keeping, { onOpenNewerRequest: () => undefined });
      expect(buttons()).toEqual([`way: ${keeping}`]);
    },
  );

  it('leads a body too large to show nowhere', async () => {
    hostAnswers({ ok: false, reason: 'too-large' });
    drawLed('ask', 'debug-mode', { onOpenNewerRequest: () => undefined });
    expect(await screen.findByText(TOO_LARGE)).toBeTruthy();
    expect(buttons()).toEqual([]);
  });

  it('keeps the section’s action under a notice', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    draw('gone', 'nothing', <button type="button">Override request body</button>);
    expect(screen.getByText('Override request body')).toBeTruthy();
  });

  it('asks again for another row, and draws nothing of the row before', async () => {
    const read = vi.fn(
      async (requestId: string): Promise<SentBodyAnswer> => ({
        ok: true,
        body: { content: `body of ${requestId}`, encoding: '' },
      }),
    );
    registerCapability('readSentBody', read);
    const view = (requestId: string) => (
      <TabDebugStandingContext.Provider value={standing('debug-mode')}>
        <SentBodyView requestId={requestId} way="ask" declaredMime="text/plain" />
      </TabDebugStandingContext.Provider>
    );
    const { rerender } = render(view('r1'));
    expect((await screen.findByTestId('text-body')).textContent).toBe('body of r1');
    rerender(view('r2'));
    await waitFor(() => expect(screen.getByTestId('text-body').textContent).toBe('body of r2'));
    expect(read.mock.calls).toEqual([['r1'], ['r2']]);
  });
});

describe('the way the panel reads for a request that has not ended', () => {
  type Held = Partial<InspectorRowWithFires['lifecycle']>;
  /** A row with no entry: what the record holds of a request before its answer begins. */
  function unanswered(held: Held, over: RowOverrides = {}): InspectorRowWithFires {
    const row = makeRow({ method: 'POST', requestId: 'r1', startedAtMs: 2_000, phase: 'pending', ...over });
    return { ...row, lifecycle: { ...row.lifecycle, har: [], ...held } };
  }
  const WIRE: Held = {
    loaderId: 'L1',
    requestHeaders: [{ name: 'Content-Length', value: '19' }],
    requestHeadersProvisional: false,
  };
  const PLAIN: Held = { documentId: 'D1', requestHeaders: [], requestHeadersProvisional: true };
  const WATCHING: TabDebugStanding = { keeping: 'debug-mode', debuggerSinceMs: 1_000 };
  const read = (row: InspectorRowWithFires, tabStanding: TabDebugStanding | null) =>
    readSentBodyWay(row.lifecycle, null, tabStanding);

  it('asks the debugger where the wire declared a body, while the one that watched the request is on the tab', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    expect(read(unanswered(WIRE), WATCHING)).toBe('ask');
    expect(read(unanswered(WIRE), { keeping: 'debug-mode', debuggerSinceMs: 2_001 })).toBe('gone');
    expect(read(unanswered(WIRE), standing('nothing'))).toBe('gone');
  });

  it('reads no body where the wire declared none, or the row does not hold the headers that went out', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    expect(read(unanswered({ ...WIRE, requestHeaders: [] }), WATCHING)).toBeNull();
    expect(read(unanswered({ ...WIRE, requestHeadersProvisional: true }), WATCHING)).toBeNull();
    expect(read(unanswered({}), WATCHING)).toBeNull();
  });

  it('reads a body as never kept for a request captured with no debugger, and none for a GET', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    expect(read(unanswered(PLAIN), standing('nothing'))).toBe('never-kept');
    expect(read(unanswered(PLAIN), WATCHING)).toBe('never-kept');
    expect(read(unanswered(PLAIN, { method: 'GET' }), standing('nothing'))).toBeNull();
  });

  it('says nothing of a body while the browser’s DevTools keep the tab and the request has not ended', () => {
    hostAnswers({ ok: false, reason: 'not-kept' });
    expect(read(unanswered(PLAIN), standing('devtools'))).toBeNull();
    const begun = posted('no-feed', { completedAtMs: undefined, phase: 'headers-received' });
    expect(way(begun, standing('devtools'))).toBeNull();
    expect(way(begun, standing('nothing'))).toBe('never-kept');
    // Ended with the plain capture's record still: it was made before DevTools was open.
    expect(way(posted('no-feed'), standing('devtools'))).toBe('never-kept');
  });
});
