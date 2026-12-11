/**
 * EditableGridTable — generic three-column (Key / Value / Description)
 * editable grid. Powers every "list of named rows" table in the
 * request editor (Params, Headers, form-data body, x-www-form-urlencoded
 * body). Features shared across all of them:
 *
 *   • Sticky header row with a right-aligned `Bulk Edit` toggle and a
 *     `⋯` overflow menu that hides / shows the Value + Description
 *     columns. Key is always visible.
 *   • Bulk-edit mode: swaps the table for a plain `<textarea>` using
 *     caller-supplied `serialize` / `parse` hooks. Disabled entries
 *     survive the round-trip (convention: `//` prefix marks disabled,
 *     ` # note` suffix carries description).
 *   • Per-row drag handle + delete button, both hover-revealed on the
 *     row. Enable checkbox, text inputs for Key + Description.
 *   • Persistent empty "ghost" row that materializes on first keystroke
 *     and a fresh ghost appears below.
 *   • Sortable user rows via @dnd-kit (ghost row is drag-disabled).
 *   • `lockedKeys` — a table whose row set another field owns (the
 *     URL's path parameters): read-only keys, no ghost, no drag, no
 *     delete; the same shell, one switch.
 *   • Optional read-only "suggestion" rows rendered above user rows —
 *     used by Headers to surface browser-managed auto-generated entries
 *     with a toggleable checkbox + info-icon tooltip.
 *
 * What varies across tables:
 *
 *   • Row shape. Params/Headers use the flat `{key, value, description}`
 *     shape; form-data body parts have a `kind` discriminant. The
 *     component is generic over `Row` with an `adapter` that projects
 *     `{id, enabled, key, description}` and exposes immutable setters
 *     + a `makeEmpty` / `isEmpty` pair for the ghost-row logic.
 *   • Value cell. `renderValueCell(row, update)` lets the caller own
 *     the rendering — Params/Headers render a plain `<Input>`;
 *     form-data renders a per-row Text/File selector that swaps
 *     between a text input and a file picker.
 *   • Bulk-edit payload. Text-only tables (Params, Headers,
 *     x-www-form-urlencoded) pass `bulkEdit`; multipart form-data
 *     doesn't (file references don't round-trip through text).
 *
 * Contracts live in `editable-grid-types.ts` (re-exported here for
 * callers); the row component in `SortableEditableRow.tsx`; shared
 * presentation in `editable-grid-styles.ts`. Every size it draws at is
 * read from the editor's size step (`editor-sizes`).
 */

import { EditOutlined, InfoCircleOutlined, MoreOutlined } from '@ant-design/icons';
import type { DragEndEvent } from '@dnd-kit/core';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Button, Checkbox, Input, Popover, Tooltip, theme } from 'antd';
import type React from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { GoToIcon } from '@openheaders/ui/shared/icons';
import { type InfoPopoverContent, InfoTrigger } from '@openheaders/ui/shared/info-popover';
import { useEditorSizes } from '../editor-sizes';
import type { GripResizeXEvent } from '../template-input';
import {
  cellFont,
  DEFAULT_COLUMN_WIDTH,
  gridLine,
  gridLineColor,
  headerLabelStyle,
  RESIZE_DRAG_MIN_WIDTH,
  RESIZE_MIN_WIDTH,
} from './editable-grid-styles';
import type { EditableGridTableProps } from './editable-grid-types';
import { GridValueField } from './GridValueField';
import { SortableEditableRow } from './SortableEditableRow';
import { GRID_COL_RESIZER_CLASS, type ResizableColumn, useGridColumnResize } from './use-grid-column-resize';

export type {
  BulkEditConfig,
  EditableGridTableProps,
  EditableRowAdapter,
  KeyValueRowConflictBridge,
  SuggestionRow,
} from './editable-grid-types';

/** A header's words, closed by its `(i)` when the column has one — the
 *  editor tabs' anatomy: the glyph hover-revealed, its slot laid out
 *  at rest, the popover on its click. The cell is the hover host; a
 *  host sizes its fixed tracks for the slot so no header ellipsizes. */
function headerText(label: string, info: InfoPopoverContent | undefined): React.ReactNode {
  if (!info) return label;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0, maxWidth: '100%' }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      <InfoTrigger className="oh-info-trigger--hover oh-info-trigger--trailing" content={info} />
    </span>
  );
}

