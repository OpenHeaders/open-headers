/**
 * The Storage tool window's key/value grid, with its write affordances:
 * an add row (pinned under the header while adding), inline row editing
 * (double-click or the pencil — key change = rename, committed as
 * write-new-then-remove-old by the hook), and a per-row hover delete.
 * Edit/add rows carry the shared storage Save button (orange ⇔ dirty
 * against the base, grey when clean or reverted) plus the ✕ cancel; a
 * commit lands on the button, Enter, or ⌘S from either input.
 * A single click on a row opens the entry as a full editor-tab document
 * (IDB-record parity); the inline edit stays for quick tweaks.
 *
 * A clipped entry's edit starts with the lazy full-value fetch — saving
 * the 16k preview back would corrupt the value — and blocks with a note
 * when the value is past the host's edit ceiling.
 *
 * The rows may come from several stores: each row keeps the store it
 * was read from, an Origin column says which once there is more than
 * one, and the add row asks which store the new item goes to.
 */

import { CloseOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { saveChord } from '@openheaders/ui/shared/hooks/dom/useSaveKey';
import { buildChordsFromEvent } from '@openheaders/ui/shared/keyboard';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DomStorageArea, DomStorageFullValue } from '../../data/storage/storage-inspector-host';
import type { StorageStore } from '../../data/storage/storage-stores';
import { domEntryRowId, type StoredDomEntry } from '../../data/storage/use-dom-storage-set';
import { walkListSelection } from '../walk-list-selection';
import { DomStorageColumnInfo } from './DomStorageColumnInfo';
import { StorageColumnHeaderCell } from './StorageColumnHeaderCell';
import { StorageDocSaveButton } from './StorageDocSaveButton';
import { DOM_GRID, DOM_ORIGINS_GRID } from './storage-grid-columns';
import { buildStoreOriginLabels, StoreOrigin } from './StoreOrigin';
import { UndoableCellInput } from './UndoableCellInput';
import { useStorageGridColumns } from './use-storage-grid-columns';

function formatLength(chars: number): string {
  if (chars < 1024) return `${chars} chars`;
  return `${(chars / 1024).toFixed(1)}k chars`;
}

// Row copy resolved once per locale — the entry loop reads this object,
// never `t()` (per-row law). The param-bearing arias are lazy formats.
function buildGridRowLabels(t: Translate) {
  return {
    editTitle: t('panel.storage.grid.editTitle'),
    editAria: (key: string) => t('panel.storage.grid.editAria', { key }),
    deleteTitle: t('panel.storage.grid.deleteTitle'),
    deleteAria: (key: string) => t('panel.storage.grid.deleteAria', { key }),
    clipped: (length: string) => t('panel.storage.grid.clipped', { length }),
    origin: buildStoreOriginLabels(t),
  };
}

type EditPhase = 'ready' | 'loading' | 'too-large' | 'fetch-failed';

interface EditState {
  /** The row being edited — its store and its key at the start. */
  rowId: string;
  store: StorageStore;
  originalKey: string;
  /** The base value the draft is diffed against for the dirty state —
   *  a clipped entry's base is the lazily fetched FULL value. */
  originalValue: string;
  key: string;
  value: string;
  phase: EditPhase;
}

/** The Save chord inside the row's inputs — scoped to the field (not
 *  the window) so it can't race a document editor's own Save; stopping
 *  propagation keeps it from reaching the page's keymap. */
function isSaveChord(e: React.KeyboardEvent): boolean {
  const chord = saveChord();
  return chord !== '' && buildChordsFromEvent(e.nativeEvent).includes(chord);
}

interface StorageGridProps {
  /** Which DOM storage area the grid shows — the column popovers'
   *  example write names the matching global. */
  area: DomStorageArea;
  entries: ReadonlyArray<StoredDomEntry>;
  /** The stores the list joins — a new item goes to one of them, the
   *  first unless another is chosen. More than one adds the Origin
   *  column. */
  stores: ReadonlyArray<StorageStore>;
  /** Add-row visibility is owned by the panel (its Add item button opens it). */
  adding: boolean;
  onCloseAdd: () => void;
  onCommit: (store: StorageStore, originalKey: string | null, key: string, value: string) => Promise<boolean>;
  onRemove: (store: StorageStore, key: string) => Promise<boolean>;
  fetchFullValue: (store: StorageStore, key: string) => Promise<DomStorageFullValue | null>;
  /** Open one entry as an editor-tab document (single-click gesture). */
  onOpenEntry?: (entry: StoredDomEntry) => void;
  /** Whether an entry is the ACTIVE editor tab's document — exactly
   *  that row renders highlighted, tracking tab switches. */
  isEntryActive?: (entry: StoredDomEntry) => boolean;
}

