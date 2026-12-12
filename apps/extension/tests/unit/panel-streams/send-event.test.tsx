/**
 * "Send event" — an event stream's composer in the EventStream view: offered
 * only where the host hands the page an event and the row is a stream the
 * page opened as an `EventSource`, in a section that starts folded and is
 * unfolded by the toolbar's button; the event goes to the page alone, with a
 * type and an id, asks nothing, and is listed as handed over by hand.
 */

import '@openheaders/ui/workbench/settings/schema';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type {
  RequestLifecycle,
  StreamMessage,
  StreamMessageCapture,
  StreamSendAnswer,
  StreamSendMessage,
} from '@openheaders/core/request-lifecycle';
import EventStreamView from '@openheaders/ui/panel/components/detail/EventStreamView';
import { useComposerFold } from '@openheaders/ui/panel/data/stream-send';
import {
  type TabDebugStanding,
  TabDebugStandingContext,
  type TabKeeping,
} from '@openheaders/ui/panel/data/tab-debug-standing';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeLifecycle } from '../../__factories__/lifecycle';

vi.mock('@openheaders/ui/panel/components/detail/CodeViewer', () => ({
  default: ({ value }: { value: string }) => <pre data-testid="monaco-viewer">{value}</pre>,
}));

// Monaco is out of scope in jsdom: the composer's editor is a field that holds its text, and takes the cursor
// when the composer asks the editor it was handed at the mount.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', async () => {
  const { useEffect, useRef } = await import('react');
  return {
    default: ({
      value,
      onChange,
      placeholder,
      onEditorMount,
    }: {
      value?: string;
      onChange?: (next: string) => void;
      placeholder?: string;
      onEditorMount?: (mounted: { focus(): void }) => void;
    }) => {
      const field = useRef<HTMLTextAreaElement>(null);
      const mounted = useRef(false);
      useEffect(() => {
        if (mounted.current) return;
        mounted.current = true;
        onEditorMount?.({ focus: () => field.current?.focus() });
      }, [onEditorMount]);
      return (
        <textarea
          ref={field}
          data-testid="code-editor"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange?.(e.target.value)}
        />
      );
    },
  };
});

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

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const HANDED = 'Handed to the page from here: it never crossed the wire';
const NONE_YET = 'No events received yet.';

function sse(over: Partial<Extract<StreamMessage, { kind: 'sse' }>> = {}): StreamMessage {
  return { kind: 'sse', atMs: 1_000, eventName: 'message', eventId: '', data: 'hello', ...over };
}

/** A stream the page opened as an `EventSource`, which the debugger saw open and has not seen end. */
function openStream(over: Parameters<typeof makeLifecycle>[0] = {}): RequestLifecycle {
  return makeLifecycle({
    requestId: 'page::52.1',
    url: 'https://openheaders.io/live/events',
    resourceType: 'eventsource',
    phase: 'headers-received',
    statusCode: 200,
    har: [{ startedDateTime: '2026-12-11T10:00:00.000Z', _ohEntrySource: 'cdp' }],
    messages: [sse()],
    ...over,
  });
}

function standing(keeping: TabKeeping): TabDebugStanding {
  return keeping === 'debug-mode' ? { keeping } : { keeping, control: <button type="button">way: {keeping}</button> };
}

function view(lifecycle: RequestLifecycle, keeping: TabKeeping = 'debug-mode') {
  return (
    <TabDebugStandingContext.Provider value={standing(keeping)}>
      <EventStreamView lifecycle={lifecycle} source="cdp" fires={[]} rulesByUid={new Map()} />
    </TabDebugStandingContext.Provider>
  );
}

const renderView = (lifecycle: RequestLifecycle, keeping: TabKeeping = 'debug-mode') =>
  render(view(lifecycle, keeping));

function hostAnswers(answer: StreamSendAnswer) {
  const send = vi.fn(async (_requestId: string, _message: StreamSendMessage, _confirmed: boolean) => answer);
  registerCapability('sendStreamMessage', send);
  return send;
}

