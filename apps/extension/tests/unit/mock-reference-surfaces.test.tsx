// @vitest-environment jsdom
/**
 * A `{{mock.<key>}}` reference where a request is written: the one read
 * of where each mock stands, and the surfaces that read it — a field's
 * colour, the list's row, a body buffer's dress, and the marks of
 * "unresolved". A mock that is not running waits: it is no miss.
 *
 * And the card the reference opens: it names the mock, says the address
 * or the one thing between the reference and an address, and starts a
 * mock that does not run — at the place this device picked for it, and
 * only where that place answers the person. The card is drawn outside
 * every editor, so it knows the request by what its opener hands it.
 */

import { getHostBridge, type HostBridge, type MockStartAnswer, setHostBridge } from '@openheaders/core/bridge';
import type { ExecutionPlaceRequest, ResolvedExecutionPlace } from '@openheaders/core/execution-place';
import type { MockReferenceState, ReferencedMock } from '@openheaders/core/mock';
import { setHostStorage, wsKeys } from '@openheaders/core/storage';
import type { ExecutionPlaceRole, Mock } from '@openheaders/core/types';
import { withExecutionPlace } from '@openheaders/core/utils';
import type { VariableSuggestion } from '@openheaders/core/variables';
import { mockReferenceFace } from '@openheaders/ui/workbench/components/mock/mock-reference-face';
import {
  useHeldMockRegistry,
  useMockReferenceStates,
  useMockReferences,
} from '@openheaders/ui/workbench/components/mock/mock-references';
import { SuggestionContextProvider, TemplateInput } from '@openheaders/ui/workbench/components/template-input';
import { renderHighlightedHtml, worstRefState } from '@openheaders/ui/workbench/components/template-input/highlight';
import {
  collectRefDecorations,
  toMonacoRefDecorations,
} from '@openheaders/ui/workbench/components/template-input/monaco/monaco-ref-decorations';
import SuggestionRow from '@openheaders/ui/workbench/components/template-input/SuggestionRow';
import { VariablePopoverProvider } from '@openheaders/ui/workbench/components/template-input/VariablePopoverHost';
import type { RunningMocksReading } from '@openheaders/ui/workbench/data/running-mocks-store';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { VariableOffersProvider } from '@openheaders/ui/workbench/offers/VariableOffersContext';
import { type VariableOffers, variableOffersOf } from '@openheaders/ui/workbench/offers/variable-offers';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../helpers/held-acts';
import { createMemoryHostStorage, type MemoryHostStorage } from '../helpers/memory-host-storage';

type MocksPlace = Pick<ResolvedExecutionPlace, 'place' | 'state' | 'target'>;

const HERE: MocksPlace = { place: 'here', state: 'ready', target: null };
const ON_THE_DESKTOP_APP: MocksPlace = {
  place: 'desktop-app',
  state: 'ready',
  target: { backendId: 'backend-desktop' },
};
const NEEDS_THE_DESKTOP_APP: MocksPlace = { place: 'desktop-app', state: 'needs-companion', target: null };
const AT_THE_SERVER: MocksPlace = { place: 'workspace-server', state: 'ready', target: { backendId: 'backend-acme' } };

const h = vi.hoisted(() => ({
  mocks: [] as Mock[],
  reading: { mocks: [], refused: null } as RunningMocksReading,
  reads: 1,
  mocksPlace: { place: 'here', state: 'ready', target: null } as MocksPlace,
  /** What the place reader was asked, in order. */
  asked: [] as ExecutionPlaceRequest[],
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({ useMocks: () => h.mocks }));
vi.mock('@openheaders/ui/workbench/components/mock/use-running-mocks', () => ({
  useRunningMocks: () => h.reading,
  useRunningMocksReads: () => h.reads,
  useRunningMock: () => null,
}));
vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', () => ({
  useExecutionPlace: (request: ExecutionPlaceRequest) => {
    h.asked.push(request);
    return h.mocksPlace;
  },
}));

function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: [],
    routes: [],
    ...overrides,
  };
}

