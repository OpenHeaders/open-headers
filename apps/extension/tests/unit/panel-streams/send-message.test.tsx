/**
 * "Send message" — a socket's composer in the Messages view: offered only
 * where the host passes a message on the page's own socket, in a section
 * that starts folded and is unfolded by the toolbar's button; a message to
 * the server asks first, one handed to the page does not and is listed as
 * handed over by hand.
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
import MessagesView from '@openheaders/ui/panel/components/detail/MessagesView';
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
  get,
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

const ASK_KEY = 'devpanelNetwork.askBeforeSendAgain';
const QUESTION = 'Send this message?';
const HANDED = 'Handed to the page from here: it never crossed the wire';

function ws(over: Partial<Extract<StreamMessage, { kind: 'ws' }>> = {}): StreamMessage {
  return { kind: 'ws', type: 'receive', atMs: 1_000, opcode: 1, mask: false, data: 'hello', ...over };
}

/** A socket the debugger saw open and has not seen close. */
function openSocket(over: Parameters<typeof makeLifecycle>[0] = {}): RequestLifecycle {
  return makeLifecycle({
    requestId: 'page::41.2',
    url: 'wss://openheaders.io/live',
    resourceType: 'websocket',
    phase: 'headers-received',
    statusCode: 101,
    har: [{ startedDateTime: '2026-12-11T10:00:00.000Z', _ohEntrySource: 'cdp' }],
    messages: [ws()],
    ...over,
  });
}

function standing(keeping: TabKeeping): TabDebugStanding {
  return keeping === 'debug-mode' ? { keeping } : { keeping, control: <button type="button">way: {keeping}</button> };
}

function renderView(lifecycle: RequestLifecycle, keeping: TabKeeping = 'debug-mode') {
  return render(
    <TabDebugStandingContext.Provider value={standing(keeping)}>
      <MessagesView lifecycle={lifecycle} har={null} source="cdp" fires={[]} rulesByUid={new Map()} />
    </TabDebugStandingContext.Provider>,
  );
}

function hostAnswers(answer: StreamSendAnswer) {
  const send = vi.fn(async (_requestId: string, _message: StreamSendMessage, _confirmed: boolean) => answer);
  registerCapability('sendStreamMessage', send);
  // A host that passes a message on sends a request again too: the question's setting is that act's.
  registerCapability('sendRequestAgain', async () => ({ ok: false, reason: 'unavailable' }));
  return send;
}

const openComposer = async (): Promise<HTMLTextAreaElement> => {
  fireEvent.click(screen.getByTestId('stream-send-open'));
  return (await screen.findByTestId('code-editor')) as HTMLTextAreaElement;
};
const sendButton = (): HTMLButtonElement => screen.getByTestId('stream-send-button') as HTMLButtonElement;
const sendFree = () => waitFor(() => expect(sendButton().disabled).toBe(false));
const yes = (): HTMLButtonElement => document.querySelector('.dt-send-again-ask .ant-btn-primary') as HTMLButtonElement;
const sectionOpen = (key: string): boolean => screen.getByTestId(`stream-section-${key}`).hasAttribute('open');
/** Pick a row of one of the bar's two lists: the format's, or the bytes' spelling's. */
const pick = async (testId: string, name: string): Promise<void> => {
  fireEvent.click(screen.getByTestId(testId));
  fireEvent.click(await screen.findByRole('menuitem', { name }));
};
const picked = (testId: string): string | null => screen.getByTestId(`${testId}-label`).textContent;
const why = (): string | null => screen.queryByTestId('stream-send-why')?.textContent ?? null;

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
  unregisterCapability('sendRequestAgain');
  __resetStoreForTests();
  // The fold is remembered for every socket: each case starts from the first open.
  const fold = renderHook(() => useComposerFold());
  act(() => fold.result.current[1]('folded'));
  cleanup();
});

// First: the fold is one value for the file, and no case has set it yet.
describe('the section, before it was ever opened', () => {
  it('stands folded', () => {
    hostAnswers({ ok: true });
    renderView(openSocket());
    expect(sectionOpen('send')).toBe(false);
  });
});