const openComposer = async (): Promise<HTMLTextAreaElement> => {
  fireEvent.click(screen.getByTestId('stream-send-open'));
  return (await screen.findByTestId('code-editor')) as HTMLTextAreaElement;
};
const sendButton = (): HTMLButtonElement => screen.getByTestId('stream-send-button') as HTMLButtonElement;
const sendFree = () => waitFor(() => expect(sendButton().disabled).toBe(false));
const typeField = (): HTMLInputElement => screen.getByTestId('stream-send-event-type') as HTMLInputElement;
const idField = (): HTMLInputElement => screen.getByTestId('stream-send-event-id') as HTMLInputElement;
const sectionOpen = (key: string): boolean => screen.getByTestId(`stream-section-${key}`).hasAttribute('open');

beforeEach(async () => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  unregisterCapability('sendStreamMessage');
  __resetStoreForTests();
  // The fold is remembered for every stream: each case starts from the first open.
  const fold = renderHook(() => useComposerFold());
  act(() => fold.result.current[1]('folded'));
  cleanup();
});

describe('where the host hands the page no event', () => {
  it('the view has no "Send event" button and no such section', () => {
    renderView(openStream());
    expect(screen.queryByTestId('stream-send-open')).toBeNull();
    expect(screen.queryByTestId('stream-section-send')).toBeNull();
    expect(screen.getByTestId('stream-section-message')).toBeTruthy();
  });

  it('a stream with no event listed draws its sentence alone', () => {
    const { container } = renderView(openStream({ messages: [] }));
    expect(screen.getByText(NONE_YET)).toBeTruthy();
    expect(container.querySelector('.dt-stream-toolbar')).toBeNull();
  });
});

describe('the section and its button', () => {
  it('the section stands folded under "Event", and the button stands left of "Override event"', () => {
    hostAnswers({ ok: true });
    const { container } = renderView(openStream());
    expect(sectionOpen('send')).toBe(false);
    expect(screen.queryByTestId('stream-send')).toBeNull();
    const rows = [...container.querySelectorAll('.dt-stream-section-row')].map((row) => row.textContent);
    expect(rows).toEqual(['Event', 'Send event']);
    const buttons = [...container.querySelectorAll('.dt-stream-toolbar .dt-btn')].map((button) => button.textContent);
    expect(buttons).toEqual(['Send event', 'Override event']);
  });

  it('a press on the button unfolds the composer: a type and an id over the data, and no choice of where it goes', async () => {
    hostAnswers({ ok: true });
    renderView(openStream());
    const editor = await openComposer();
    expect(sectionOpen('send')).toBe(true);
    expect(editor.placeholder).toBe('Data of the event');
    expect(typeField().placeholder).toBe('message');
    expect(idField().placeholder).toBe('none');
    expect(screen.getByLabelText('Type')).toBe(typeField());
    expect(screen.getByLabelText('Id')).toBe(idField());
    expect(screen.queryByTestId('stream-send-to')).toBeNull();
    expect(screen.getByTestId('stream-send').textContent).toContain('To the page');
  });

  it('the format’s list has no "Binary", and no spelling of bytes stands beside it: an event’s data is text', async () => {
    hostAnswers({ ok: true });
    renderView(openStream());
    await openComposer();
    fireEvent.click(screen.getByTestId('stream-send-format'));
    await screen.findByRole('menuitem', { name: 'HTML' });
    const rows = [...document.querySelectorAll('.ant-dropdown-menu > li')].map((row) =>
      row.getAttribute('data-menu-id')?.split('-').at(-1),
    );
    expect(rows).toEqual(['text', 'json', 'xml', 'html']);
    expect(screen.queryByTestId('stream-send-binary-encoding')).toBeNull();
  });

  it('a press on the section’s own row folds it, and what was written is there when it opens again', async () => {
    hostAnswers({ ok: true });
    renderView(openStream());
    fireEvent.change(await openComposer(), { target: { value: '{"total":129.5}' } });
    fireEvent.change(typeField(), { target: { value: 'order' } });
    fireEvent.change(idField(), { target: { value: '7' } });
    fireEvent.click(screen.getByText('Send event', { selector: 'summary' }));
    expect(sectionOpen('send')).toBe(false);
    fireEvent.click(screen.getByText('Send event', { selector: 'summary' }));
    expect(((await screen.findByTestId('code-editor')) as HTMLTextAreaElement).value).toBe('{"total":129.5}');
    expect(typeField().value).toBe('order');
    expect(idField().value).toBe('7');
  });

  it.each([
    ['a stream a fetch reads, which the page holds as no event stream', { resourceType: 'fetch' }],
    ['a stream the plain capture listed as a request', { resourceType: 'xmlhttprequest' }],
    ['a service worker’s stream', { issuedByWorker: 'service-worker' as const }],
  ])('%s has neither', (_what, over) => {
    hostAnswers({ ok: true });
    renderView(openStream(over));
    expect(screen.queryByTestId('stream-send-open')).toBeNull();
    expect(screen.queryByTestId('stream-section-send')).toBeNull();
  });
});

