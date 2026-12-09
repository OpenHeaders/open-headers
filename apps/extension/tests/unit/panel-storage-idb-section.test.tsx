// @vitest-environment jsdom
/**
 * IndexedDbSection affordances — clicking a record row opens it as an
 * editor-tab document (gated on the lossless wire key; a row without
 * one is inert), record deletes stop the click from also opening, and
 * the bulk gestures (store clear, database delete) use the two-step
 * arm/confirm idiom: the first click must never commit.
 */

import { IndexedDbSection } from '@openheaders/ui/panel/components/storage/IndexedDbSection';
import { storageStoreRoster } from '@openheaders/ui/panel/data/storage/storage-stores';
import type { IdbBrowserState, StoredIdbDatabase } from '@openheaders/ui/panel/data/storage/use-idb-browser';
import { buildTextPredicate, DEFAULT_TEXT_MATCH_CONFIG } from '@openheaders/ui/panel/data/text-match';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const filterOf = (text: string) => buildTextPredicate(text, DEFAULT_TEXT_MATCH_CONFIG);

afterEach(() => {
  cleanup();
});

const APP = 'https://app.openheaders.io';
const STORES = storageStoreRoster([
  { frameId: 0, origin: APP, url: `${APP}/`, isMainFrame: true },
  {
    frameId: 8,
    origin: APP,
    url: `${APP}/nested`,
    isMainFrame: false,
    partition: { topLevelSite: 'https://openheaders.io', crossSite: true },
  },
]);
const [PAGE, NESTED] = STORES;
const ONE_STORE = [PAGE];

const DB: StoredIdbDatabase = {
  name: 'oh-app',
  version: 3,
  objectStores: [{ name: 'kv', keyPath: 'id', autoIncrement: false, indexNames: [] }],
  store: PAGE,
};
const OPENED = { store: PAGE, database: 'oh-app', objectStore: 'kv' };

function makeIdb(overrides: Partial<IdbBrowserState> = {}): IdbBrowserState {
  return {
    databases: [DB],
    counts: new Map(),
    unreadable: false,
    selection: null,
    selectStore: vi.fn(),
    closeStore: vi.fn(),
    index: null,
    setIndex: vi.fn(),
    page: 0,
    setPage: vi.fn(),
    recordsPage: null,
    refresh: vi.fn(),
    mutationFailed: false,
    deleteRecord: vi.fn(),
    clearStore: vi.fn(),
    deleteDatabase: vi.fn(),
    clearListed: vi.fn(() => Promise.resolve(true)),
    ...overrides,
  };
}