describe('where the host passes no message on', () => {
  it('the view has no "Send message" button and no such section', () => {
    renderView(openSocket());
    expect(screen.queryByTestId('stream-send-open')).toBeNull();
    expect(screen.queryByTestId('stream-section-send')).toBeNull();
    expect(screen.getByTestId('stream-section-message')).toBeTruthy();
  });

  it('a socket with no message listed draws its sentence alone', () => {
    const { container } = renderView(openSocket({ messages: [] }));
    expect(screen.getByText('No WebSocket frames exchanged yet.')).toBeTruthy();
    expect(container.querySelector('.dt-stream-toolbar')).toBeNull();
    expect(screen.queryByTestId('stream-section-message')).toBeNull();
  });
});

describe('the section and its button', () => {
  it('the section stands folded under "Message", and the button stands left of "Override message"', () => {
    hostAnswers({ ok: true });
    const { container } = renderView(openSocket());
    expect(sectionOpen('send')).toBe(false);
    expect(screen.queryByTestId('stream-send')).toBeNull();
    const rows = [...container.querySelectorAll('.dt-stream-section-row')].map((row) =>
      row.getAttribute('data-testid'),
    );
    expect(rows).toEqual(['stream-section-message', 'stream-section-send']);
    const buttons = [...container.querySelectorAll('.dt-stream-toolbar .dt-btn')].map((button) => button.textContent);
    expect(buttons).toEqual(['Send message', 'Override message']);
  });

  it('a press on the button unfolds the section, and a second press leaves it open', async () => {
    hostAnswers({ ok: true });
    renderView(openSocket());
    await openComposer();
    expect(sectionOpen('send')).toBe(true);
    fireEvent.click(screen.getByTestId('stream-send-open'));
    expect(sectionOpen('send')).toBe(true);
  });

  it('a press on the section’s own row folds it, and what was typed is there when it opens again', async () => {
    hostAnswers({ ok: true });
    renderView(openSocket());
    fireEvent.change(await openComposer(), { target: { value: '{"type":"say"}' } });
    fireEvent.click(screen.getByText('Send message', { selector: 'summary' }));
    expect(sectionOpen('send')).toBe(false);
    expect(screen.queryByTestId('code-editor')).toBeNull();
    fireEvent.click(screen.getByText('Send message', { selector: 'summary' }));
    expect(((await screen.findByTestId('code-editor')) as HTMLTextAreaElement).value).toBe('{"type":"say"}');
  });

  it('the fold is remembered: a socket opened after another finds the section as it was left', async () => {
    hostAnswers({ ok: true });
    const first = renderView(openSocket());
    await openComposer();
    first.unmount();
    renderView(openSocket({ requestId: 'page::44.1' }));
    expect(sectionOpen('send')).toBe(true);
  });

  it('a service worker’s socket has neither: no world of the page holds it', () => {
    hostAnswers({ ok: true });
    renderView(openSocket({ issuedByWorker: 'service-worker' }));
    expect(screen.queryByTestId('stream-send-open')).toBeNull();
    expect(screen.queryByTestId('stream-section-send')).toBeNull();
  });
});

describe('the cursor', () => {
  it('goes to the editor at each press on the button', async () => {
    hostAnswers({ ok: true });
    renderView(openSocket());
    const editor = await openComposer();
    expect(document.activeElement).toBe(editor);
    editor.blur();
    expect(document.activeElement).not.toBe(editor);
    fireEvent.click(screen.getByTestId('stream-send-open'));
    expect(document.activeElement).toBe(editor);
  });

  it('stays where it was when the section is opened by its own row', async () => {
    hostAnswers({ ok: true });
    renderView(openSocket());
    fireEvent.click(screen.getByText('Send message', { selector: 'summary' }));
    expect(document.activeElement).not.toBe(await screen.findByTestId('code-editor'));
  });
});

