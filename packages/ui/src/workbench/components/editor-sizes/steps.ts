/**
 * The sizes a request editor is drawn at: the one table its tab bar,
 * its controls, its fields and its grid read. A step is named by how
 * tight it is, and each is the size of what the editor stands beside:
 *
 *   regular  the editor as first drawn, and every surface that asks
 *            for nothing;
 *   compact  the workbench's side tree: 12px text, 24px rows;
 *   dense    the DevTools pane: 11px text, 20px rows.
 */

export type EditorSizeStep = 'regular' | 'compact' | 'dense';

/** What a step asks of the component theme inside the editor. */
export interface EditorThemeSizes {
  /** The text of labels and controls, before the app's UI scale. */
  text: number;
  /** A tab label's padding above and below. */
  tabPadding: number;
  /** The room between two tab labels. */
  tabGap: number;
  /** A radio's circle and the dot inside it. */
  radio: number;
  radioDot: number;
}

export interface EditorSizes {
  step: EditorSizeStep;
  /** The component theme of the step; `null` leaves the app's own. */
  theme: EditorThemeSizes | null;
  /** The size a field takes when its caller names none. */
  field: 'middle' | 'small';
  /** A small control's height, and a small field's. */
  control: number;
  /** The text of a grid cell, of the grid's header and of a small field. */
  cellText: number;
  /** A grid row's collapsed line. */
  row: number;
  /** The padding above and below a cell's own input. */
  cellPadding: number;
  /** The padding above and below a header label, and a generated row's text. */
  bandPadding: number;
  /** The header's own action: its height, its text and its cell's padding. */
  headerAction: number;
  headerActionText: number;
  headerActionPadding: number;
  /** A row's own link ("Go to authorization"). */
  rowAction: number;
  /** A row's tick box. */
  check: number;
}

export const EDITOR_SIZE_STEPS: Readonly<Record<EditorSizeStep, EditorSizes>> = {
  regular: {
    step: 'regular',
    theme: null,
    field: 'middle',
    control: 24,
    cellText: 12,
    row: 32,
    cellPadding: 4,
    bandPadding: 6,
    headerAction: 20,
    headerActionText: 11,
    headerActionPadding: 3,
    rowAction: 20,
    check: 14,
  },
  compact: {
    step: 'compact',
    theme: { text: 12, tabPadding: 5, tabGap: 22, radio: 16, radioDot: 8 },
    field: 'small',
    control: 24,
    cellText: 12,
    row: 24,
    cellPadding: 2,
    bandPadding: 2.5,
    headerAction: 18,
    headerActionText: 11,
    headerActionPadding: 2,
    rowAction: 20,
    check: 14,
  },
  dense: {
    step: 'dense',
    theme: { text: 11, tabPadding: 3, tabGap: 18, radio: 12, radioDot: 6 },
    field: 'small',
    control: 20,
    cellText: 11,
    row: 20,
    cellPadding: 0.5,
    bandPadding: 1.5,
    headerAction: 16,
    headerActionText: 10,
    headerActionPadding: 1,
    rowAction: 16,
    check: 12,
  },
};

/** The padding that centres one line of `text` in a box `height` tall, at a line `lineHeight` text sizes high. */
export function centredLinePadding(height: number, text: number, lineHeight: number): number {
  return (height - text * lineHeight) / 2;
}