export function EditableGridTable<Row>({
  rows,
  onChange,
  adapter,
  renderValueCell,
  renderKeyCell,
  renderDescriptionCell,
  auxColumns,
  keyPlaceholder,
  headerLabels,
  headerInfo,
  hideEnabled = false,
  lockedKeys = false,
  suggestionRows = [],
  bulkEdit,
  columnWidths,
  rowPath,
  conflictBridge,
}: EditableGridTableProps<Row>): React.ReactElement {
  const { token } = theme.useToken();
  const t = useT();
  const sizes = useEditorSizes();
  const cellText = cellFont(sizes);
  const headerLabel = headerLabelStyle(sizes);
  const band = sizes.bandPadding;
  const effectiveKeyPlaceholder = keyPlaceholder ?? t('workbench.editors.grid.key');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [showValueColumn, setShowValueColumn] = useState(true);
  const [showDescriptionColumn, setShowDescriptionColumn] = useState(true);
  const [optionsOpen, setOptionsOpen] = useState(false);
  // Read-only suggestion values expand to full wrapped text on click
  // (e.g. the long User-Agent) — keyed by suggestion key.
  const [expandedSuggestionKeys, setExpandedSuggestionKeys] = useState<ReadonlySet<string>>(new Set());
  const toggleSuggestionExpanded = useCallback((key: string) => {
    setExpandedSuggestionKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  // Reveal state for masked editable suggestion values (the auth row's
  // credential) — the eye button at the value cell's right edge.
  const [revealedSuggestionKeys, setRevealedSuggestionKeys] = useState<ReadonlySet<string>>(new Set());
  const toggleSuggestionRevealed = useCallback((key: string) => {
    setRevealedSuggestionKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  // Auxiliary fixed-width tracks split by placement — `after-key` rides
  // the always-visible Key column; `after-value` follows Value's
  // visibility (see `AuxColumn`).
  const auxAfterKey = useMemo(() => (auxColumns ?? []).filter((c) => c.position === 'after-key'), [auxColumns]);
  const auxAfterValue = useMemo(() => (auxColumns ?? []).filter((c) => c.position === 'after-value'), [auxColumns]);

  // Draggable column widths + full-height dividers — the whole concern
  // lives in this hook; we just attach its container/header refs, read px
  // overrides into the grid template, and render the dividers it reports.
  const resize = useGridColumnResize({
    showValueColumn,
    showDescriptionColumn,
    hideEnabled,
    minWidth: RESIZE_MIN_WIDTH,
    dragMinWidth: RESIZE_DRAG_MIN_WIDTH,
  });
  // 2D corner grip on editable suggestion values: the X axis moves the
  // Value column's boundary (same override the header divider drags).
  const { resizeColumnBy } = resize;
  const handleValueGripResizeX = useCallback(
    (e: GripResizeXEvent) => resizeColumnBy('value', e),
    [resizeColumnBy],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Compute grid template from visibility + caller widths + user resize
  // overrides. A non-last column with a drag override becomes a fixed px
  // track; everything else keeps its flex track so the last column
  // absorbs the remaining width.
  const gridTemplate = useMemo(() => {
    const trackFor = (col: ResizableColumn) => {
      const px = resize.columnPxWidth(col);
      return px != null ? `${px}px` : (columnWidths?.[col] ?? DEFAULT_COLUMN_WIDTH);
    };
    const parts: string[] = ['20px'];
    if (!hideEnabled) parts.push('28px');
    parts.push(trackFor('key'));
    for (const aux of auxAfterKey) parts.push(aux.width);
    if (showValueColumn) {
      parts.push(trackFor('value'));
      for (const aux of auxAfterValue) parts.push(aux.width);
    }
    if (showDescriptionColumn) parts.push(trackFor('description'));
    parts.push('32px');
    return parts.join(' ');
  }, [hideEnabled, showValueColumn, showDescriptionColumn, columnWidths, resize.columnPxWidth, auxAfterKey, auxAfterValue]);

  // Persistent empty ghost row: materializes as soon as the user types
  // into any cell and a fresh ghost appears below. A locked-key table
  // adds no rows here, so it has no ghost.
  const effectiveRows = useMemo(() => {
    if (lockedKeys) return rows;
    const last = rows[rows.length - 1];
    if (!last || !adapter.isEmpty(last)) {
      return [...rows, adapter.makeEmpty()];
    }
    return rows;
  }, [rows, adapter, lockedKeys]);

  const commit = useCallback(
    (next: Row[]) => {
      const tail = next[next.length - 1];
      const tidy = tail && adapter.isEmpty(tail) ? next.slice(0, -1) : next;
      onChange(tidy);
    },
    [adapter, onChange],
  );

  const updateRow = useCallback(
    (id: string, next: Row) => {
      commit(effectiveRows.map((r) => (adapter.getId(r) === id ? next : r)));
    },
    [adapter, commit, effectiveRows],
  );

  const removeRow = useCallback(
    (id: string) => {
      commit(effectiveRows.filter((r) => adapter.getId(r) !== id));
    },
    [adapter, commit, effectiveRows],
  );

  // ── Select-all (header checkbox) ────────────────────────────────
  // A single hover-revealed checkbox in the enabled-column header
  // toggles `enabled` across every materialized row at once. Binary
  // by design — checked only when all rows are on, empty in every
  // other case (no indeterminate dash); clicking an empty box enables
  // all, clicking a full box disables all. The trailing ghost row is
  // excluded from the count + toggle.
  const toggleableRows = useMemo(() => rows.filter((r) => !adapter.isEmpty(r)), [rows, adapter]);
  const allEnabled = toggleableRows.length > 0 && toggleableRows.every((r) => adapter.getEnabled(r));
  const toggleAll = useCallback(
    (checked: boolean) => {
      onChange(rows.map((r) => (adapter.isEmpty(r) ? r : adapter.setEnabled(r, checked))));
    },
    [adapter, onChange, rows],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = effectiveRows.findIndex((r) => adapter.getId(r) === String(active.id));
      const newIndex = effectiveRows.findIndex((r) => adapter.getId(r) === String(over.id));
      if (oldIndex < 0 || newIndex < 0) return;
      commit(arrayMove(effectiveRows, oldIndex, newIndex));
    },
    [adapter, commit, effectiveRows],
  );

  const enterBulk = () => {
    if (!bulkEdit) return;
    setBulkText(bulkEdit.serialize(rows));
    setBulkMode(true);
  };
  const exitBulk = () => {
    if (!bulkEdit) return;
    onChange(bulkEdit.parse(bulkText));
    setBulkMode(false);
  };

  const rowIds = effectiveRows.map((r) => adapter.getId(r));

  // ── Header cell sequence (keeps the grid template in sync) ──────

  // Table-level actions live in the `⋯` overflow menu, not as inline
  // header buttons: the grid's trailing column is only ~32px wide (it
  // aligns with the per-row delete button), so a visible "Bulk Edit"
  // button would overflow it and collide with the rightmost column
  // label once the columns flex narrow.
  // Column toggles are full-row hoverable items: the row is the click
  // target (the AntD Checkbox is a non-interactive indicator via
  // `pointer-events: none`) so clicking anywhere on the row flips it and
  // the whole row highlights on hover.
  const toggleColumnItem = (label: string, checked: boolean, toggle: () => void) => (
    <div
      className="editable-grid-menu-item"
      role="checkbox"
      aria-checked={checked}
      tabIndex={0}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      }}
    >
      <Checkbox checked={checked} style={{ pointerEvents: 'none' }} />
      <span>{label}</span>
    </div>
  );

  const optionsPopoverContent = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 160 }}>
      <div style={{ fontSize: 11, color: token.colorTextSecondary, fontWeight: 500, padding: '2px 8px' }}>
        {t('workbench.editors.grid.showColumns')}
      </div>
      {toggleColumnItem(headerLabels?.value ?? t('workbench.editors.grid.value'), showValueColumn, () =>
        setShowValueColumn((v) => !v),
      )}
      {toggleColumnItem(t('workbench.editors.grid.description'), showDescriptionColumn, () =>
        setShowDescriptionColumn((v) => !v),
      )}
    </div>
  );

  const trailingActionsCell = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
      <Popover
        content={optionsPopoverContent}
        trigger="click"
        placement="bottomRight"
        open={optionsOpen}
        onOpenChange={setOptionsOpen}
      >
        <Button
          size="small"
          type="text"
          icon={<MoreOutlined />}
          aria-label={t('workbench.editors.grid.tableOptions')}
          style={{ color: token.colorTextTertiary }}
        />
      </Popover>
    </div>
  );

  // The Bulk/Key-Value toggle sits right-aligned inside the LAST visible
  // column's header cell — discoverable at a glance (the `⋯` menu only
  // keeps the column toggles). It can't live in the trailing 32px track:
  // each row is its own grid, so a content-sized trailing track would
  // misalign the header against the rows.
  const lastVisibleColumn: ResizableColumn = showDescriptionColumn ? 'description' : showValueColumn ? 'value' : 'key';
  const bulkToggleButton = bulkEdit ? (
    <Button
      size="small"
      type="text"
      icon={<EditOutlined />}
      onClick={() => (bulkMode ? exitBulk() : enterBulk())}
      style={{
        fontSize: sizes.headerActionText,
        height: sizes.headerAction,
        padding: '0 6px',
        color: token.colorTextSecondary,
        flexShrink: 0,
      }}
    >
      {bulkMode ? t('workbench.editors.grid.keyValue') : t('workbench.editors.grid.bulk')}
    </Button>
  ) : null;

  // Header label cell. The resize handle isn't here — it's a full-height
  // overlay (rendered below) positioned at this cell's right edge — but
  // we register the cell ref so the overlay can read that edge and a drag
  // can measure the column's start width.
  const renderHeaderLabel = (col: ResizableColumn, label: string, withBorder: boolean) => (
    <span
      ref={resize.registerHeaderRef(col)}
      className={headerInfo?.[col] ? 'oh-info-hover-host' : undefined}
      style={{
        ...headerLabel,
        // Bordered cells stretch to the header strip so the divider
        // spans its full height — the centered default would shrink an
        // empty or short cell's border to a floating tick.
        ...(withBorder ? { borderLeft: gridLine(token), alignSelf: 'stretch' } : null),
        ...(col === lastVisibleColumn && bulkToggleButton
          ? {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: `${sizes.headerActionPadding}px 4px ${sizes.headerActionPadding}px 10px`,
            }
          : null),
      }}
    >
      {col === lastVisibleColumn && bulkToggleButton ? (
        <>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {headerText(label, headerInfo?.[col])}
          </span>
          {bulkToggleButton}
        </>
      ) : (
        headerText(label, headerInfo?.[col])
      )}
    </span>
  );

  return (
    <div
      ref={resize.containerRef}
      style={{
        position: 'relative',
        border: gridLine(token),
        borderRadius: 4,
        overflow: 'visible',
      }}
    >
      {/* Full-height draggable column dividers — grabbable from any row,
        not just the header. The drag rewrites the shared grid template so
        every row reflows together; double-click resets the column to its
        flex default. */}
      {!bulkMode &&
        resize.dividers.map(({ col, x }) => (
          // biome-ignore lint/a11y/noStaticElementInteractions: pointer-drag-only resize affordance
          <span
            key={col}
            className={GRID_COL_RESIZER_CLASS}
            role="separator"
            aria-orientation="vertical"
            aria-label={t('workbench.editors.grid.resizeColumnAria', { column: col })}
            style={{ left: x - 4 }}
            onPointerDown={(e) => resize.beginResize(e, col)}
            onDoubleClick={() => resize.resetColumn(col)}
          />
        ))}
      {/* Header row — sticky to the parent scroll container. */}
      <div
        className="editable-grid-header"
        style={{
          display: 'grid',
          gridTemplateColumns: gridTemplate,
          alignItems: 'center',
          // Opaque sticky header: composite the alpha header tint over the
          // panel background so scrolled rows can't bleed through it.
          // `colorFillAlter` alone is semi-transparent and lets content
          // show through as the rows pass behind.
          background: `linear-gradient(${token.colorFillAlter}, ${token.colorFillAlter}), ${token.colorBgContainer}`,
          borderBottom: gridLine(token),
          fontSize: sizes.cellText,
          fontWeight: 500,
          color: token.colorTextSecondary,
          position: 'sticky',
          top: 0,
          zIndex: 2,
          boxShadow: `0 1px 0 ${gridLineColor(token)}`,
        }}
      >
        <span />
        {!hideEnabled &&
          (toggleableRows.length > 0 ? (
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <input
                type="checkbox"
                className="editable-grid-select-all"
                checked={allEnabled}
                onChange={(e) => toggleAll(e.target.checked)}
                aria-label={t('workbench.editors.grid.selectAllAria')}
                title={t('workbench.editors.grid.selectAllTitle')}
                style={{ width: sizes.check, height: sizes.check, cursor: 'pointer' }}
              />
            </span>
          ) : (
            <span />
          ))}
        {renderHeaderLabel('key', headerLabels?.key ?? t('workbench.editors.grid.key'), false)}
        {/* Aux headers — fixed tracks, no resize refs (no dividers). */}
        {auxAfterKey.map((aux, i) => (
          <span
            key={`aux-key-${String(i)}`}
            className={aux.info ? 'oh-info-hover-host' : undefined}
            style={{
              ...headerLabel,
              ...(aux.divider ? { borderLeft: gridLine(token), alignSelf: 'stretch' } : null),
            }}
          >
            {headerText(aux.label ?? '', aux.info)}
          </span>
        ))}
        {showValueColumn && renderHeaderLabel('value', headerLabels?.value ?? t('workbench.editors.grid.value'), true)}
        {showValueColumn &&
          auxAfterValue.map((aux, i) => (
            <span
              key={`aux-value-${String(i)}`}
              className={aux.info ? 'oh-info-hover-host' : undefined}
              style={{
                ...headerLabel,
                ...(aux.divider ? { borderLeft: gridLine(token), alignSelf: 'stretch' } : null),
              }}
            >
              {headerText(aux.label ?? '', aux.info)}
            </span>
          ))}
        {showDescriptionColumn && renderHeaderLabel('description', t('workbench.editors.grid.description'), true)}
        {trailingActionsCell}
      </div>

      {bulkMode ? (
        <Input.TextArea
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          placeholder={bulkEdit?.placeholder}
          autoSize={{ minRows: 6, maxRows: 18 }}
          variant="borderless"
          style={{
            ...cellText,
            padding: '8px 12px',
            background: token.colorBgContainer,
          }}
        />
      ) : (
        <>
          {/* Suggestion rows — generated, toggleable, not draggable.
              Tinted like the header so they read as a distinct band
              from the user's own (white) rows. */}
          {suggestionRows.map((s) => {
            const valueColor = s.enabled ? token.colorTextSecondary : token.colorTextQuaternary;
            const struck = s.overriddenBy
              ? ({ textDecoration: 'line-through', textDecorationThickness: 1 } as const)
              : null;
            const valueExpanded = expandedSuggestionKeys.has(s.key);
            const actionNode = s.action ? (
              <Button
                className="editable-grid-suggestion-action"
                type="link"
                size="small"
                icon={<GoToIcon />}
                onClick={s.action.onClick}
                style={{ fontSize: sizes.cellText, height: sizes.rowAction, padding: '0 4px', flexShrink: 0 }}
              >
                {s.action.label}
              </Button>
            ) : null;
            const withOverrideTooltip = (node: React.ReactElement) =>
              s.overriddenBy ? (
                <Tooltip title={t('workbench.editors.grid.overriddenBy', { header: s.overriddenBy })}>{node}</Tooltip>
              ) : (
                node
              );
            return (
              <div
                key={`suggestion:${s.key}`}
                className="editable-grid-suggestion-row"
                style={{
                  display: 'grid',
                  gridTemplateColumns: gridTemplate,
                  // Cells stretch to the full row height so the column
                  // dividers (borderLeft) stay continuous when the value
                  // field auto-grows; each cell centers its own content.
                  alignItems: 'stretch',
                  borderBottom: gridLine(token),
                  background: token.colorFillAlter,
                }}
              >
                <span />
                {!hideEnabled && (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <input
                      type="checkbox"
                      checked={s.enabled}
                      disabled={!s.onToggle}
                      onChange={(e) => s.onToggle?.(e.target.checked)}
                      style={{
                        width: sizes.check,
                        height: sizes.check,
                        cursor: s.onToggle ? 'pointer' : 'default',
                        opacity: s.enabled ? 0.65 : 1,
                      }}
                    />
                  </span>
                )}
                <span
                  style={{
                    ...cellText,
                    padding: `${band}px 10px`,
                    color: s.enabled ? token.colorText : token.colorTextQuaternary,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {s.key}
                  </span>
                  {s.hint && (
                    <Tooltip title={s.hint}>
                      <InfoCircleOutlined
                        style={{ color: token.colorTextTertiary, fontSize: 12, cursor: 'help', flexShrink: 0 }}
                      />
                    </Tooltip>
                  )}
                </span>
                {/* Suggestion rows carry no aux controls — empty cells
                  keep the tracks and dividers continuous. */}
                {auxAfterKey.map((aux, i) => (
                  <span
                    key={`aux-key-${String(i)}`}
                    style={aux.divider ? { borderLeft: gridLine(token) } : undefined}
                  />
                ))}
                {showValueColumn && (
                  <span
                    style={{
                      borderLeft: gridLine(token),
                      minWidth: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      // With no description column the action link takes the
                      // trailing actions track too — suggestion rows have no
                      // delete button, so the link lands at the row's true
                      // right edge.
                      ...(showDescriptionColumn ? null : { gridColumn: 'span 2' }),
                    }}
                  >
                    {s.editableValue?.prefix && (
                      <span
                        style={{
                          ...cellText,
                          flexShrink: 0,
                          // Pin to the field's first line — matching top
                          // padding — so the prefix doesn't float to
                          // mid-height when the field expands.
                          alignSelf: 'flex-start',
                          padding: `${band}px 0 ${band}px 10px`,
                          color: valueColor,
                          ...struck,
                        }}
                      >
                        {s.editableValue.prefix}
                      </span>
                    )}
                    {s.editableValue ? (
                      <GridValueField
                        value={s.value}
                        onChange={s.editableValue.onChange}
                        placeholder={s.editableValue.placeholder}
                        maxRows={7}
                        secret={Boolean(s.editableValue.secret) && !revealedSuggestionKeys.has(s.key)}
                        onSecretToggle={s.editableValue.secret ? () => toggleSuggestionRevealed(s.key) : undefined}
                        onResizeX={showDescriptionColumn ? handleValueGripResizeX : undefined}
                        ariaLabel={t('workbench.editors.grid.suggestionValueAria', { key: s.key })}
                        style={{
                          ...cellText,
                          flex: 1,
                          minWidth: 0,
                          minHeight: sizes.row,
                          padding: s.editableValue.prefix ? `${band}px 10px ${band}px 2px` : `${band}px 10px`,
                          color: valueColor,
                          ...struck,
                        }}
                      />
                    ) : (
                      withOverrideTooltip(
                        // Read-only, but still inspectable: clicking a
                        // truncated value expands it to the full wrapped
                        // text (click again to collapse).
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleSuggestionExpanded(s.key)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleSuggestionExpanded(s.key);
                            }
                          }}
                          style={{
                            ...cellText,
                            flex: 1,
                            minWidth: 0,
                            padding: `${band}px 10px`,
                            color: valueColor,
                            overflow: 'hidden',
                            cursor: 'default',
                            ...(valueExpanded
                              ? { whiteSpace: 'normal', wordBreak: 'break-all' }
                              : { textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
                            ...struck,
                          }}
                        >
                          {s.value}
                        </span>,
                      )
                    )}
                    {!showDescriptionColumn && actionNode}
                  </span>
                )}
                {showValueColumn &&
                  auxAfterValue.map((aux, i) => (
                    <span
                      key={`aux-value-${String(i)}`}
                      style={aux.divider ? { borderLeft: gridLine(token) } : undefined}
                    />
                  ))}
                {showDescriptionColumn && (
                  <span
                    style={{
                      padding: `${band}px 4px ${band}px 10px`,
                      fontSize: sizes.cellText,
                      borderLeft: gridLine(token),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      minWidth: 0,
                      // Span the trailing actions track — suggestion rows
                      // have no delete button, so the "Go to …" link lands
                      // at the row's true right edge.
                      gridColumn: 'span 2',
                    }}
                  >
                    {actionNode}
                  </span>
                )}
                {!showValueColumn && !showDescriptionColumn && <span />}
              </div>
            );
          })}

          {/* User rows — sortable. */}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={rowIds} strategy={verticalListSortingStrategy}>
              {effectiveRows.map((r, i) => {
                const isPlaceholder = !lockedKeys && i === effectiveRows.length - 1 && adapter.isEmpty(r);
                return (
                  <SortableEditableRow
                    key={adapter.getId(r)}
                    row={r}
                    adapter={adapter}
                    isPlaceholder={isPlaceholder}
                    gridTemplate={gridTemplate}
                    hideEnabled={hideEnabled}
                    lockedKeys={lockedKeys}
                    showValueColumn={showValueColumn}
                    showDescriptionColumn={showDescriptionColumn}
                    keyPlaceholder={effectiveKeyPlaceholder}
                    renderValueCell={renderValueCell}
                    renderKeyCell={renderKeyCell}
                    auxAfterKey={auxAfterKey}
                    auxAfterValue={showValueColumn ? auxAfterValue : []}
                    renderDescriptionCell={renderDescriptionCell}
                    rowPath={rowPath}
                    conflictBridge={conflictBridge}
                    valueGripResizeX={showDescriptionColumn ? handleValueGripResizeX : undefined}
                    isPersisted={!isPlaceholder}
                    onUpdate={(next) => updateRow(adapter.getId(r), next)}
                    onRemove={() => removeRow(adapter.getId(r))}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        </>
      )}
    </div>
  );
}
