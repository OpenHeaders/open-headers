/**
 * A body that is not text, cut into rows of one height for a windowed view:
 * its bytes as a hex dump, and a text of it — its Base64, or its bytes read
 * as UTF-8 — cut to the columns a pane has. Pure: a row is made when it is
 * asked for, so a body of any length costs what its rows in view do.
 */

const HEX_BYTES_PER_ROW = 16;

/** A tab stop, in columns — the engine's own default. */
const TAB_COLUMNS = 8;

export interface HexRow {
  /** Where the row's first byte sits in the body, as eight hex digits. */
  offset: string;
  /** The row's bytes as hex pairs, padded to a full row. */
  hex: string;
  /** The row's bytes as printable ASCII, a dot for each that is not. */
  ascii: string;
}

/** A text cut into rows. */
export interface TextRowCut {
  count: number;
  row: (index: number) => string;
}

export function hexRowCount(bytes: Uint8Array): number {
  return Math.ceil(bytes.length / HEX_BYTES_PER_ROW);
}

export function hexRow(bytes: Uint8Array, row: number): HexRow {
  const first = row * HEX_BYTES_PER_ROW;
  let hex = '';
  let ascii = '';
  for (let at = first; at < first + HEX_BYTES_PER_ROW; at++) {
    if (at < bytes.length) {
      const byte = bytes[at];
      hex += `${byte.toString(16).padStart(2, '0').toUpperCase()} `;
      ascii += byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : '.';
    } else {
      hex += '   ';
      ascii += ' ';
    }
  }
  return { offset: first.toString(16).padStart(8, '0'), hex, ascii };
}

/** A text with no breaks of its own (Base64), cut every `columns` characters. */
export function cutAnywhere(text: string, columns: number): TextRowCut {
  const width = Math.max(1, columns);
  return {
    count: Math.max(1, Math.ceil(text.length / width)),
    row: (index) => text.slice(index * width, (index + 1) * width),
  };
}

/**
 * A text cut at its own line breaks, and a line longer than `columns` cut
 * after its last space that fits, or where the columns end. A tab runs to
 * its stop and a character outside the basic plane takes two columns.
 */
export function cutAtLines(text: string, columns: number): TextRowCut {
  const width = Math.max(1, columns);
  let starts = new Uint32Array(1024);
  let count = 1;
  const open = (at: number): void => {
    if (count === starts.length) {
      const grown = new Uint32Array(count * 2);
      grown.set(starts);
      starts = grown;
    }
    starts[count++] = at;
  };

  let rowStart = 0;
  let column = 0;
  let afterSpace = 0;
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at);
    if (code === 0x0a) {
      rowStart = at + 1;
      if (rowStart < text.length) open(rowStart);
      column = 0;
      afterSpace = rowStart;
      continue;
    }
    const next = text.charCodeAt(at + 1);
    const pair = code >= 0xd800 && code <= 0xdbff && next >= 0xdc00 && next <= 0xdfff;
    const wide = code === 0x09 ? TAB_COLUMNS - (column % TAB_COLUMNS) : pair ? 2 : 1;
    if (column + wide > width && at > rowStart) {
      // The row is full: the next one starts after its last space, and is walked again from there.
      rowStart = afterSpace > rowStart ? afterSpace : at;
      open(rowStart);
      column = 0;
      afterSpace = rowStart;
      at = rowStart - 1;
      continue;
    }
    column += wide;
    if (code === 0x20) afterSpace = at + 1;
    if (pair) at++;
  }

  return {
    count,
    row: (index) => {
      const end = index + 1 < count ? starts[index + 1] : text.length;
      return text.slice(starts[index], text.charCodeAt(end - 1) === 0x0a ? end - 1 : end);
    },
  };
}
