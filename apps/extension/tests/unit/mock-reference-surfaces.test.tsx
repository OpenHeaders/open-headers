// @vitest-environment jsdom
/**
 * A `{{mock.<key>}}` reference where a request is written: the one read
 * of where each mock stands, and the surfaces that read it — a field's
 * colour, the list's row, a body buffer's dress, and the marks of
 * "unresolved". A mock that is not running waits: it is no miss.
 */

import type { ExecutionPlaceResolution } from '@openheaders/core/execution-place';
import type { MockReferenceState, ReferencedMock } from '@openheaders/core/mock';
import type { Mock } from '@openheaders/core/types';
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
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

type MocksPlace = Pick<ExecutionPlaceResolution, 'place' | 'state'>;

const HERE: MocksPlace = { place: 'here', state: 'ready' };
const ON_THE_DESKTOP_APP: MocksPlace = { place: 'desktop-app', state: 'ready' };
const NEEDS_THE_DESKTOP_APP: MocksPlace = { place: 'desktop-app', state: 'needs-companion' };

const h = vi.hoisted(() => ({
  mocks: [] as Mock[],
  reading: { mocks: [], refused: null } as RunningMocksReading,
  reads: 1,
  mocksPlace: { place: 'here', state: 'ready' } as MocksPlace,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({ useMocks: () => h.mocks }));
vi.mock('@openheaders/ui/workbench/components/mock/use-running-mocks', () => ({
  useRunningMocks: () => h.reading,
  useRunningMocksReads: () => h.reads,
}));
vi.mock('@openheaders/ui/workbench/execution-place/useExecutionPlace', () => ({
  useExecutionPlace: () => h.mocksPlace,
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

afterEach(() => {
  cleanup();
  h.mocks = [];
  h.reading = { mocks: [], refused: null };
  h.reads = 1;
  h.mocksPlace = HERE;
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
    });
    expect(mockReferenceFace({ kind: 'no-place', mock: referenced }, t).line).toBe('shared.resolutionHint.mockNoPlace');
    expect(mockReferenceFace({ kind: 'unasked', mock: referenced }, t).line).toBe('shared.resolutionHint.mockUnasked');
    expect(mockReferenceFace({ kind: 'unreachable', mock: referenced, address: 'http://127.0.0.1:8141' }, t).line).toBe(
      'shared.resolutionHint.mockUnreachable',
    );
    expect(mockReferenceFace({ kind: 'no-mock' }, t)).toEqual({
      line: 'shared.resolutionHint.unset.mock',
      tone: 'secondary',
    });
  });
});
