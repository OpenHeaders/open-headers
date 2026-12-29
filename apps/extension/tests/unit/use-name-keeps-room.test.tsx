// @vitest-environment jsdom
/**
 * A header's button gives its room to the name the tab is known by: it
 * is drawn while the name stands whole beside it, taken away once the
 * name would be cut short, and drawn again only when the name would stay
 * whole with it back.
 */

import { useNameKeepsRoom } from '@openheaders/ui/workbench/components/shell/use-name-keeps-room';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let readAgain: Array<() => void> = [];

function Header() {
  const name = useRef<HTMLSpanElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const fits = useNameKeepsRoom(name, button);
  return (
    <div>
      <div data-testid="title">
        <span data-testid="icon" />
        <span ref={name} data-testid="name">
          Orders API
        </span>
      </div>
      {fits && (
        <button ref={button} type="button" data-testid="button">
          Add to Mock
        </button>
      )}
    </div>
  );
}

function box(left: number, right: number): DOMRect {
  return { left, right, width: right - left, top: 0, bottom: 0, height: 0, x: left, y: 0, toJSON: () => ({}) };
}

/** Lay the header out: the title's room, and the name's own box and the width its text needs. */
function layOut({ title, nameBox, nameNeeds }: { title: number; nameBox: number; nameNeeds: number }): void {
  const set = (el: HTMLElement, key: 'clientWidth' | 'scrollWidth', value: number) =>
    Object.defineProperty(el, key, { value, configurable: true });
  const name = screen.getByTestId('name');
  set(screen.getByTestId('title'), 'clientWidth', title);
  set(name, 'clientWidth', nameBox);
  set(name, 'scrollWidth', nameNeeds);
  // The icon is 14 wide, a gap of 10, then the name.
  screen.getByTestId('icon').getBoundingClientRect = () => box(0, 14);
  name.getBoundingClientRect = () => box(24, 24 + nameBox);
  const button = screen.queryByTestId('button');
  if (button) button.getBoundingClientRect = () => box(0, 82);
  act(() => {
    for (const read of readAgain) read();
  });
}

beforeEach(() => {
  readAgain = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(read: () => void) {
        readAgain.push(read);
      }
      observe(): void {}
      disconnect(): void {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useNameKeepsRoom', () => {
  it('draws the button while the name stands whole beside it', () => {
    render(<Header />);
    layOut({ title: 189, nameBox: 80, nameNeeds: 80 });
    expect(screen.queryByTestId('button')).not.toBeNull();
  });

  it('takes the button away once the name is cut short beside it', () => {
    render(<Header />);
    layOut({ title: 32, nameBox: 8, nameNeeds: 80 });
    expect(screen.queryByTestId('button')).toBeNull();
  });

  it('keeps it away while the name would be cut with it back: the room it takes is its width and a gap', () => {
    render(<Header />);
    layOut({ title: 32, nameBox: 8, nameNeeds: 80 });
    // Without the button the title has 120: the name's 104 leave 16, and the button needs 88.
    layOut({ title: 120, nameBox: 80, nameNeeds: 80 });
    expect(screen.queryByTestId('button')).toBeNull();
    layOut({ title: 191, nameBox: 80, nameNeeds: 80 });
    expect(screen.queryByTestId('button')).toBeNull();
  });

  it('draws it again when the name would stay whole with it back', () => {
    render(<Header />);
    layOut({ title: 32, nameBox: 8, nameNeeds: 80 });
    layOut({ title: 192, nameBox: 80, nameNeeds: 80 });
    expect(screen.queryByTestId('button')).not.toBeNull();
  });

  it('keeps it away while the name is cut even with all the room to itself', () => {
    render(<Header />);
    layOut({ title: 32, nameBox: 8, nameNeeds: 400 });
    layOut({ title: 120, nameBox: 96, nameNeeds: 400 });
    expect(screen.queryByTestId('button')).toBeNull();
  });
});
