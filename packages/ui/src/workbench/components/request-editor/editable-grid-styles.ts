/**
 * Presentation shared by the `EditableGridTable` shell, its
 * `SortableEditableRow` rows and the cells its callers draw: the
 * hairlines, the column floors, the styles a size step gives a cell and
 * a header (`editor-sizes`), and the injected hover CSS.
 */

import type { GlobalToken } from 'antd/es/theme/interface';
import type React from 'react';
import { centredLinePadding, type EditorSizes } from '../editor-sizes';
import { TEMPLATE_INPUT_LINE_HEIGHT } from '../template-input';

// The grid's hairlines — the frame, the header's rule, the row
// separators, the column dividers — read the theme's secondary FILL,
// not its border: a translucent line over the card so every variant
// (and the dark variants' lifted border tokens) gets a line that sits
// back, and the focused cell's ring in `colorBorder` (editable-grid
// row styles below) reads a clear step above it.
export function gridLineColor(token: GlobalToken): string {
  return token.colorFillSecondary;
}

export function gridLine(token: GlobalToken): string {
  return `1px solid ${gridLineColor(token)}`;
}

// Smallest a flex column shrinks to — also the resize-drag floor. Kept
// low so the default (all flex) still fits the narrow side-by-side
// request pane: 3 × MIN + the ~80px fixed columns stays under its ~288px
// content width, so columns flex to fit instead of forcing a horizontal
// scroll (the 180px floor this replaced summed to a ~620px hard minimum
// that overflowed). The min also stops a column vanishing when its
// neighbours are dragged wide.
export const RESIZE_MIN_WIDTH = 50;

// Floor for an EXPLICIT resize drag (divider or corner grip) — stricter
// than the flex-shrink floor above: a dragged column must stay wide
// enough for a cell's in-field action rail (eye + ✕ ≈ 42px of chrome)
// plus a sliver of value text. Auto-fit in a narrow pane may still flex
// below this; the rail hides itself there (see template-input.css).
export const RESIZE_DRAG_MIN_WIDTH = 90;

// `minmax(MIN, 1fr)` flex track for a column with no user resize. Every
// cell sets `min-width: 0`, so inputs shrink with their column and
// scroll their own overflow internally.
export const DEFAULT_COLUMN_WIDTH = `minmax(${RESIZE_MIN_WIDTH}px, 1fr)`;

/** A cell's text: the monospace face at the step's cell size. */
export function cellFont(sizes: EditorSizes): React.CSSProperties {
  return { fontFamily: "'SF Mono', 'Fira Code', monospace", fontSize: sizes.cellText };
}

/** A template field that fills its cell: one collapsed line centred in
 *  the row by symmetric padding. Padding (unlike a taller line-height)
 *  keeps the line box the same collapsed and focus-expanded, so the
 *  text does not shift when a click expands the row. */
export function centredCellField(sizes: EditorSizes): React.CSSProperties {
  return {
    ...cellFont(sizes),
    minHeight: sizes.row,
    padding: `${centredLinePadding(sizes.row, sizes.cellText, TEMPLATE_INPUT_LINE_HEIGHT)}px 6px`,
  };
}

/** A template field beside another control in its cell (a kind picker,
 *  a file list): the cell's own padding above and below. */
export function besideControlCellField(sizes: EditorSizes): React.CSSProperties {
  return { ...cellFont(sizes), minHeight: sizes.row, padding: `${sizes.cellPadding}px 6px` };
}

// Column-header label cell. `min-width: 0` + ellipsis so the label
// truncates within its (possibly narrow) flex column instead of
// spilling into the neighbouring column / trailing actions.
export function headerLabelStyle(sizes: EditorSizes): React.CSSProperties {
  return {
    padding: `${sizes.bandPadding}px 10px`,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };
}

// Hover-reveal for the drag handle + delete button (same transition so
// the row controls appear/disappear together), the hover highlight for
// the `⋯` options-menu rows, and the focused cell's ring: the cell
// fields are borderless, so the cell that holds the caret draws a 1px
// inset ring in the theme's border colour — inset so nothing shifts and
// the ring sits above the column dividers. Injected once at module load
// so every usage shares the same CSS rule.
const STYLE_ID = 'editable-grid-row-styles';
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.editable-grid-row .editable-grid-drag-handle,
.editable-grid-row .editable-grid-delete { opacity: 0; transition: opacity 120ms ease; }
.editable-grid-row:hover .editable-grid-drag-handle,
.editable-grid-row:hover .editable-grid-delete { opacity: 1; }
.editable-grid-row .editable-grid-drag-handle:active { cursor: grabbing; }
.editable-grid-row .editable-grid-cell:focus-within {
  box-shadow: inset 0 0 0 1px var(--ant-color-border, rgba(0, 0, 0, 0.15));
}
.editable-grid-header .editable-grid-select-all { opacity: 0; transition: opacity 120ms ease; }
.editable-grid-header:hover .editable-grid-select-all { opacity: 1; }
.editable-grid-suggestion-row .editable-grid-suggestion-action,
.editable-grid-row .editable-grid-suggestion-action { opacity: 0; transition: opacity 120ms ease; }
.editable-grid-suggestion-row:hover .editable-grid-suggestion-action,
.editable-grid-row:hover .editable-grid-suggestion-action,
.editable-grid-suggestion-row .editable-grid-suggestion-action:focus-visible,
.editable-grid-row .editable-grid-suggestion-action:focus-visible { opacity: 1; }
.editable-grid-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin: 0;
  padding: 4px 8px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease;
}
.editable-grid-menu-item:hover {
  background: var(--ant-color-fill-tertiary, rgba(0, 0, 0, 0.04));
}
  `;
  document.head.appendChild(style);
}