const NOTES = makeMock();
const TASKS = makeMock({ uid: 'mock0002', path: 'mocks/tasks-mock0002', name: 'Tasks', key: 'tasks', port: 8142 });

const runs = (mock: Mock) => ({
  workspaceId: 'ws000001',
  mockUid: mock.uid,
  name: mock.name,
  port: mock.port,
  addresses: ['127.0.0.1', '::1'],
  startedAt: 0,
});

/** The Notes mock runs and Tasks does not, read from the place this surface starts mocks on. */
function notesRuns(): void {
  h.mocks = [NOTES, TASKS];
  h.reading = { mocks: [runs(NOTES)], refused: null };
  h.reads = 1;
  h.mocksPlace = HERE;
}

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

const STARTED: MockStartAnswer = { success: true, port: 8142, addresses: ['127.0.0.1', '::1'] };
const PORT_HELD: MockStartAnswer = {
  success: false,
  reason: 'bind-refused',
  refusal: { reason: 'port-in-use', port: 8142, heldBy: null, code: null },
};

let startAnswer: MockStartAnswer = STARTED;
const call = vi.fn(async (type: string, _payload?: unknown): Promise<unknown> => {
  if (type === 'startMock') return startAnswer;
  if (type === 'listRunningMocks') return { mocks: [] };
  return {};
});

let storage: MemoryHostStorage;
let bridgeBefore: HostBridge | null = null;

beforeEach(() => {
  storage = createMemoryHostStorage();
  setHostStorage(storage);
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
  call.mockClear();
  startAnswer = STARTED;
  h.mocks = [];
  h.reading = { mocks: [], refused: null };
  h.reads = 1;
  h.mocksPlace = HERE;
  h.asked = [];
});

const kinds = (states: ReadonlyMap<string, MockReferenceState>) =>
  Object.fromEntries([...states].map(([key, state]) => [key, state.kind]));

describe('where a mock’s reference stands for a request', () => {
  const read = (place: Parameters<typeof useMockReferenceStates>[1]) =>
    renderHook(() => useMockReferenceStates('ws000001', place)).result.current;

  it('reads the mock that runs with its address and the other as not running', () => {
    notesRuns();
    const { states, registry } = read('here');
    expect(states.get('notes')).toEqual({ kind: 'running', mock: NOTES, address: 'http://127.0.0.1:8141' });
    expect(states.get('tasks')).toEqual({ kind: 'not-running', mock: TASKS });
    expect(registry.standingOf('Notes')).toEqual({ kind: 'running', address: 'http://127.0.0.1:8141' });
    expect(registry.standingOf('tasks')).toEqual({ kind: 'not-running' });
    expect(registry.standingOf('ghost')).toBeNull();
  });

  it('reads every mock as "no place" where no place runs mocks from here', () => {
    notesRuns();
    h.mocksPlace = NEEDS_THE_DESKTOP_APP;
    expect(kinds(read('here').states)).toEqual({ notes: 'no-place', tasks: 'no-place' });
  });

  it('never reads a place that could not be asked, or has not answered yet, as a mock that does not run', () => {
    notesRuns();
    h.reading = { mocks: [], refused: { reason: 'place-unreachable' } };
    expect(kinds(read('here').states)).toEqual({ notes: 'unasked', tasks: 'unasked' });

    h.reading = { mocks: [], refused: null };
    h.reads = 0;
    expect(kinds(read('here').states)).toEqual({ notes: 'unasked', tasks: 'unasked' });
  });

  it('reads a running mock as out of reach for a request set to run on the workspace’s server', () => {
    notesRuns();
    expect(kinds(read('workspace-server').states)).toEqual({ notes: 'unreachable', tasks: 'not-running' });
    h.mocksPlace = ON_THE_DESKTOP_APP;
    expect(kinds(read('workspace-server').states)).toEqual({ notes: 'unreachable', tasks: 'not-running' });
  });

  it('reaches the desktop app’s mock from a request this browser sends, or hands to the app', () => {
    notesRuns();
    h.mocksPlace = ON_THE_DESKTOP_APP;
    expect(read('here').states.get('notes')?.kind).toBe('running');
    expect(read('desktop-app').states.get('notes')?.kind).toBe('running');
  });

  it('never reads a mock as out of reach for fields no one request sends', () => {
    notesRuns();
    expect(read(null).states.get('notes')?.kind).toBe('running');
  });
});