describe('the cursor', () => {
  it('goes to the editor at each press on the button', async () => {
    hostAnswers({ ok: true });
    renderView(openStream());
    const editor = await openComposer();
    expect(document.activeElement).toBe(editor);
    editor.blur();
    expect(document.activeElement).not.toBe(editor);
    fireEvent.click(screen.getByTestId('stream-send-open'));
    expect(document.activeElement).toBe(editor);
  });

  it('stays where it was when the section is opened by its own row', async () => {
    hostAnswers({ ok: true });
    renderView(openStream());
    fireEvent.click(screen.getByText('Send event', { selector: 'summary' }));
    expect(document.activeElement).not.toBe(await screen.findByTestId('code-editor'));
  });
});

describe('a stream that stands open with no event listed', () => {
  it('keeps the toolbar and the sections around its sentence, so its first event can be written', async () => {
    hostAnswers({ ok: true });
    const { container } = renderView(openStream({ messages: [] }));
    expect(screen.getByText(NONE_YET)).toBeTruthy();
    expect(container.querySelector('.dt-stream-toolbar')).toBeTruthy();
    expect(screen.getByTestId('stream-section-message')).toBeTruthy();
    expect(await openComposer()).toBeTruthy();
  });

  it('keeps them on a surface that cannot say what keeps the tab', () => {
    hostAnswers({ ok: true });
    const { container } = render(
      <EventStreamView lifecycle={openStream({ messages: [] })} source="cdp" fires={[]} rulesByUid={new Map()} />,
    );
    expect(container.querySelector('.dt-stream-toolbar')).toBeTruthy();
    expect(screen.getByTestId('stream-section-send')).toBeTruthy();
  });

  it.each([
    ['ended', { phase: 'completed' as const, completedAtMs: 2_000 }, 'debug-mode' as const],
    ['open with Debug mode off', {}, 'nothing' as const],
  ])('draws its sentence alone where it is %s: nothing can be written for it', (_what, over, keeping) => {
    hostAnswers({ ok: true });
    const { container } = renderView(openStream({ messages: [], ...over }), keeping);
    expect(container.querySelector('.dt-stream-toolbar')).toBeNull();
    expect(screen.queryByTestId('stream-section-send')).toBeNull();
  });
});

