// @vitest-environment jsdom
/**
 * A body that is not text, in each of the three ways its toolbar reads it,
 * behind a response's body and a socket message alike: only a window of its
 * rows is mounted, whatever its length, and a short one is drawn whole.
 */

import '../helpers/resize-observer';
import BodyStateView from '@openheaders/ui/panel/components/detail/BodyStateView';
import MessagePreview from '@openheaders/ui/panel/components/detail/streams/MessagePreview';
import { WS_OPCODE_BINARY, type WsDisplayFrame } from '@openheaders/ui/panel/components/detail/streams/ws-frames';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

/** 100 KB: 6,250 rows of hex, 1,667 of Base64 at eighty columns. */
const LONG = Buffer.from(Array.from({ length: 100_000 }, (_, at) => (at * 31) % 251));
const LONG_BASE64 = LONG.toString('base64');
/** Eight bytes, the first four no text: 00 FF 10 80 "John". */
const SHORT_BASE64 = 'AP8QgEpvaG4=';

/** Rows mounted in a pane with no height, as jsdom lays none out. */
const WINDOW = 200;

const frameOf = (data: string): WsDisplayFrame => ({
  index: 0,
  type: 'receive',
  atMs: 0,
  opcode: WS_OPCODE_BINARY,
  mask: false,
  data,
});

const hexRows = (container: HTMLElement) => container.querySelectorAll('.dt-hex-row');
const textRows = (container: HTMLElement) => container.querySelectorAll('.dt-body-row');
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(cleanup);

describe.each([
  [
    'a response body',
    (base64: string) => <BodyStateView state={{ kind: 'binary', base64 }} declaredMime="application/octet-stream" />,
  ],
  ['a socket message', (base64: string) => <MessagePreview frame={frameOf(base64)} />],
])('%s that is not text', (_place, view) => {
  it('mounts a window of its hex rows', () => {
    const { container } = render(view(LONG_BASE64));
    expect(hexRows(container)).toHaveLength(WINDOW);
    expect(hexRows(container)[0]?.textContent).toContain('00000000');
  });

  it('mounts a window of its Base64, cut to the columns', () => {
    const { container } = render(view(LONG_BASE64));
    press('Base64');
    expect(hexRows(container)).toHaveLength(0);
    expect(textRows(container)).toHaveLength(WINDOW);
    expect(textRows(container)[0]?.textContent).toBe(LONG_BASE64.slice(0, 80));
    expect(textRows(container)[1]?.textContent).toBe(LONG_BASE64.slice(80, 160));
  });

  it('mounts a window of its bytes read as UTF-8, and goes back to hex', () => {
    const { container } = render(view(LONG_BASE64));
    press('UTF-8');
    expect(textRows(container)).toHaveLength(WINDOW);
    press('Hex Viewer');
    expect(textRows(container)).toHaveLength(0);
    expect(hexRows(container)).toHaveLength(WINDOW);
  });

  it('draws a short one whole', () => {
    const { container } = render(view(SHORT_BASE64));
    expect(hexRows(container)).toHaveLength(1);
    expect(hexRows(container)[0]?.textContent).toContain('00 FF 10 80 4A 6F 68 6E');
    press('Base64');
    expect(Array.from(textRows(container), (row) => row.textContent)).toEqual([SHORT_BASE64]);
    press('UTF-8');
    expect(textRows(container)).toHaveLength(1);
    expect(textRows(container)[0]?.textContent).toContain('John');
  });
});
