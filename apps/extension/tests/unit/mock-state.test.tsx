// @vitest-environment jsdom
/**
 * A mock's State tab: one section a list route — its route as the saved
 * mock names it, how many rows it holds, and the rows as JSON in the
 * read-only viewer; one Clear for the tab under the line that says what
 * it does, both gone where the place takes no Clear from the person;
 * what the tab says of a mock that does not run, of one with no list
 * route, of one whose state the page has not read yet, and of lists
 * that could not be read.
 */

import type { MockListStateWire } from '@openheaders/core/bridge';
import type { Mock, MockRoute } from '@openheaders/core/types';
import type { MockStateReading } from '@openheaders/ui/workbench/data/mock-state-store';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The viewer mounts the code editor, which jsdom cannot host — the tab's
// own job here is which text each list hands it.
vi.mock('@openheaders/ui/workbench/components/shared/TimelineMessageViewer', () => ({
  default: ({ text, defaultFormat, testIdPrefix }: { text: string; defaultFormat: string; testIdPrefix: string }) => (
    <pre data-testid={`${testIdPrefix}-rows-view`} data-format={defaultFormat}>
      {text}
    </pre>
  ),
  useTimelineViewerModes: () => ({
    modeOf: () => ({ format: null, view: 'pretty' }),
    setMode: () => undefined,
    actionsOf: () => ({ current: null }),
  }),
}));

const { default: MockStateTab } = await import('@openheaders/ui/workbench/components/mock/MockStateTab');

const NOTES: MockRoute = { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' };
const TASKS: MockRoute = { uid: 'list0002', kind: 'list', path: '/tasks', seedRows: '[]' };

function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: [],
    routes: [NOTES, TASKS],
    ...overrides,
  };
}

function makeReading(lists: MockListStateWire[] | null, overrides: Partial<MockStateReading> = {}): MockStateReading {
  return { lists, refused: null, ...overrides };
}

const onClear = vi.fn<() => void>();

afterEach(() => {
  cleanup();
  onClear.mockClear();
});

function tree(reading: MockStateReading, running: boolean, mock: Mock, mayClear: boolean) {
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <MockStateTab
          mock={mock}
          running={running}
          reading={reading}
          atServer={false}
          mayClear={mayClear}
          onClear={onClear}
        />
      </App>
    </ConfigProvider>
  );
}

function renderTab(reading: MockStateReading, running = true, mock: Mock = makeMock(), mayClear = true) {
  return render(tree(reading, running, mock, mayClear));
}

describe('the State tab — the lines', () => {
  it('a mock that does not run says it keeps state only while it runs', () => {
    renderTab(makeReading(null), false);
    expect(screen.getByTestId('mock-state-empty').textContent).toContain('A mock keeps state only while it runs.');
    expect(screen.queryByTestId('mock-state')).toBeNull();
  });

  it('a running mock with no list route says so, and offers no Clear', () => {
    renderTab(makeReading([]));
    expect(screen.getByTestId('mock-state-empty').textContent).toContain('This mock has no list route.');
    expect(screen.queryByTestId('mock-state-clear')).toBeNull();
  });

  it('a running mock whose state is not read yet says nothing of it', () => {
    renderTab(makeReading(null));
    expect(screen.queryByTestId('mock-state-empty')).toBeNull();
    expect(screen.queryByTestId('mock-state')).toBeNull();
  });

  it('says so when the lists could not be read, and keeps the rows it holds', () => {
    renderTab(makeReading([{ routeUid: 'list0001', rows: [{ id: 1 }] }], { refused: { reason: 'place-unreachable' } }));
    expect(screen.getByTestId('mock-state-refused').textContent).toBe(
      'The desktop app did not answer; a mock started there may still be running.',
    );
    expect(screen.getByTestId('mock-state-list-list0001')).toBeTruthy();
  });
});

describe('the State tab — the lists', () => {
  it('shows one section a list: its route, how many rows, and the rows as JSON', () => {
    renderTab(
      makeReading([
        { routeUid: 'list0001', rows: [{ id: 1, title: 'Buy milk' }, 'loose'] },
        { routeUid: 'list0002', rows: [{ id: 'a', done: false }] },
      ]),
    );
    const notes = within(screen.getByTestId('mock-state-list-list0001'));
    expect(screen.getByTestId('mock-state-list-list0001').textContent).toContain('LIST');
    expect(screen.getByTestId('mock-state-list-list0001').querySelector('.oh-mock-route-path')?.textContent).toBe(
      '/notes',
    );
    expect(notes.getByTestId('mock-state-rows').textContent).toBe('2 rows');
    const rows = notes.getByTestId('mock-state-rows-view');
    expect(rows.getAttribute('data-format')).toBe('json');
    expect(JSON.parse(rows.textContent ?? '')).toEqual([{ id: 1, title: 'Buy milk' }, 'loose']);

    const tasks = within(screen.getByTestId('mock-state-list-list0002'));
    expect(tasks.getByTestId('mock-state-rows').textContent).toBe('1 row');
    expect(JSON.parse(tasks.getByTestId('mock-state-rows-view').textContent ?? '')).toEqual([{ id: 'a', done: false }]);
  });

  it('an empty list reads as no rows and an empty JSON list', () => {
    renderTab(makeReading([{ routeUid: 'list0001', rows: [] }]));
    const notes = within(screen.getByTestId('mock-state-list-list0001'));
    expect(notes.getByTestId('mock-state-rows').textContent).toBe('0 rows');
    expect(notes.getByTestId('mock-state-rows-view').textContent).toBe('[]');
  });

  it('a list whose route left the saved mock since is said to be no longer in it', () => {
    renderTab(makeReading([{ routeUid: 'list0002', rows: [] }]), true, makeMock({ routes: [NOTES] }));
    const section = screen.getByTestId('mock-state-list-list0002');
    expect(section.textContent).toContain('no longer in the mock');
    expect(section.querySelector('.oh-mock-route-path')).toBeNull();
  });

  it('one Clear for the tab, under the line that says what it does', () => {
    renderTab(
      makeReading([
        { routeUid: 'list0001', rows: [] },
        { routeUid: 'list0002', rows: [] },
      ]),
    );
    expect(screen.getByTestId('mock-state').textContent).toContain('Clear puts every list back to its seed rows.');
    expect(screen.getAllByTestId('mock-state-clear')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('mock-state-clear'));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('where the place takes no Clear from the person, the lists stay with no Clear and no line about one', () => {
    renderTab(makeReading([{ routeUid: 'list0001', rows: [{ id: 1, title: 'Buy milk' }] }]), true, makeMock(), false);
    const notes = within(screen.getByTestId('mock-state-list-list0001'));
    expect(notes.getByTestId('mock-state-rows').textContent).toBe('1 row');
    expect(JSON.parse(notes.getByTestId('mock-state-rows-view').textContent ?? '')).toEqual([
      { id: 1, title: 'Buy milk' },
    ]);
    expect(screen.queryByTestId('mock-state-clear')).toBeNull();
    expect(screen.getByTestId('mock-state').textContent).not.toContain('Clear');
  });
});