describe('an event to the page', () => {
  it('is handed over at the press with its type and its id, and no question', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openStream());
    fireEvent.change(await openComposer(), { target: { value: '{"total":129.5}' } });
    fireEvent.change(typeField(), { target: { value: 'order' } });
    fireEvent.change(idField(), { target: { value: '7' } });
    fireEvent.click(sendButton());
    expect(send.mock.calls).toEqual([
      ['page::52.1', { to: 'page', text: '{"total":129.5}', event: { type: 'order', id: '7' } }, false],
    ]);
    expect(document.querySelector('.dt-send-again-ask')).toBeNull();
    await sendFree();
    expect((screen.getByTestId('code-editor') as HTMLTextAreaElement).value).toBe('{"total":129.5}');
    expect(typeField().value).toBe('order');
  });

  it('written with neither goes with an empty type and an empty id: the host reads them as a message with none', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openStream());
    fireEvent.change(await openComposer(), { target: { value: 'tick' } });
    fireEvent.click(sendButton());
    expect(send.mock.calls).toEqual([['page::52.1', { to: 'page', text: 'tick', event: { type: '', id: '' } }, false]]);
  });

  it('is sent by the chord from its type field too', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openStream());
    fireEvent.change(await openComposer(), { target: { value: 'tick' } });
    fireEvent.keyDown(typeField(), { key: 'Enter', metaKey: true });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('why Send is grey, or handed nothing over', () => {
  it('a stream that has ended keeps what was written, with Send grey and the reason beside it', async () => {
    hostAnswers({ ok: true });
    const shown = renderView(openStream());
    fireEvent.change(await openComposer(), { target: { value: 'kept' } });
    shown.rerender(view(openStream({ phase: 'completed', completedAtMs: 2_000 })));
    expect(sendButton().disabled).toBe(true);
    expect(screen.getByTestId('stream-send-why').textContent).toBe('This stream has ended.');
    expect((screen.getByTestId('code-editor') as HTMLTextAreaElement).value).toBe('kept');
  });

  it('a stream its debugger let go of says so beside a grey Send', async () => {
    hostAnswers({ ok: true });
    renderView(openStream({ unwatchedAtMs: 1_500 }));
    await openComposer();
    expect(sendButton().disabled).toBe(true);
    expect(screen.getByTestId('stream-send-why').textContent).toBe(
      'This stream was opened before Debug mode was on. Reload the page to send an event on it.',
    );
  });

  it.each([
    ['nothing', 'Sending an event needs Debug mode.'],
    ['paused', 'Debug mode is paused on this tab.'],
  ] as const)(
    'with Debug mode %s the section says so in the composer’s place, with the way to it',
    (keeping, sentence) => {
      hostAnswers({ ok: true });
      renderView(openStream(), keeping);
      fireEvent.click(screen.getByTestId('stream-send-open'));
      const needs = screen.getByTestId('stream-send-needs-debug');
      expect(needs.textContent).toContain(sentence);
      expect(needs.textContent).toContain(`way: ${keeping}`);
      expect(screen.queryByTestId('code-editor')).toBeNull();
    },
  );

  it.each([
    ['socket-not-found', 'The page holds no open event stream at this address.'],
    ['several-sockets', 'The page holds more than one open event stream at this address.'],
    ['page-refused', 'The page did not take this event.'],
    ['unavailable', 'This event was not sent.'],
  ] as const)('a press the host answers %s says why, and Send stays', async (reason, sentence) => {
    hostAnswers({ ok: false, reason });
    renderView(openStream());
    await openComposer();
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByTestId('stream-send-why').textContent).toBe(sentence));
    expect(sendButton().disabled).toBe(false);
  });
});

describe('an event handed to the page', () => {
  const handed: StreamMessageCapture = {
    direction: 'receive',
    op: 'injected',
    eventName: 'order',
    eventId: '7',
    delivered: '{"total":129.5}',
    atMs: 2_000,
  };
  const lastRow = (container: HTMLElement) => [...container.querySelectorAll('[role="option"]')].at(-1) as HTMLElement;

  it('is listed in italics with its id and its type, as handed over from here, with no rule’s dot', () => {
    const { container } = renderView(openStream({ messageCaptures: [handed] }));
    const row = lastRow(container);
    expect(row.querySelector('.dt-sse-id')?.textContent).toBe('7');
    expect(row.querySelector('.dt-sse-type')?.textContent).toBe('order');
    expect(row.querySelector('.dt-sse-data')?.textContent).toBe('{"total":129.5}');
    expect(row.className).toContain('dt-sse-row--synthetic');
    expect(row.title).toBe(HANDED);
    expect(row.querySelector('.dt-fire-dot')).toBeNull();
  });

  it('given no id shows none', () => {
    const { eventId: _none, ...plain } = handed;
    const { container } = renderView(openStream({ messageCaptures: [plain] }));
    expect(lastRow(container).querySelector('.dt-sse-id')?.textContent).toBe('');
  });

  it('says so over its payload once selected', () => {
    const { container } = renderView(openStream({ messageCaptures: [handed] }));
    fireEvent.click(lastRow(container));
    expect(container.querySelector('.dt-msg-preview-synthetic-note')?.textContent).toBe(`${HANDED}.`);
  });

  it('a rule’s injected event keeps its own words and its dot', () => {
    const byRule: StreamMessageCapture = { ...handed, ruleUid: 'sse1' };
    const { container } = renderView(openStream({ messageCaptures: [byRule] }));
    const row = lastRow(container);
    expect(row.title).toBe('Synthetic event — injected by a rule inside the page; never crossed the wire');
    expect(row.querySelector('.dt-fire-dot')).toBeTruthy();
  });
});