describe('what a mark of "unresolved" reads a request through', () => {
  it('holds every mock of the workspace as waiting, whatever runs, and no other key', () => {
    notesRuns();
    const registry = renderHook(() => useHeldMockRegistry('ws000001')).result.current;
    expect(registry.standingOf('notes')).toEqual({ kind: 'unasked' });
    expect(registry.standingOf('TASKS')).toEqual({ kind: 'unasked' });
    expect(registry.standingOf('ghost')).toBeNull();
  });

  it('is the same registry while mocks start and stop', () => {
    notesRuns();
    const { result, rerender } = renderHook(() => useHeldMockRegistry('ws000001'));
    const first = result.current;
    h.reading = { mocks: [runs(NOTES), runs(TASKS)], refused: null };
    h.reads = 2;
    rerender();
    expect(result.current).toBe(first);
  });
});

const VALUE = '{{mock.notes}}/notes {{mock.tasks}} {{mock.ghost}}';

const token = (container: HTMLElement, inner: string) =>
  container.querySelector<HTMLElement>(`[data-ref="${inner}"]`) ?? document.createElement('span');

describe('a field where a request is written', () => {
  const field = (value: string) =>
    render(
      <VariablePopoverProvider>
        <SuggestionContextProvider value={{}} requestPlace="here">
          <TemplateInput value={value} onChange={vi.fn()} flagUnresolved />
        </SuggestionContextProvider>
      </VariablePopoverProvider>,
    );

  it('colours a mock that runs as resolved, one that does not as waiting, and a key no mock has as unresolved', () => {
    notesRuns();
    const { container } = field(VALUE);
    expect(token(container, 'mock.notes').className).toContain('oh-template-ref-resolved');
    expect(token(container, 'mock.tasks').className).toContain('oh-template-ref-waiting');
    expect(token(container, 'mock.ghost').className).toContain('oh-template-ref-unresolved');
  });

  it('keeps the field’s red dot for a miss alone', () => {
    notesRuns();
    expect(field('{{mock.tasks}}/tasks').container.querySelector('.oh-template-input-unresolved-dot')).toBeNull();
    cleanup();
    expect(field(VALUE).container.querySelector('.oh-template-input-unresolved-dot')).toBeTruthy();
  });

  it('states the request’s place to everything under it', () => {
    notesRuns();
    const { result } = renderHook(() => useMockReferences(), {
      wrapper: ({ children }) => (
        <SuggestionContextProvider value={{}} requestPlace="workspace-server">
          {children}
        </SuggestionContextProvider>
      ),
    });
    expect(result.current?.place).toBe('workspace-server');
    expect(result.current?.states.get('notes')?.kind).toBe('unreachable');
  });
});

const WORKSPACE = 'ws000001';

interface WrittenRequest {
  place?: ExecutionPlaceRole | null;
  /** What the shell hands the cards; left out, a card has every answer. */
  offers?: VariableOffers;
  /** The Path Parameters row of the one `:id` segment. */
  id?: string;
}

/**
 * A field of a request written in a shown workspace. The cards' host
 * stands outside that workspace, as it stands outside every editor: a
 * card knows the request only by what the field's hover hands it.
 */
function requestField(value: string, { place = 'here', offers, id }: WrittenRequest = {}) {
  const tree = () => {
    const page = (
      <VariablePopoverProvider>
        <EditingScopeWorkspaceProvider workspaceId={WORKSPACE}>
          <SuggestionContextProvider value={{}} requestPlace={place}>
            <TemplateInput
              value={value}
              onChange={() => undefined}
              pathParams={id === undefined ? undefined : { rows: [{ key: 'id', value: id }], onValueChange: vi.fn() }}
            />
          </SuggestionContextProvider>
        </EditingScopeWorkspaceProvider>
      </VariablePopoverProvider>
    );
    return offers === undefined ? page : <VariableOffersProvider offers={offers}>{page}</VariableOffersProvider>;
  };
  const view = render(tree());
  return { container: view.container, again: () => view.rerender(tree()) };
}