describe('a socket that stands open with no message listed', () => {
  it('keeps the toolbar and the sections around its sentence, so its first message can be written', async () => {
    hostAnswers({ ok: true });
    const { container } = renderView(openSocket({ messages: [] }));
    expect(screen.getByText('No WebSocket frames exchanged yet.')).toBeTruthy();
    expect(container.querySelector('.dt-stream-toolbar')).toBeTruthy();
    expect(screen.getByTestId('stream-section-message')).toBeTruthy();
    expect(await openComposer()).toBeTruthy();
  });

  it.each([
    ['closed', { phase: 'completed' as const, completedAtMs: 2_000 }],
    ['listed by the plain capture', { har: [{ startedDateTime: '2026-12-11T10:00:00.000Z' }] }],
  ])('draws its sentence alone where it is %s: nothing can be written for it', (_what, over) => {
    hostAnswers({ ok: true });
    const { container } = renderView(openSocket({ messages: [], ...over }));
    expect(container.querySelector('.dt-stream-toolbar')).toBeNull();
    expect(screen.queryByTestId('stream-section-send')).toBeNull();
  });

  it('keeps them on a surface that cannot say what keeps the tab', () => {
    hostAnswers({ ok: true });
    const { container } = render(
      <MessagesView
        lifecycle={openSocket({ messages: [] })}
        har={null}
        source="cdp"
        fires={[]}
        rulesByUid={new Map()}
      />,
    );
    expect(container.querySelector('.dt-stream-toolbar')).toBeTruthy();
    expect(screen.getByTestId('stream-section-send')).toBeTruthy();
  });

  it('draws its sentence alone while Debug mode is off', () => {
    hostAnswers({ ok: true });
    const { container } = renderView(openSocket({ messages: [] }), 'nothing');
    expect(container.querySelector('.dt-stream-toolbar')).toBeNull();
  });
});

describe('a message to the page', () => {
  it('is handed over at the press, with no question', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openSocket());
    fireEvent.change(await openComposer(), { target: { value: '{"type":"tick"}' } });
    fireEvent.change(screen.getByTestId('stream-send-to'), { target: { value: 'page' } });
    fireEvent.click(sendButton());
    expect(send.mock.calls).toEqual([['page::41.2', { to: 'page', text: '{"type":"tick"}' }, false]]);
    expect(screen.queryByText(QUESTION)).toBeNull();
    await sendFree();
    expect((screen.getByTestId('code-editor') as HTMLTextAreaElement).value).toBe('{"type":"tick"}');
  });

  it('is sent by the chord from anywhere in the composer', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openSocket());
    const editor = await openComposer();
    fireEvent.change(editor, { target: { value: 'tick' } });
    fireEvent.change(screen.getByTestId('stream-send-to'), { target: { value: 'page' } });
    // Enter alone is the editor's: a new line.
    fireEvent.keyDown(editor, { key: 'Enter' });
    expect(send).not.toHaveBeenCalled();
    fireEvent.keyDown(editor, { key: 'Enter', metaKey: true });
    expect(send.mock.calls).toEqual([['page::41.2', { to: 'page', text: 'tick' }, false]]);
  });
});

describe('a message to the server', () => {
  it('asks first, and goes with the yes', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openSocket());
    fireEvent.change(await openComposer(), { target: { value: '{"type":"say","by":"John Doe"}' } });
    fireEvent.click(sendButton());
    await screen.findByText(QUESTION);
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(yes());
    expect(send.mock.calls).toEqual([['page::41.2', { to: 'server', text: '{"type":"say","by":"John Doe"}' }, true]]);
    expect(get(ASK_KEY)).toBe(true);
  });

  it('the question’s tick, given with the yes, stops the question: the next press sends at once', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openSocket());
    fireEvent.change(await openComposer(), { target: { value: 'one' } });
    fireEvent.click(sendButton());
    await screen.findByText(QUESTION);
    fireEvent.click(screen.getByRole('checkbox', { name: "Don't show again" }));
    fireEvent.click(yes());
    expect(get(ASK_KEY)).toBe(false);
    await sendFree();
    fireEvent.click(sendButton());
    expect(send.mock.calls).toEqual([
      ['page::41.2', { to: 'server', text: 'one' }, true],
      ['page::41.2', { to: 'server', text: 'one' }, true],
    ]);
  });
});

