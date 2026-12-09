// @vitest-environment jsdom
/**
 * HoverNames — one tooltip for every control under a root that names
 * itself with `data-hover-name`: the name shows after a short rest and
 * at once on the next named control, goes on a press, a scroll and when
 * the pointer leaves, follows a name that changes under the pointer, and
 * serves nothing outside its root.
 */

import { HoverNames } from '@openheaders/ui/shared/hover-name';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

/** Longer than the rest the pointer takes before a name shows. */
const RESTED = 200;

function Strip() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <div ref={rootRef} data-testid="root">
        <button type="button" data-hover-name={copied ? 'Copied' : 'Copy value'} onClick={() => setCopied(true)}>
          copy
        </button>
        <button type="button" data-hover-name="Show in Storage">
          <span data-testid="glyph">arrow</span>
        </button>
        <button type="button">unnamed</button>
        <HoverNames rootRef={rootRef} />
      </div>
      <button type="button" data-hover-name="Outside the root">
        outside
      </button>
    </>
  );
}

function rest(ms = RESTED): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function shownNames(): string[] {
  return [...document.querySelectorAll('[role="tooltip"]')].map((el) => el.textContent ?? '');
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('HoverNames', () => {
  it('shows a control’s name once the pointer has rested on it, in one tooltip', () => {
    render(<Strip />);
    fireEvent.pointerOver(screen.getByText('copy'));
    expect(shownNames()).toEqual([]);
    rest();
    expect(shownNames()).toEqual(['Copy value']);
  });

  it('finds the named control from what the pointer is on inside it', () => {
    render(<Strip />);
    fireEvent.pointerOver(screen.getByTestId('glyph'));
    rest();
    expect(shownNames()).toEqual(['Show in Storage']);
  });

  it('shows the next named control’s name at once, and nothing over a control with no name', () => {
    render(<Strip />);
    fireEvent.pointerOver(screen.getByText('copy'));
    rest();
    fireEvent.pointerOver(screen.getByTestId('glyph'));
    expect(shownNames()).toEqual(['Show in Storage']);
    fireEvent.pointerOver(screen.getByText('unnamed'));
    expect(shownNames()).toEqual([]);
    rest();
    expect(shownNames()).toEqual([]);
  });

  it('goes when the pointer leaves the root, and a rest cut short shows nothing', () => {
    render(<Strip />);
    fireEvent.pointerOver(screen.getByText('copy'));
    rest();
    fireEvent.pointerLeave(screen.getByTestId('root'));
    expect(shownNames()).toEqual([]);

    fireEvent.pointerOver(screen.getByText('copy'));
    fireEvent.pointerLeave(screen.getByTestId('root'));
    rest();
    expect(shownNames()).toEqual([]);
  });

  it('goes on a press, and shows again with the new word when the control renames itself', async () => {
    render(<Strip />);
    const copy = screen.getByText('copy');
    fireEvent.pointerOver(copy);
    rest();
    fireEvent.pointerDown(copy);
    expect(shownNames()).toEqual([]);
    fireEvent.click(copy);
    // The attribute's change is heard on a microtask.
    await act(async () => {});
    expect(shownNames()).toEqual(['Copied']);
  });

  it('goes on a scroll and on Escape', () => {
    render(<Strip />);
    const copy = screen.getByText('copy');
    fireEvent.pointerOver(copy);
    rest();
    fireEvent.scroll(screen.getByTestId('root'));
    expect(shownNames()).toEqual([]);

    fireEvent.pointerLeave(screen.getByTestId('root'));
    fireEvent.pointerOver(copy);
    rest();
    expect(shownNames()).toEqual(['Copy value']);
    fireEvent.keyDown(copy, { key: 'Escape' });
    expect(shownNames()).toEqual([]);
  });

  it('serves nothing outside its root', () => {
    render(<Strip />);
    fireEvent.pointerOver(screen.getByText('outside'));
    rest();
    expect(shownNames()).toEqual([]);
  });
});