function hoverMock(container: HTMLElement, inner: string): HTMLElement {
  fireEvent.mouseOver(token(container, inner));
  return screen.getByTestId('oh-mock-reference-popover');
}

const line = () => screen.getByTestId('oh-mock-reference-line').textContent;

describe('the card a mock’s reference opens where a request is written', () => {
  it('names the mock and says the address of one that runs, to copy, with no Start', () => {
    notesRuns();
    const card = hoverMock(requestField(VALUE).container, 'mock.notes');
    expect(card.dataset.state).toBe('running');
    expect(card.textContent).toContain('{{mock.notes}}');
    expect(screen.getByTestId('oh-mock-reference-mock').textContent).toBe('MNotes');
    expect(line()).toBe('http://127.0.0.1:8141');
    expect(card.querySelector('.ant-typography-copy')).toBeTruthy();
    expect(within(card).queryByTestId('mock-start')).toBeNull();
    expect(card.querySelector('[contenteditable="true"]')).toBeNull();
  });

  it('says "Not running." of one that does not, and starts it in the request’s own workspace', async () => {
    notesRuns();
    const card = hoverMock(requestField(VALUE).container, 'mock.tasks');
    expect(card.dataset.state).toBe('not-running');
    expect(screen.getByTestId('oh-mock-reference-mock').textContent).toBe('MTasks');
    expect(line()).toBe('Not running.');
    fireEvent.click(within(card).getByTestId('mock-start'));
    await waitFor(() => expect(call).toHaveBeenCalledWith('startMock', { workspaceId: WORKSPACE, mockUid: TASKS.uid }));
    expect(screen.queryByTestId('oh-mock-reference-failure')).toBeNull();
  });

  it('turns to the address where it stands once the mock runs, its token painted anew under it', () => {
    notesRuns();
    const { container, again } = requestField(VALUE);
    const hovered = token(container, 'mock.tasks');
    const card = hoverMock(container, 'mock.tasks');
    h.reading = { mocks: [runs(NOTES), runs(TASKS)], refused: null };
    h.reads = 2;
    again();
    expect(hovered.isConnected).toBe(false);
    expect(token(container, 'mock.tasks').className).toContain('oh-template-ref-resolved');
    expect(card.isConnected).toBe(true);
    expect(card.dataset.state).toBe('running');
    expect(line()).toBe('http://127.0.0.1:8142');
    expect(within(card).queryByTestId('mock-start')).toBeNull();
  });

  it('sends Start to the place this device picked for the mock, naming it', async () => {
    notesRuns();
    await storage.set(wsKeys(WORKSPACE).executionPlaces, withExecutionPlace(undefined, TASKS.uid, 'desktop-app'));
    h.mocksPlace = ON_THE_DESKTOP_APP;
    const card = hoverMock(requestField(VALUE).container, 'mock.tasks');
    await waitFor(() => expect(h.asked).toContainEqual({ kind: 'mock', preference: 'desktop-app' }));
    fireEvent.click(within(card).getByTestId('mock-start'));
    await waitFor(() =>
      expect(call).toHaveBeenCalledWith('startMock', {
        workspaceId: WORKSPACE,
        mockUid: TASKS.uid,
        executionPlace: { backendId: 'backend-desktop' },
      }),
    );
  });

  it('says what kept a Start from taking in one sentence, and keeps Start', async () => {
    notesRuns();
    startAnswer = PORT_HELD;
    const card = hoverMock(requestField(VALUE).container, 'mock.tasks');
    fireEvent.click(within(card).getByTestId('mock-start'));
    await waitFor(() =>
      expect(screen.getByTestId('oh-mock-reference-failure').textContent).toBe(
        'Port 8142 is in use by another program.',
      ),
    );
    expect(line()).toBe('Not running.');
    expect(within(card).getByTestId('mock-start')).toBeTruthy();
  });

  it('follows the server’s answers where Start goes to the workspace’s server', () => {
    notesRuns();
    h.reading = { mocks: [], refused: null };
    h.mocksPlace = AT_THE_SERVER;
    const refused = hoverMock(
      requestField(VALUE, { offers: variableOffersOf(A_PERSON_WHO_ONLY_READS) }).container,
      'mock.tasks',
    );
    expect(line()).toBe('Not running.');
    expect(within(refused).queryByTestId('mock-start')).toBeNull();
    cleanup();

    const answered = hoverMock(
      requestField(VALUE, { offers: variableOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING) }).container,
      'mock.tasks',
    );
    expect(within(answered).getByTestId('mock-start')).toBeTruthy();
  });

  it('asks nobody’s leave where Start goes to the desktop app', () => {
    notesRuns();
    h.mocksPlace = ON_THE_DESKTOP_APP;
    const card = hoverMock(
      requestField(VALUE, { offers: variableOffersOf(A_PERSON_WHO_ONLY_READS) }).container,
      'mock.tasks',
    );
    expect(within(card).getByTestId('mock-start')).toBeTruthy();
  });

  it('has no Start where no place runs mocks from here, or the place could not be asked', () => {
    notesRuns();
    h.mocksPlace = NEEDS_THE_DESKTOP_APP;
    const noPlace = hoverMock(requestField(VALUE).container, 'mock.tasks');
    expect(line()).toBe('Mocks cannot run here: a mock needs the desktop app.');
    expect(noPlace.querySelector('button')).toBeNull();
    cleanup();

    h.mocksPlace = HERE;
    h.reading = { mocks: [], refused: { reason: 'place-unreachable' } };
    const unasked = hoverMock(requestField(VALUE).container, 'mock.tasks');
    expect(line()).toBe('The desktop app did not answer, so it is not known whether this mock runs. Try again.');
    expect(unasked.querySelector('button')).toBeNull();
  });

  it('says a running mock is out of reach of a request set to run on the workspace’s server', () => {
    notesRuns();
    const card = hoverMock(requestField(VALUE, { place: 'workspace-server' }).container, 'mock.notes');
    expect(card.dataset.state).toBe('unreachable');
    expect(line()).toContain('a request run on a server cannot reach');
    expect(card.querySelector('.ant-typography-copy')).toBeNull();
    expect(card.querySelector('button')).toBeNull();
  });

  it('names no mock for a key none has, and offers none to make', () => {
    notesRuns();
    const card = hoverMock(requestField(VALUE).container, 'mock.ghost');
    expect(card.dataset.state).toBe('no-mock');
    expect(screen.queryByTestId('oh-mock-reference-mock')).toBeNull();
    expect(line()).toBe("No mock has this key. A mock's key is on its Settings tab.");
    expect(card.querySelector('button')).toBeNull();
    expect(card.querySelector('[contenteditable="true"]')).toBeNull();
  });
});