describe('the bytes of a binary message', () => {
  it('"Binary" stands under the divider of the format’s list, and brings the bytes’ spelling beside it', async () => {
    hostAnswers({ ok: true });
    renderView(openSocket());
    const editor = await openComposer();
    expect(picked('stream-send-format')).toBe('Text');
    expect(screen.queryByTestId('stream-send-binary-encoding')).toBeNull();
    fireEvent.click(screen.getByTestId('stream-send-format'));
    await screen.findByRole('menuitem', { name: 'Binary' });
    const rows = [...document.querySelectorAll('.ant-dropdown-menu > li')].map((row) =>
      row.classList.contains('ant-dropdown-menu-item-divider')
        ? '—'
        : row.getAttribute('data-menu-id')?.split('-').at(-1),
    );
    expect(rows).toEqual(['text', 'json', 'xml', 'html', '—', 'binary']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Binary' }));
    expect(picked('stream-send-format')).toBe('Binary');
    expect(picked('stream-send-binary-encoding')).toBe('Base64');
    expect(editor.placeholder).toBe('Base64 of the binary message, e.g. aGVsbG8=…');
    await pick('stream-send-binary-encoding', 'Hexadecimal');
    expect(editor.placeholder).toBe('Hex of the binary message, e.g. 68656c6c6f…');
    await pick('stream-send-format', 'JSON');
    expect(screen.queryByTestId('stream-send-binary-encoding')).toBeNull();
    expect(editor.placeholder).toBe('Message to send');
  });

  it('is handed to the page as its bytes, whichever way they were spelled, and what was typed stays', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openSocket());
    const editor = await openComposer();
    fireEvent.change(screen.getByTestId('stream-send-to'), { target: { value: 'page' } });
    await pick('stream-send-format', 'Binary');
    fireEvent.change(editor, { target: { value: 'AP8Q\nSm8=' } });
    fireEvent.click(sendButton());
    await sendFree();
    await pick('stream-send-binary-encoding', 'Hexadecimal');
    fireEvent.change(editor, { target: { value: '00ff10 4A6F' } });
    fireEvent.click(sendButton());
    expect(send.mock.calls).toEqual([
      ['page::41.2', { to: 'page', text: 'AP8QSm8=', encoding: 'base64' }, false],
      ['page::41.2', { to: 'page', text: 'AP8QSm8=', encoding: 'base64' }, false],
    ]);
    expect(screen.queryByText(QUESTION)).toBeNull();
    await sendFree();
    expect(editor.value).toBe('00ff10 4A6F');
  });

  it('goes to the server after the question, as a text message does', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openSocket());
    const editor = await openComposer();
    await pick('stream-send-format', 'Binary');
    fireEvent.change(editor, { target: { value: 'AP8QSm8=' } });
    fireEvent.click(sendButton());
    await screen.findByText(QUESTION);
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(yes());
    expect(send.mock.calls).toEqual([['page::41.2', { to: 'server', text: 'AP8QSm8=', encoding: 'base64' }, true]]);
  });

  it('what spells no bytes keeps Send grey and says which spelling it is not, and the chord sends nothing', async () => {
    const send = hostAnswers({ ok: true });
    renderView(openSocket());
    const editor = await openComposer();
    fireEvent.change(screen.getByTestId('stream-send-to'), { target: { value: 'page' } });
    fireEvent.change(editor, { target: { value: '{"type":"tick"}' } });
    expect(why()).toBeNull();
    await pick('stream-send-format', 'Binary');
    expect(sendButton().disabled).toBe(true);
    expect(why()).toBe('Not valid Base64.');
    fireEvent.keyDown(editor, { key: 'Enter', metaKey: true });
    await pick('stream-send-binary-encoding', 'Hexadecimal');
    expect(sendButton().disabled).toBe(true);
    expect(why()).toBe('Not valid hexadecimal.');
    fireEvent.click(sendButton());
    expect(send).not.toHaveBeenCalled();
    fireEvent.change(editor, { target: { value: '4a6f' } });
    expect(sendButton().disabled).toBe(false);
    expect(why()).toBeNull();
    // The same text is a message again once it is read as text.
    fireEvent.change(editor, { target: { value: '{"type":"tick"}' } });
    await pick('stream-send-format', 'Text');
    expect(sendButton().disabled).toBe(false);
  });

  it('a socket that has closed says so before anything of the spelling', async () => {
    hostAnswers({ ok: true });
    const view = renderView(openSocket());
    const editor = await openComposer();
    await pick('stream-send-format', 'Binary');
    fireEvent.change(editor, { target: { value: 'not base64!' } });
    view.rerender(
      <TabDebugStandingContext.Provider value={standing('debug-mode')}>
        <MessagesView
          lifecycle={openSocket({ phase: 'completed', completedAtMs: 2_000 })}
          har={null}
          source="cdp"
          fires={[]}
          rulesByUid={new Map()}
        />
      </TabDebugStandingContext.Provider>,
    );
    expect(sendButton().disabled).toBe(true);
    expect(why()).toBe('This socket has closed.');
  });
});

