// @vitest-environment jsdom
/**
 * StorageGrid write affordances — the DOM storage grid's add / inline
 * edit / delete plumbing, and the clipped-value edit gate: editing a
 * clipped entry MUST go through the lazy full-value fetch first (saving
 * the preview back would corrupt the value), and a value past the edit
 * ceiling blocks with a note instead of committing.
 */

import { StorageGrid } from '@openheaders/ui/panel/components/storage/StorageGrid';
import type { DomStorageEntry, DomStorageFullValue } from '@openheaders/ui/panel/data/storage/storage-inspector-host';
import { type StorageStore, storageStoreRoster } from '@openheaders/ui/panel/data/storage/storage-stores';
import type { StoredDomEntry } from '@openheaders/ui/panel/data/storage/use-dom-storage-set';
// Side-effect import — a document's Save reads its chord from the settings.
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

const [PAGE, EMBED] = storageStoreRoster([
  { frameId: 0, origin: 'https://app.openheaders.io', url: 'https://app.openheaders.io/', isMainFrame: true },
  {
    frameId: 5,
    origin: 'https://widgets.openheaders.dev',
    url: 'https://widgets.openheaders.dev/embed',
    isMainFrame: false,
    partition: { topLevelSite: 'https://openheaders.io', crossSite: true },
  },
]);

function entry(overrides: Partial<DomStorageEntry> & { key: string }, store: StorageStore = PAGE): StoredDomEntry {
  return { value: '', valueLength: 0, ...overrides, store };
}

interface Handlers {
  onCloseAdd?: () => void;
  onCommit?: (store: StorageStore, originalKey: string | null, key: string, value: string) => Promise<boolean>;
  onRemove?: (store: StorageStore, key: string) => Promise<boolean>;
  fetchFullValue?: (store: StorageStore, key: string) => Promise<DomStorageFullValue | null>;
  onOpenEntry?: (entry: StoredDomEntry) => void;
  isEntryActive?: (entry: StoredDomEntry) => boolean;
  stores?: StorageStore[];
}

function renderGrid(entries: StoredDomEntry[], adding = false, handlers: Handlers = {}) {
  const onCommit = handlers.onCommit ?? vi.fn().mockResolvedValue(true);
  const onRemove = handlers.onRemove ?? vi.fn().mockResolvedValue(true);
  const fetchFullValue = handlers.fetchFullValue ?? vi.fn().mockResolvedValue(null);
  const onCloseAdd = handlers.onCloseAdd ?? vi.fn();
  const onOpenEntry = handlers.onOpenEntry ?? vi.fn();
  render(
    <StorageGrid
      area="local"
      entries={entries}
      stores={handlers.stores ?? [PAGE]}
      adding={adding}
      onCloseAdd={onCloseAdd}
      onCommit={onCommit}
      onRemove={onRemove}
      fetchFullValue={fetchFullValue}
      onOpenEntry={onOpenEntry}
      isEntryActive={handlers.isEntryActive}
    />,
  );
  return { onCommit, onRemove, fetchFullValue, onCloseAdd, onOpenEntry };
}