export function StorageGrid({
  area,
  entries,
  stores,
  adding,
  onCloseAdd,
  onCommit,
  onRemove,
  fetchFullValue,
  onOpenEntry,
  isEntryActive,
}: StorageGridProps) {
  const t = useT();
  const rowLabels = useMemo(() => buildGridRowLabels(t), [t]);
  const [editing, setEditing] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const showOrigin = stores.length > 1;
  const columns = useStorageGridColumns(showOrigin ? DOM_ORIGINS_GRID : DOM_GRID);
  const head = { key: t('panel.storage.grid.col.key'), origin: t('panel.storage.grid.col.origin') };

  /** Closing an edit/add row unmounts the focused input — park focus
   *  back on the grid so the arrows keep working without a re-click. */
  const focusGrid = (): void => {
    gridRef.current?.focus({ preventScroll: true });
  };

  const startEdit = (entry: StoredDomEntry): void => {
    const row = { rowId: domEntryRowId(entry), store: entry.store, originalKey: entry.key, key: entry.key };
    if (!entry.clipped) {
      setEditing({ ...row, originalValue: entry.value, value: entry.value, phase: 'ready' });
      return;
    }
    setEditing({ ...row, originalValue: '', value: '', phase: 'loading' });
    void fetchFullValue(entry.store, entry.key).then((full) => {
      setEditing((prev) => {
        if (!prev || prev.rowId !== row.rowId || prev.phase !== 'loading') return prev;
        if (full?.value != null) return { ...prev, originalValue: full.value, value: full.value, phase: 'ready' };
        return { ...prev, phase: full?.tooLarge ? 'too-large' : 'fetch-failed' };
      });
    });
  };

  const commitEdit = (): void => {
    if (!editing || editing.phase !== 'ready' || !editing.key || saving) return;
    setSaving(true);
    void onCommit(editing.store, editing.originalKey, editing.key, editing.value)
      .then((ok) => {
        if (ok) {
          setEditing(null);
          focusGrid();
        }
      })
      .finally(() => setSaving(false));
  };

  const cancelEdit = (): void => {
    setEditing(null);
    focusGrid();
  };

  // Keyboard row navigation — the traffic table's template. Selection
  // model: there is no grid-local selection state; an arrow move opens
  // the entry document like a click (`onOpenEntry`) and the row
  // highlight follows through the same active-editor-tab derivation the
  // click rides (`isEntryActive`). An already-open key re-activates its
  // tab idempotently; a new key mints a persistent editor tab —
  // identical to click semantics by design. Enter opens the inline edit
  // (double-click parity). PageUp/PageDown are deliberately absent
  // (`pageRows: null`): the section scroller belongs to the panel shell
  // and these rows aren't pinned-height, so a page size would need live
  // measurement — these grids stay short; revisit if one outgrows arrows.
  // The handler stands down while an edit/add row is mounted and for
  // presses on interactive children (edit-row inputs, row action lanes,
  // header buttons) — Enter/Escape/⌘S/arrows there belong to those
  // controls, and moving the selection under a typing user would tear
  // the edit out from under them.
  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (editing !== null || adding) return;
    if ((e.target as HTMLElement).closest('button, input, select, textarea') !== null) return;
    if (entries.length === 0) return;
    const pos = isEntryActive ? entries.findIndex((en) => isEntryActive(en)) : -1;
    if (e.key === 'Enter') {
      if (pos >= 0) {
        e.preventDefault();
        startEdit(entries[pos]);
      }
      return;
    }
    const next = walkListSelection(entries.length, pos, e.key, null);
    if (next === null) return;
    e.preventDefault();
    if (next !== pos) onOpenEntry?.(entries[next]);
    // Rows aren't windowed here — a plain nearest reveal suffices; the
    // rows' scroll-margin-top keeps the target clear of the sticky
    // column header.
    gridRef.current
      ?.querySelector(`.dt-storage-row[data-entry-index="${next}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };

  return (
    // role="grid" (not table): the rows are interactive — selectable via
    // the arrows with `aria-selected` reporting the active document, and
    // editable in place — which is exactly the grid/table split. The
    // grid itself is the focusable element (rows are plain divs, so a
    // row click focuses it as the nearest focusable ancestor); the
    // active-row highlight is the focus affordance (traffic precedent),
    // no ring on the box.
    <div
      className={`dt-storage-grid${showOrigin ? ' dt-storage-grid--origins' : ''}`}
      role="grid"
      aria-label={t('panel.storage.grid.aria')}
      style={columns.gridStyle}
      ref={gridRef}
      tabIndex={0}
      onKeyDown={handleGridKeyDown}
    >
      <div className="dt-storage-grid-header" role="row">
        <StorageColumnHeaderCell
          label={head.key}
          info={<DomStorageColumnInfo infoKey="key" area={area} />}
          resize={columns.resizeFor('key', head.key)}
        />
        <StorageColumnHeaderCell
          label={t('panel.storage.grid.col.value')}
          info={<DomStorageColumnInfo infoKey="value" area={area} />}
          cellRef={columns.stretchRef}
        />
        {showOrigin && (
          <StorageColumnHeaderCell
            label={head.origin}
            info={<DomStorageColumnInfo infoKey="origin" area={area} />}
            resize={columns.resizeFor('origin', head.origin)}
          />
        )}
      </div>
      {adding && stores.length > 0 && (
        <AddRow
          stores={stores}
          onCancel={() => {
            onCloseAdd();
            focusGrid();
          }}
          onCommit={(store, key, value) =>
            void onCommit(store, null, key, value).then((ok) => {
              if (ok) {
                onCloseAdd();
                focusGrid();
              }
            })
          }
        />
      )}
      {entries.map((e, i) => {
        const rowId = domEntryRowId(e);
        const active = isEntryActive?.(e) ?? false;
        return editing && editing.rowId === rowId ? (
          <EditRow
            key={rowId}
            editing={editing}
            showOrigin={showOrigin}
            saving={saving}
            onChange={setEditing}
            onCommit={commitEdit}
            onCancel={cancelEdit}
          />
        ) : (
          // biome-ignore lint/a11y/noNoninteractiveElementInteractions: grid row doubles as the open affordance
          <div
            className={`dt-storage-row${active ? ' dt-storage-row--active' : ''}`}
            role="row"
            aria-selected={active}
            data-entry-index={i}
            key={rowId}
            onClick={() => onOpenEntry?.(e)}
            onDoubleClick={() => startEdit(e)}
          >
            <span className="dt-storage-key" role="gridcell" title={e.key}>
              {e.key}
            </span>
            <span className="dt-storage-value" role="gridcell" title={e.clipped ? undefined : e.value}>
              {e.value}
              {e.clipped && (
                <span className="dt-storage-clip-note"> … {rowLabels.clipped(formatLength(e.valueLength))}</span>
              )}
            </span>
            {showOrigin && <StoreOrigin store={e.store} labels={rowLabels.origin} role="gridcell" />}
            <span className="dt-storage-row-actions">
              <button
                type="button"
                className="dt-storage-action"
                data-hover-name={rowLabels.editTitle}
                aria-label={rowLabels.editAria(e.key)}
                onClick={(ev) => {
                  ev.stopPropagation();
                  startEdit(e);
                }}
              >
                <EditOutlined />
              </button>
              <button
                type="button"
                className="dt-storage-action"
                data-hover-name={rowLabels.deleteTitle}
                aria-label={rowLabels.deleteAria(e.key)}
                onClick={(ev) => {
                  ev.stopPropagation();
                  void onRemove(e.store, e.key);
                }}
              >
                <DeleteOutlined />
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

interface AddRowProps {
  stores: ReadonlyArray<StorageStore>;
  onCancel: () => void;
  onCommit: (store: StorageStore, key: string, value: string) => void;
}

function AddRow({ stores, onCancel, onCommit }: AddRowProps) {
  const t = useT();
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [storeKey, setStoreKey] = useState(stores[0].key);
  const store = stores.find((entry) => entry.key === storeKey) ?? stores[0];
  const keyRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    keyRef.current?.focus();
  }, []);

  const savable = key.length > 0;
  const dirty = key.length > 0 || value.length > 0;
  const commit = (): void => {
    if (savable) onCommit(store, key, value);
  };
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') onCancel();
    if (isSaveChord(e)) {
      e.preventDefault();
      e.stopPropagation();
      commit();
    }
  };

  return (
    <div className="dt-storage-row dt-storage-row--editing" role="row">
      <UndoableCellInput
        inputRef={keyRef}
        placeholder={t('panel.storage.grid.keyPlaceholder')}
        aria-label={t('panel.storage.grid.newKeyAria')}
        value={key}
        onValueChange={setKey}
        onKeyDown={onKeyDown}
      />
      <UndoableCellInput
        placeholder={t('panel.storage.grid.valuePlaceholder')}
        aria-label={t('panel.storage.grid.newValueAria')}
        value={value}
        onValueChange={setValue}
        onKeyDown={onKeyDown}
      />
      {stores.length > 1 && (
        <select
          className="dt-storage-origin-select"
          aria-label={t('panel.storage.grid.newOriginAria')}
          value={store.key}
          onChange={(e) => setStoreKey(e.target.value)}
        >
          {stores.map((entry) => (
            <option key={entry.key} value={entry.key}>
              {entry.partitioned ? `${entry.label} · ${t('panel.storage.partitionedChip')}` : entry.label}
            </option>
          ))}
        </select>
      )}
      <span className="dt-storage-row-actions dt-storage-row-actions--pinned">
        <StorageDocSaveButton
          savable={savable}
          saving={false}
          dirty={dirty}
          saveHint={t('panel.storage.grid.addSaveHint')}
          blockedHint={t('panel.storage.grid.emptyKeyHint')}
          isActiveDocument={false}
          onSave={commit}
        />
        <button
          type="button"
          className="dt-storage-action"
          data-hover-name={t('panel.storage.grid.cancelTitle')}
          aria-label={t('panel.storage.grid.cancelAddAria')}
          onClick={onCancel}
        >
          <CloseOutlined />
        </button>
      </span>
    </div>
  );
}

interface EditRowProps {
  editing: EditState;
  /** The grid has an Origin column — the row keeps its cell. */
  showOrigin: boolean;
  saving: boolean;
  onChange: (next: EditState) => void;
  onCommit: () => void;
  onCancel: () => void;
}

function EditRow({ editing, showOrigin, saving, onChange, onCommit, onCancel }: EditRowProps) {
  const t = useT();
  const rowLabels = useMemo(() => buildGridRowLabels(t), [t]);
  // Focus the key input on mount (AddRow parity) — an edit opened from
  // the keyboard (Enter on the active row) must be typable immediately,
  // and Escape must land in the input to cancel.
  const keyRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    keyRef.current?.focus();
  }, []);

  const busy = editing.phase === 'loading';
  const blocked = editing.phase === 'too-large' || editing.phase === 'fetch-failed';
  const dirty =
    editing.phase === 'ready' && (editing.key !== editing.originalKey || editing.value !== editing.originalValue);
  const savable = dirty && editing.key.length > 0;
  const onKeyDown = (e: React.KeyboardEvent): void => {
    // Enter on a clean draft just closes the edit — there is nothing
    // to write, and re-committing the base would be a phantom write.
    if (e.key === 'Enter') {
      if (savable) onCommit();
      else if (!dirty) onCancel();
    }
    if (e.key === 'Escape') onCancel();
    if (isSaveChord(e)) {
      e.preventDefault();
      e.stopPropagation();
      if (savable) onCommit();
    }
  };

  return (
    <div className="dt-storage-row dt-storage-row--editing" role="row">
      <UndoableCellInput
        inputRef={keyRef}
        aria-label={t('panel.storage.grid.keyAria')}
        value={editing.key}
        disabled={busy || blocked}
        onValueChange={(key) => onChange({ ...editing, key })}
        onKeyDown={onKeyDown}
      />
      {blocked ? (
        <span className="dt-storage-edit-note">
          {editing.phase === 'too-large' ? t('panel.storage.grid.tooLarge') : t('panel.storage.grid.fetchFailed')}
        </span>
      ) : (
        // Keyed by phase so the clipped-entry input remounts once the
        // full value lands — its undo history seeds from the real base,
        // not the loading placeholder.
        <UndoableCellInput
          key={editing.phase}
          aria-label={t('panel.storage.grid.valueAria')}
          value={busy ? t('panel.storage.grid.loadingFullValue') : editing.value}
          disabled={busy}
          onValueChange={(value) => onChange({ ...editing, value })}
          onKeyDown={onKeyDown}
        />
      )}
      {showOrigin && <StoreOrigin store={editing.store} labels={rowLabels.origin} role="gridcell" />}
      <span className="dt-storage-row-actions dt-storage-row-actions--pinned">
        <StorageDocSaveButton
          savable={savable && !saving}
          saving={saving}
          dirty={dirty}
          saveHint={t('panel.storage.grid.editSaveHint')}
          blockedHint={t('panel.storage.grid.emptyKeyHint')}
          isActiveDocument={false}
          onSave={onCommit}
        />
        <button
          type="button"
          className="dt-storage-action"
          data-hover-name={t('panel.storage.grid.cancelTitle')}
          aria-label={t('panel.storage.grid.cancelEditAria')}
          onClick={onCancel}
        >
          <CloseOutlined />
        </button>
      </span>
    </div>
  );
}
