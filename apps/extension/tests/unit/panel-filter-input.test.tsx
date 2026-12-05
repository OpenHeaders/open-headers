// @vitest-environment jsdom
/**
 * FilterInput — the one filter box every panel surface draws. Its inner
 * buttons are glyphs (× Aa ab .*): each says its name in the surface's
 * quick tooltip, none in the browser's slow hover text, and each is
 * named for a reader that sees no glyph.
 */

import { FilterInput } from '@openheaders/ui/panel/components/FilterInput';
import { DEFAULT_TEXT_MATCH_CONFIG, type TextMatchConfig } from '@openheaders/ui/panel/data/text-match';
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

const NAMES = ['Match Case (Alt+C)', 'Match Whole Word (Alt+W)', 'Use Regular Expression (Alt+R)'];

function Surface({ text = '' }: { text?: string }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [value, setValue] = useState(text);
  const [config, setConfig] = useState<TextMatchConfig>(DEFAULT_TEXT_MATCH_CONFIG);
  return (
    <div ref={rootRef}>
      <FilterInput value={value} onChange={setValue} config={config} onConfigChange={setConfig} hasError={false} />
      <HoverNames rootRef={rootRef} />
    </div>
  );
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

describe('FilterInput — the inner buttons’ names', () => {
  it('names each toggle for the quick tooltip and for a reader, with no browser hover text', () => {
    render(<Surface />);
    for (const name of NAMES) {
      const toggle = screen.getByRole('button', { name });
      expect(toggle.getAttribute('data-hover-name')).toBe(name);
      expect(toggle.getAttribute('title')).toBeNull();
    }
  });

  it('names the clear button the same way once there is text', () => {
    render(<Surface text="token" />);
    const clear = screen.getByRole('button', { name: 'Clear filter' });
    expect(clear.getAttribute('data-hover-name')).toBe('Clear');
    expect(clear.getAttribute('title')).toBeNull();
  });

  it('shows a toggle’s name in the surface’s tooltip after a short rest on it', () => {
    render(<Surface />);
    fireEvent.pointerOver(screen.getByRole('button', { name: NAMES[2] }));
    expect(shownNames()).toEqual([]);
    act(() => {
      vi.advanceTimersByTime(RESTED);
    });
    expect(shownNames()).toEqual([NAMES[2]]);
  });

  it('says whether a toggle is on', () => {
    render(<Surface />);
    const toggle = screen.getByRole('button', { name: NAMES[0] });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });
});