describe('why Send is grey, or passed nothing on', () => {
  it('a socket that has closed keeps what was typed, with Send grey and the reason beside it', async () => {
    hostAnswers({ ok: true });
    const view = renderView(openSocket());
    fireEvent.change(await openComposer(), { target: { value: 'kept' } });
    view.rerender(
      <TabDebugStandingContext.Provider value={standing('debug-mode')}>
        <MessagesView
          lifecycle={openSocket({ phase: 'completed', completedAtMs: 2_000 })}
          har={null}
          source="cdp"
          fires={[]}
          rulesByUid={new Map()}
        />
      </TabDebugStandingContext.Provider>,
    );
    expect(sendButton().disabled).toBe(true);
    expect(screen.getByTestId('stream-send-why').textContent).toBe('This socket has closed.');
    expect((screen.getByTestId('code-editor') as HTMLTextAreaElement).value).toBe('kept');
  });

  it('a socket that has closed says so with Debug mode off too: turning it on would change nothing', async () => {
    hostAnswers({ ok: true });
    renderView(openSocket({ phase: 'completed', completedAtMs: 2_000 }), 'nothing');
    await openComposer();
    expect(screen.queryByTestId('stream-send-needs-debug')).toBeNull();
    expect(sendButton().disabled).toBe(true);
    expect(why()).toBe('This socket has closed.');
  });

  it('on a surface that cannot say what keeps the tab the composer stands: the host settles it at the press', async () => {
    const send = hostAnswers({ ok: true });
    render(<MessagesView lifecycle={openSocket()} har={null} source="cdp" fires={[]} rulesByUid={new Map()} />);
    fireEvent.change(await openComposer(), { target: { value: 'tick' } });
    expect(screen.queryByTestId('stream-send-needs-debug')).toBeNull();
    fireEvent.change(screen.getByTestId('stream-send-to'), { target: { value: 'page' } });
    fireEvent.click(sendButton());
    expect(send.mock.calls).toEqual([['page::41.2', { to: 'page', text: 'tick' }, false]]);
  });

  it('a host that fails outright is read as a message not sent, and Send stays', async () => {
    registerCapability('sendStreamMessage', async () => {
      throw new Error('the port closed');
    });
    registerCapability('sendRequestAgain', async () => ({ ok: false, reason: 'unavailable' }));
    renderView(openSocket());
    await openComposer();
    fireEvent.change(screen.getByTestId('stream-send-to'), { target: { value: 'page' } });
    fireEvent.click(sendButton());
    await waitFor(() => expect(why()).toBe('This message was not sent.'));
    expect(sendButton().disabled).toBe(false);
  });

  it.each([
    ['still connecting', { phase: 'pending' as const, har: [] }, 'This socket is not open yet.'],
    [
      'let go of by its debugger',
      { unwatchedAtMs: 1_500 },
      'This socket was opened before Debug mode was on. Reload the page to send on it.',
    ],
  ])('a socket %s says so beside a grey Send', async (_what, over, sentence) => {
    hostAnswers({ ok: true });
    renderView(openSocket(over));
    await openComposer();
    expect(sendButton().disabled).toBe(true);
    expect(screen.getByTestId('stream-send-why').textContent).toBe(sentence);
  });

  it.each([
    ['nothing', 'Sending a message needs Debug mode.'],
    ['paused', 'Debug mode is paused on this tab.'],
  ] as const)(
    'with Debug mode %s the section says so in the composer’s place, with the way to it',
    (keeping, sentence) => {
      hostAnswers({ ok: true });
      renderView(openSocket(), keeping);
      fireEvent.click(screen.getByTestId('stream-send-open'));
      const needs = screen.getByTestId('stream-send-needs-debug');
      expect(needs.textContent).toContain(sentence);
      expect(needs.textContent).toContain(`way: ${keeping}`);
      expect(screen.queryByTestId('code-editor')).toBeNull();
    },
  );

  it.each([
    ['socket-not-found', 'The page holds no open socket at this address.'],
    ['several-sockets', 'The page holds more than one open socket at this address.'],
    ['page-refused', 'The page did not take this message.'],
    ['unavailable', 'This message was not sent.'],
  ] as const)('a press the host answers %s says why, and Send stays', async (reason, sentence) => {
    hostAnswers({ ok: false, reason });
    renderView(openSocket());
    await openComposer();
    fireEvent.change(screen.getByTestId('stream-send-to'), { target: { value: 'page' } });
    fireEvent.click(sendButton());
    await waitFor(() => expect(screen.getByTestId('stream-send-why').textContent).toBe(sentence));
    expect(sendButton().disabled).toBe(false);
  });
});

