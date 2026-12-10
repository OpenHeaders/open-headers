// @vitest-environment jsdom
/**
 * The Payload section's body where the row itself holds it: a text is drawn
 * as text, and a body that is not text — kept as its bytes beside a text
 * that is not them — as its bytes, the way a response's bytes are drawn.
 */

import '../helpers/resize-observer';
import PayloadView from '@openheaders/ui/panel/components/detail/PayloadView';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeHar } from '../__factories__/lifecycle';

vi.mock('@openheaders/ui/panel/components/detail/TextBodyViewer', () => ({
  default: ({ text }: { text: string }) => <div data-testid="text-body">{text}</div>,
}));

const ADDRESS = 'https://api.openheaders.io/v2/upload';
/** Eight bytes, the first four no text: 00 FF 10 80 "John". */
const BYTES = 'AP8QgEpvaG4=';
const AS_A_TEXT = '\u0000ÿ\u0010\u0080John';

afterEach(() => {
  cleanup();
});

describe('a request body the row holds', () => {
  it('draws a text as text', () => {
    const har = makeHar(ADDRESS, {
      method: 'POST',
      postDataText: '{"buyer":"John Doe"}',
      postDataMime: 'application/json',
    });
    const { container } = render(<PayloadView har={har} />);
    expect(screen.getByTestId('text-body').textContent).toBe('{"buyer":"John Doe"}');
    expect(container.querySelector('.dt-hex-viewer')).toBeNull();
  });

  it('draws bytes kept beside a text that is not them as bytes, with the three ways to read them', () => {
    const har = {
      ...makeHar(ADDRESS, { method: 'POST', postDataText: AS_A_TEXT, postDataMime: 'application/octet-stream' }),
      _ohRequestBodyBase64: BYTES,
    };
    const { container } = render(<PayloadView har={har} />);
    expect(screen.queryByTestId('text-body')).toBeNull();
    expect(container.querySelector('.dt-hex-viewer')?.textContent).toContain('00 FF 10 80 4A 6F 68 6E');
    expect(screen.getByRole('button', { name: 'Hex Viewer' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Base64' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'UTF-8' })).toBeTruthy();
    expect(screen.getByText('Request Body (application/octet-stream)')).toBeTruthy();
  });
});