describe('StorageGrid', () => {
  it('edits an unclipped row inline without a full-value fetch and commits on Enter', async () => {
    const { onCommit, fetchFullValue } = renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })]);

    fireEvent.doubleClick(screen.getByTitle('theme'));
    expect(fetchFullValue).not.toHaveBeenCalled();

    const valueInput = screen.getByLabelText('Entry value') as HTMLInputElement;
    expect(valueInput.value).toBe('dark');
    fireEvent.change(valueInput, { target: { value: 'light' } });
    fireEvent.keyDown(valueInput, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith(PAGE, 'theme', 'theme', 'light');
  });

  it('fetches the full value before editing a clipped row', async () => {
    const fetchFullValue = vi.fn().mockResolvedValue({ value: 'full-value', tooLarge: false });
    renderGrid([entry({ key: 'big', value: 'ful', valueLength: 100, clipped: true })], false, { fetchFullValue });

    fireEvent.doubleClick(screen.getByTitle('big'));
    expect(fetchFullValue).toHaveBeenCalledWith(PAGE, 'big');
    await waitFor(() => {
      expect((screen.getByLabelText('Entry value') as HTMLInputElement).value).toBe('full-value');
    });
  });

  it('blocks the edit with a note when the full value is past the ceiling', async () => {
    const fetchFullValue = vi.fn().mockResolvedValue({ value: null, tooLarge: true });
    const onCommit = vi.fn().mockResolvedValue(true);
    renderGrid([entry({ key: 'huge', value: 'pre', valueLength: 9999999, clipped: true })], false, {
      fetchFullValue,
      onCommit,
    });

    fireEvent.doubleClick(screen.getByTitle('huge'));
    await waitFor(() => {
      expect(screen.getByText(/Too large to edit here/)).toBeTruthy();
    });
    const keyInput = screen.getByLabelText('Entry key') as HTMLInputElement;
    expect(keyInput.disabled).toBe(true);
    fireEvent.keyDown(keyInput, { key: 'Enter' });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits an add row with a null originalKey and closes it on success', async () => {
    const onCommit = vi.fn().mockResolvedValue(true);
    const onCloseAdd = vi.fn();
    renderGrid([], true, { onCommit, onCloseAdd });

    fireEvent.change(screen.getByLabelText('New entry key'), { target: { value: 'token' } });
    const valueInput = screen.getByLabelText('New entry value');
    fireEvent.change(valueInput, { target: { value: 'abc' } });
    fireEvent.keyDown(valueInput, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith(PAGE, null, 'token', 'abc');
    await waitFor(() => {
      expect(onCloseAdd).toHaveBeenCalled();
    });
  });

  it('does not commit an add row without a key', () => {
    const onCommit = vi.fn().mockResolvedValue(true);
    renderGrid([], true, { onCommit });

    const valueInput = screen.getByLabelText('New entry value');
    fireEvent.change(valueInput, { target: { value: 'orphan' } });
    fireEvent.keyDown(valueInput, { key: 'Enter' });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('deletes a row through its action lane', () => {
    const onRemove = vi.fn().mockResolvedValue(true);
    renderGrid([entry({ key: 'a', value: '1', valueLength: 1 })], false, { onRemove });

    fireEvent.click(screen.getByLabelText('Delete a'));
    expect(onRemove).toHaveBeenCalledWith(PAGE, 'a');
  });

  it('opens an entry as an editor tab on a single row click', () => {
    const onOpenEntry = vi.fn();
    renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })], false, { onOpenEntry });

    fireEvent.click(screen.getByTitle('theme'));
    expect(onOpenEntry).toHaveBeenCalledWith(expect.objectContaining({ key: 'theme', store: PAGE }));
  });

  it('keeps the action lane clicks off the open gesture', () => {
    const onOpenEntry = vi.fn();
    const onRemove = vi.fn().mockResolvedValue(true);
    renderGrid([entry({ key: 'a', value: '1', valueLength: 1 })], false, { onOpenEntry, onRemove });

    // Delete first — the Edit click swaps the row for its edit form.
    fireEvent.click(screen.getByLabelText('Delete a'));
    fireEvent.click(screen.getByLabelText('Edit a'));
    expect(onOpenEntry).not.toHaveBeenCalled();
  });

  it('highlights exactly the active editor tab’s row', () => {
    renderGrid(
      [entry({ key: 'open', value: '1', valueLength: 1 }), entry({ key: 'other', value: '2', valueLength: 1 })],
      false,
      { isEntryActive: (row) => row.key === 'open' },
    );

    const rows = screen.getAllByRole('row').filter((r) => r.className.includes('dt-storage-row'));
    expect(rows[0]?.className).toContain('dt-storage-row--active');
    expect(rows[1]?.className).not.toContain('dt-storage-row--active');
  });

  it('commits an edit through the Save button', () => {
    const onCommit = vi.fn().mockResolvedValue(true);
    renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })], false, { onCommit });

    fireEvent.doubleClick(screen.getByTitle('theme'));
    fireEvent.change(screen.getByLabelText('Entry value'), { target: { value: 'light' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    expect(onCommit).toHaveBeenCalledWith(PAGE, 'theme', 'theme', 'light');
  });

  it('commits an edit on the save chord from either input', () => {
    const onCommit = vi.fn().mockResolvedValue(true);
    renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })], false, { onCommit });

    fireEvent.doubleClick(screen.getByTitle('theme'));
    const keyInput = screen.getByLabelText('Entry key');
    fireEvent.change(keyInput, { target: { value: 'theme2' } });
    fireEvent.keyDown(keyInput, { key: 's', ctrlKey: true });
    expect(onCommit).toHaveBeenCalledWith(PAGE, 'theme', 'theme2', 'dark');
  });

  it('keeps Save disabled while clean and re-disables it on revert to the base', () => {
    renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })]);

    fireEvent.doubleClick(screen.getByTitle('theme'));
    const save = screen.getByRole('button', { name: /Save/ }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    const valueInput = screen.getByLabelText('Entry value');
    fireEvent.change(valueInput, { target: { value: 'light' } });
    expect(save.disabled).toBe(false);

    fireEvent.change(valueInput, { target: { value: 'dark' } });
    expect(save.disabled).toBe(true);
  });

  it('closes a clean edit on Enter without a phantom write', () => {
    const onCommit = vi.fn().mockResolvedValue(true);
    renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })], false, { onCommit });

    fireEvent.doubleClick(screen.getByTitle('theme'));
    fireEvent.keyDown(screen.getByLabelText('Entry value'), { key: 'Enter' });
    expect(screen.queryByLabelText('Entry value')).toBeNull();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('undoes and redoes edits in the value input via the owned history chords', () => {
    renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })]);

    fireEvent.doubleClick(screen.getByTitle('theme'));
    const valueInput = screen.getByLabelText('Entry value') as HTMLInputElement;
    fireEvent.change(valueInput, { target: { value: 'light' } });
    expect(valueInput.value).toBe('light');

    fireEvent.keyDown(valueInput, { key: 'z', ctrlKey: true });
    expect(valueInput.value).toBe('dark');

    fireEvent.keyDown(valueInput, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(valueInput.value).toBe('light');

    fireEvent.keyDown(valueInput, { key: 'y', ctrlKey: true });
    expect(valueInput.value).toBe('light');
  });

  it('keeps per-input undo stacks independent between key and value', () => {
    renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })]);

    fireEvent.doubleClick(screen.getByTitle('theme'));
    const keyInput = screen.getByLabelText('Entry key') as HTMLInputElement;
    const valueInput = screen.getByLabelText('Entry value') as HTMLInputElement;
    fireEvent.change(keyInput, { target: { value: 'theme2' } });
    fireEvent.change(valueInput, { target: { value: 'light' } });

    fireEvent.keyDown(keyInput, { key: 'z', ctrlKey: true });
    expect(keyInput.value).toBe('theme');
    expect(valueInput.value).toBe('light');
  });

  it('cancels an edit on Escape without committing', () => {
    const onCommit = vi.fn().mockResolvedValue(true);
    renderGrid([entry({ key: 'k', value: 'v', valueLength: 1 })], false, { onCommit });

    fireEvent.doubleClick(screen.getByTitle('k'));
    const valueInput = screen.getByLabelText('Entry value');
    fireEvent.keyDown(valueInput, { key: 'Escape' });
    expect(screen.queryByLabelText('Entry value')).toBeNull();
    expect(onCommit).not.toHaveBeenCalled();
  });

  describe('a list that joins several stores', () => {
    const JOINED = [
      entry({ key: 'token', value: 'app-token', valueLength: 9 }),
      entry({ key: 'token', value: 'widget-token', valueLength: 12 }, EMBED),
    ];

    it('has no Origin column while one store is listed', () => {
      renderGrid([entry({ key: 'theme', value: 'dark', valueLength: 4 })]);
      expect(screen.queryByRole('columnheader', { name: 'i Origin' })).toBeNull();
    });

    it('says which store each row came from, and marks the one the browser keeps apart', () => {
      renderGrid(JOINED, false, { stores: [PAGE, EMBED] });
      // The head carries its (i) like its neighbours — the glyph leads the cell's name.
      expect(screen.getByRole('columnheader', { name: 'i Origin' })).toBeTruthy();
      const origins = [...document.querySelectorAll('.dt-storage-row .dt-storage-origin')];
      expect(origins.map((cell) => cell.querySelector('.dt-storage-origin-name')?.textContent)).toEqual([
        'https://app.openheaders.io',
        'https://widgets.openheaders.dev',
      ]);
      expect(origins.map((cell) => cell.querySelector('.dt-storage-partition-chip')?.textContent ?? null)).toEqual([
        null,
        'partitioned',
      ]);
    });

    it('keeps two stores’ rows of one key apart: each edits, opens and deletes its own', async () => {
      const onCommit = vi.fn().mockResolvedValue(true);
      const onRemove = vi.fn().mockResolvedValue(true);
      const onOpenEntry = vi.fn();
      renderGrid(JOINED, false, { stores: [PAGE, EMBED], onCommit, onRemove, onOpenEntry });

      const rows = screen.getAllByTitle('token');
      fireEvent.click(rows[1]);
      expect(onOpenEntry).toHaveBeenCalledWith(expect.objectContaining({ key: 'token', store: EMBED }));

      fireEvent.doubleClick(rows[1]);
      // One row is in edit; the other store's row of the same key stays a row.
      expect(screen.getAllByLabelText('Entry value')).toHaveLength(1);
      const valueInput = screen.getByLabelText('Entry value') as HTMLInputElement;
      expect(valueInput.value).toBe('widget-token');
      fireEvent.change(valueInput, { target: { value: 'rotated' } });
      fireEvent.keyDown(valueInput, { key: 'Enter' });
      expect(onCommit).toHaveBeenCalledWith(EMBED, 'token', 'token', 'rotated');

      fireEvent.click(screen.getAllByRole('button', { name: 'Delete token' })[0]);
      expect(onRemove).toHaveBeenCalledWith(PAGE, 'token');
    });

    it('adds a new item to the first listed store unless another is chosen', async () => {
      const onCommit = vi.fn().mockResolvedValue(true);
      renderGrid([], true, { stores: [PAGE, EMBED], onCommit });

      fireEvent.change(screen.getByLabelText('New entry key'), { target: { value: 'k' } });
      fireEvent.keyDown(screen.getByLabelText('New entry key'), { key: 'Enter' });
      expect(onCommit).toHaveBeenLastCalledWith(PAGE, null, 'k', '');

      fireEvent.change(screen.getByLabelText('Origin of the new entry'), { target: { value: EMBED.key } });
      fireEvent.keyDown(screen.getByLabelText('New entry key'), { key: 'Enter' });
      expect(onCommit).toHaveBeenLastCalledWith(EMBED, null, 'k', '');
    });

    it('asks for no origin when one store is listed', () => {
      renderGrid([], true);
      expect(screen.queryByLabelText('Origin of the new entry')).toBeNull();
    });
  });
});