describe('the card of a path parameter, opened from a request’s address', () => {
  it('reads a mock named in the row’s value as the request does', () => {
    notesRuns();
    const { container } = requestField('{{mock.notes}}/notes/:id', { id: '{{mock.tasks}}' });
    fireEvent.mouseOver(container.querySelector('[data-path-param="id"]') ?? container);
    const card = screen.getByTestId('oh-path-param-popover');
    expect(token(card, 'mock.tasks').className).toContain('oh-template-ref-waiting');
  });
});

describe('a field anywhere else', () => {
  it('reads a mock’s reference as out of context: unresolved, whatever runs', () => {
    notesRuns();
    const { container } = render(
      <VariablePopoverProvider>
        <SuggestionContextProvider value={{}}>
          <TemplateInput value={VALUE} onChange={vi.fn()} />
        </SuggestionContextProvider>
      </VariablePopoverProvider>,
    );
    for (const inner of ['mock.notes', 'mock.tasks', 'mock.ghost']) {
      expect(token(container, inner).className).toContain('oh-template-ref-unresolved');
    }
    expect(renderHook(() => useMockReferences()).result.current).toBeNull();
  });

  it('opens a card that says only where a mock’s reference is read, whatever runs', () => {
    notesRuns();
    const { container } = render(
      <VariablePopoverProvider>
        <SuggestionContextProvider value={{}}>
          <TemplateInput value={VALUE} onChange={vi.fn()} />
        </SuggestionContextProvider>
      </VariablePopoverProvider>,
    );
    const card = hoverMock(container, 'mock.notes');
    expect(card.dataset.state).toBe('out-of-context');
    expect(screen.getByTestId('oh-mock-reference-unread').textContent).toBe(
      'Mock references ({{mock.<key>}}) are only valid where a request is written.',
    );
    expect(screen.queryByTestId('oh-mock-reference-mock')).toBeNull();
    expect(card.querySelector('button')).toBeNull();
    expect(card.querySelector('[contenteditable="true"]')).toBeNull();
  });
});