describe('a message handed to the page', () => {
  const handed: StreamMessageCapture = {
    direction: 'receive',
    op: 'injected',
    delivered: '{"type":"tick"}',
    atMs: 2_000,
  };

  it('is listed in italics as handed over from here, with no rule’s dot', () => {
    const { container } = renderView(openSocket({ messageCaptures: [handed] }));
    const row = [...container.querySelectorAll('[role="option"]')].at(-1) as HTMLElement;
    expect(row.querySelector('.dt-ws-data')?.textContent).toBe('{"type":"tick"}');
    expect(row.className).toContain('dt-ws-row--synthetic');
    expect(row.className).toContain('dt-ws-row--recv');
    expect(row.title).toBe(HANDED);
    expect(row.querySelector('.dt-fire-dot')).toBeNull();
  });

  it('says so over its payload once selected', () => {
    const { container } = renderView(openSocket({ messageCaptures: [handed] }));
    fireEvent.click([...container.querySelectorAll('[role="option"]')].at(-1) as HTMLElement);
    expect(container.querySelector('.dt-msg-preview-synthetic-note')?.textContent).toBe(`${HANDED}.`);
  });

  it('handed as bytes is listed as a binary message of their size, and drawn as bytes under the same words', () => {
    const bytes: StreamMessageCapture = { ...handed, delivered: 'AP8QSm8=', deliveredEncoding: 'base64' };
    const { container } = renderView(openSocket({ messageCaptures: [bytes] }));
    const row = [...container.querySelectorAll('[role="option"]')].at(-1) as HTMLElement;
    expect(row.querySelector('.dt-ws-data')?.textContent).toBe('Binary Message');
    expect(row.querySelector('.dt-ws-len')?.textContent).toBe('5 B');
    expect(row.className).toContain('dt-ws-row--synthetic');
    expect(row.title).toBe(HANDED);
    expect(row.querySelector('.dt-fire-dot')).toBeNull();
    fireEvent.click(row);
    expect(container.querySelector('.dt-msg-preview-synthetic-note')?.textContent).toBe(`${HANDED}.`);
    expect(container.querySelector('.dt-msg-preview-binary')).toBeTruthy();
  });

  it('a rule’s injected message keeps its own words and its dot', () => {
    const byRule: StreamMessageCapture = { ...handed, ruleUid: 'ws1' };
    const { container } = renderView(openSocket({ messageCaptures: [byRule] }));
    const row = [...container.querySelectorAll('[role="option"]')].at(-1) as HTMLElement;
    expect(row.title).toBe('Synthetic frame — injected by a rule inside the page; never crossed the wire');
    expect(row.querySelector('.dt-fire-dot')).toBeTruthy();
  });
});