describe('IndexedDbSection records view', () => {
  const RECORDS_PAGE = {
    records: [
      {
        keyPreview: '"simple"',
        primaryKeyPreview: '"simple"',
        valuePreview: '1',
        primaryKeyWire: '{"s":"simple"}',
      },
      { keyPreview: 'Infinity', primaryKeyPreview: 'Infinity', valuePreview: '2' },
    ],
    truncated: false,
  };

  it('opens a record as an editor document on row click, gated on the wire key', () => {
    const onOpenRecord = vi.fn();
    const idb = makeIdb({ selection: OPENED, recordsPage: RECORDS_PAGE });
    render(<IndexedDbSection idb={idb} stores={ONE_STORE} filter={filterOf('')} onOpenRecord={onOpenRecord} />);

    fireEvent.click(screen.getByTitle('Open this record in the editor'));
    expect(onOpenRecord).toHaveBeenCalledWith({
      database: 'oh-app',
      store: 'kv',
      primaryKeyWire: '{"s":"simple"}',
      keyPreview: '"simple"',
    });

    // The wire-less row is inert — no open request fires.
    onOpenRecord.mockClear();
    fireEvent.click(screen.getByText('Infinity'));
    expect(onOpenRecord).not.toHaveBeenCalled();
  });

  it('shows a delete only on rows carrying a wire key, and deleting never also opens', () => {
    const onOpenRecord = vi.fn();
    const idb = makeIdb({ selection: OPENED, recordsPage: RECORDS_PAGE });
    render(<IndexedDbSection idb={idb} stores={ONE_STORE} filter={filterOf('')} onOpenRecord={onOpenRecord} />);

    expect(screen.queryByLabelText('Delete record Infinity')).toBeNull();
    fireEvent.click(screen.getByLabelText('Delete record "simple"'));
    expect(idb.deleteRecord).toHaveBeenCalledWith('{"s":"simple"}');
    expect(onOpenRecord).not.toHaveBeenCalled();
  });

  it('highlights exactly the active editor tab’s record row', () => {
    const idb = makeIdb({ selection: OPENED, recordsPage: RECORDS_PAGE });
    const isRecordActive = vi.fn(
      (database: string, store: string, wire: string) =>
        database === 'oh-app' && store === 'kv' && wire === '{"s":"simple"}',
    );
    render(
      <IndexedDbSection
        idb={idb}
        stores={ONE_STORE}
        filter={filterOf('')}
        onOpenRecord={vi.fn()}
        isRecordActive={isRecordActive}
      />,
    );

    const rows = screen.getAllByRole('row').filter((r) => r.classList.contains('dt-storage-row'));
    expect(rows[0]?.classList.contains('dt-storage-row--active')).toBe(true);
    expect(rows[1]?.classList.contains('dt-storage-row--active')).toBe(false);
  });
});

describe('IndexedDbSection index cursor selector', () => {
  const INDEXED_DB: StoredIdbDatabase = {
    ...DB,
    objectStores: [{ name: 'kv', keyPath: 'id', autoIncrement: false, indexNames: ['by-user'] }],
  };

  it('offers the store indexes as cursor choices and routes the selection', () => {
    const idb = makeIdb({
      databases: [INDEXED_DB],
      selection: OPENED,
      recordsPage: { records: [], truncated: false },
    });
    render(<IndexedDbSection idb={idb} stores={ONE_STORE} filter={filterOf('')} onOpenRecord={vi.fn()} />);

    const select = screen.getByLabelText('Record cursor');
    fireEvent.change(select, { target: { value: 'by-user' } });
    expect(idb.setIndex).toHaveBeenCalledWith('by-user');
    fireEvent.change(select, { target: { value: '' } });
    expect(idb.setIndex).toHaveBeenCalledWith(null);
  });

  it('renders no cursor selector for a store without indexes', () => {
    const idb = makeIdb({
      selection: OPENED,
      recordsPage: { records: [], truncated: false },
    });
    render(<IndexedDbSection idb={idb} stores={ONE_STORE} filter={filterOf('')} onOpenRecord={vi.fn()} />);
    expect(screen.queryByLabelText('Record cursor')).toBeNull();
  });
});

describe('IndexedDbSection bulk deletes', () => {
  it('clears a store only on the second (armed) click', () => {
    const idb = makeIdb();
    render(<IndexedDbSection idb={idb} stores={ONE_STORE} filter={filterOf('')} onOpenRecord={vi.fn()} />);

    const clear = screen.getByLabelText('Clear store kv');
    fireEvent.click(clear);
    expect(idb.clearStore).not.toHaveBeenCalled();
    fireEvent.click(clear);
    expect(idb.clearStore).toHaveBeenCalledWith(DB, 'kv');
  });

  it('deletes a database only on the second click, and blur disarms', () => {
    const idb = makeIdb();
    render(<IndexedDbSection idb={idb} stores={ONE_STORE} filter={filterOf('')} onOpenRecord={vi.fn()} />);

    const del = screen.getByLabelText('Delete database oh-app');
    fireEvent.click(del);
    expect(idb.deleteDatabase).not.toHaveBeenCalled();

    fireEvent.blur(del);
    fireEvent.click(del);
    expect(idb.deleteDatabase).not.toHaveBeenCalled();

    fireEvent.click(del);
    expect(idb.deleteDatabase).toHaveBeenCalledWith(DB);
  });
});