describe('the dress of a reference that waits', () => {
  it('is a class of its own on the line input’s span', () => {
    const html = renderHighlightedHtml('{{mock.tasks}}/tasks', null, () => 'waiting');
    expect(html).toBe(
      '<span class="oh-template-ref oh-template-ref-waiting" data-ref="mock.tasks">{{mock.tasks}}</span>/tasks',
    );
  });

  it('is a class of its own over a body buffer, edged like a resolved one', () => {
    const decorations = toMonacoRefDecorations(
      collectRefDecorations([{ lineNumber: 1, text: '{"base": "{{mock.tasks}}"}' }], null, () => 'waiting'),
    );
    expect(decorations.map((decoration) => decoration.options.inlineClassName)).toEqual([
      'oh-monaco-ref oh-monaco-ref-waiting',
      'oh-monaco-ref-start',
      'oh-monaco-ref-end',
    ]);
  });

  it('gives a value of several references its worst reading: a miss, else a wait', () => {
    expect(worstRefState([])).toBe('resolved');
    expect(worstRefState(['resolved', 'waiting'])).toBe('waiting');
    expect(worstRefState(['waiting', 'unresolved', 'resolved'])).toBe('unresolved');
  });
});

describe('the suggestion list', () => {
  const t = ((key: string) => key) as Parameters<typeof mockReferenceFace>[1];
  const referenced: ReferencedMock = { uid: NOTES.uid, key: NOTES.key, name: NOTES.name };
  const suggestion = (state: MockReferenceState<ReferencedMock>): VariableSuggestion => ({
    reference: 'mock.notes',
    scope: 'mock',
    name: 'notes',
    preview: { kind: 'mock-state', state },
    priority: 100,
  });

  it('says the address of a mock that runs', () => {
    render(
      <SuggestionRow
        suggestion={suggestion({ kind: 'running', mock: referenced, address: 'http://127.0.0.1:8141' })}
      />,
    );
    const row = screen.getByRole('group');
    expect(row.textContent).toBe('Mmock.noteshttp://127.0.0.1:8141');
    expect(row.querySelector('code')?.textContent).toBe('http://127.0.0.1:8141');
  });

  it('says "Not running." of one that does not', () => {
    render(<SuggestionRow suggestion={suggestion({ kind: 'not-running', mock: referenced })} />);
    expect(screen.getByText('Not running.')).toBeTruthy();
    expect(screen.getByRole('group').style.opacity).toBe('1');
  });

  it('says the one thing between the reference and an address, in the words a refused send has', () => {
    expect(mockReferenceFace({ kind: 'not-running', mock: referenced }, t)).toEqual({
      line: 'shared.templateInput.mock.notRunning',
      tone: 'warning',
      act: 'start',
    });
    expect(mockReferenceFace({ kind: 'no-place', mock: referenced }, t).line).toBe('shared.resolutionHint.mockNoPlace');
    expect(mockReferenceFace({ kind: 'unasked', mock: referenced }, t).line).toBe('shared.resolutionHint.mockUnasked');
    expect(mockReferenceFace({ kind: 'unreachable', mock: referenced, address: 'http://127.0.0.1:8141' }, t).line).toBe(
      'shared.resolutionHint.mockUnreachable',
    );
    expect(mockReferenceFace({ kind: 'no-mock' }, t)).toEqual({
      line: 'shared.resolutionHint.unset.mock',
      tone: 'secondary',
      act: null,
    });
  });
});
