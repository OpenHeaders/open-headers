// @vitest-environment jsdom
/**
 * The Local / Session storage grid's column `(i)` cards — one example
 * write for the whole grid, each column's popover lighting its own
 * slice of it: the key, the value, and the origin of the document that
 * ran the write.
 */

import {
  DomStorageColumnInfo,
  type DomStorageColumnKey,
} from '@openheaders/ui/panel/components/storage/DomStorageColumnInfo';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

// The popover measures through rc-resize-observer — jsdom has none.
beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

afterEach(() => {
  cleanup();
});

function open(infoKey: DomStorageColumnKey, area: 'local' | 'session', title: string) {
  render(<DomStorageColumnInfo infoKey={infoKey} area={area} />);
  fireEvent.click(screen.getByRole('button', { name: `About ${title}` }));
  return {
    lines: Array.from(document.querySelectorAll('.dt-col-eg-line')).map((el) => el.textContent),
    lit: Array.from(document.querySelectorAll('.dt-col-eg-hl')).map((el) => el.textContent),
  };
}

describe('the DOM storage grid’s column cards', () => {
  it('the Origin card lights the origin of the one example write and says what a marked origin is', () => {
    const { lines, lit } = open('origin', 'local', 'Origin');
    expect(lines).toEqual([
      '// https://app.openheaders.com',
      'localStorage.setItem(',
      '  \'oh:session\', \'{"user":"ada","theme":"dark"}\'',
      ')',
    ]);
    expect(lit).toEqual(['https://app.openheaders.com']);
    expect(screen.getByText('The origin whose localStorage holds the entry.')).toBeTruthy();
    expect(
      screen.getByText(
        'A frame embedded by another site keeps its own store, apart from its origin’s — marked “partitioned”.',
      ),
    ).toBeTruthy();
  });

  it('the Key and Value cards are the same write, their own slice lit; Session storage names its own global', () => {
    const key = open('key', 'local', 'Key');
    expect(key.lit).toEqual(["'oh:session'"]);
    cleanup();

    const value = open('value', 'session', 'Value');
    expect(value.lit).toEqual(['\'{"user":"ada","theme":"dark"}\'']);
    expect(value.lines).toEqual([
      '// https://app.openheaders.com',
      'sessionStorage.setItem(',
      '  \'oh:session\', \'{"user":"ada","theme":"dark"}\'',
      ')',
    ]);
    cleanup();

    expect(open('origin', 'session', 'Origin').lit).toEqual(['https://app.openheaders.com']);
    expect(screen.getByText('The origin whose sessionStorage holds the entry.')).toBeTruthy();
  });
});