describe('IndexedDbSection across several stores', () => {
  const NESTED_DB: StoredIdbDatabase = { ...DB, store: NESTED };

  it('says no origin while one store is listed', () => {
    const { container } = render(
      <IndexedDbSection idb={makeIdb()} stores={ONE_STORE} filter={filterOf('')} onOpenRecord={vi.fn()} />,
    );
    expect(container.querySelector('.dt-storage-origin')).toBeNull();
  });

  it('lists two stores’ databases of one name as two rows, each saying its origin, the embedded one marked', () => {
    const idb = makeIdb({ databases: [DB, NESTED_DB] });
    const { container } = render(
      <IndexedDbSection idb={idb} stores={STORES} filter={filterOf('')} onOpenRecord={vi.fn()} />,
    );

    const headers = [...container.querySelectorAll('.dt-storage-idb-db-header')];
    expect(headers.map((h) => h.querySelector('.dt-storage-origin-name')?.textContent)).toEqual([APP, APP]);
    expect(headers.map((h) => h.querySelector('.dt-storage-partition-chip') !== null)).toEqual([false, true]);

    // Each row opens, clears and deletes in its own store.
    fireEvent.click(screen.getAllByTitle('Open oh-app › kv')[1]);
    expect(idb.selectStore).toHaveBeenCalledWith(NESTED.key, 'oh-app', 'kv');
    const del = screen.getAllByLabelText('Delete database oh-app')[1];
    fireEvent.click(del);
    fireEvent.click(del);
    expect(idb.deleteDatabase).toHaveBeenCalledWith(NESTED_DB);
  });

  it('names the opened object store’s origin in the crumb, and reads its shape from its own store’s database', () => {
    const PAGE_INDEXED: StoredIdbDatabase = {
      ...DB,
      objectStores: [{ name: 'kv', keyPath: 'id', autoIncrement: false, indexNames: ['by-user'] }],
    };
    const idb = makeIdb({
      databases: [PAGE_INDEXED, NESTED_DB],
      selection: { store: NESTED, database: 'oh-app', objectStore: 'kv' },
      recordsPage: { records: [], truncated: false },
    });
    const { container } = render(
      <IndexedDbSection idb={idb} stores={STORES} filter={filterOf('')} onOpenRecord={vi.fn()} />,
    );

    const crumb = container.querySelector('.dt-storage-crumb');
    expect(crumb?.querySelector('.dt-storage-origin-name')?.textContent).toBe(APP);
    expect(crumb?.querySelector('.dt-storage-partition-chip')).not.toBeNull();
    // The page's database of the same name has an index; the nested one has none.
    expect(screen.queryByLabelText('Record cursor')).toBeNull();
  });

  it('tells an unreadable set from an empty one', () => {
    render(
      <IndexedDbSection
        idb={makeIdb({ databases: [], unreadable: true })}
        stores={STORES}
        filter={filterOf('')}
        onOpenRecord={vi.fn()}
      />,
    );
    expect(screen.getByText('IndexedDB can’t be read')).toBeDefined();
    cleanup();

    render(
      <IndexedDbSection
        idb={makeIdb({ databases: [] })}
        stores={STORES}
        filter={filterOf('')}
        onOpenRecord={vi.fn()}
      />,
    );
    expect(screen.getByText('No IndexedDB databases for the listed origins.')).toBeDefined();
    cleanup();

    render(
      <IndexedDbSection
        idb={makeIdb({ databases: [] })}
        stores={ONE_STORE}
        filter={filterOf('')}
        onOpenRecord={vi.fn()}
      />,
    );
    expect(screen.getByText('No IndexedDB databases for this origin.')).toBeDefined();
  });
});
