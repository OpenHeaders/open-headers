// @vitest-environment jsdom
/**
 * FilterInput — the one filter box every panel surface draws. Its inner
 * buttons are glyphs (× Cc W .*): each says its name in the surface's
 * quick tooltip, none in the browser's slow hover text, and each is
 * named for a reader that sees no glyph. A toggle's chord is read by
 * the key's place on the keyboard and written as the platform writes it
 * (this suite's window is not a Mac's: `Alt+C`). The (i) that closes them opens
 * the app's info card on the three toggles, with a surface's own line
 * and — where the host has a Filter Syntax page — a link to it.
 */

import { FilterInput } from '@openheaders/ui/panel/components/FilterInput';
import { FilterSyntaxDocsProvider } from '@openheaders/ui/panel/components/filter-syntax-docs';
import { DEFAULT_TEXT_MATCH_CONFIG, type TextMatchConfig } from '@openheaders/ui/panel/data/text-match';
import { HoverNames } from '@openheaders/ui/shared/hover-name';
import { registerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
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

class MemoryDictStorage implements DictStorage {
  state = new Map<SettingScope, Record<string, unknown>>();

  async load(scope: SettingScope): Promise<Record<string, unknown>> {
    return { ...(this.state.get(scope) ?? {}) };
  }

  async save(scope: SettingScope, values: Record<string, unknown>): Promise<void> {
    this.state.set(scope, { ...values });
  }

  subscribe(): () => void {
    return () => {};
  }
}

const NAMES = ['Match Case (Alt+C)', 'Match Whole Word (Alt+W)', 'Use Regular Expression (Alt+R)'];

function Surface({ text = '', syntaxNote }: { text?: string; syntaxNote?: string }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [value, setValue] = useState(text);
  const [config, setConfig] = useState<TextMatchConfig>(DEFAULT_TEXT_MATCH_CONFIG);
  return (
    <div ref={rootRef}>
      <FilterInput
        value={value}
        onChange={setValue}
        config={config}
        onConfigChange={setConfig}
        hasError={false}
        syntaxNote={syntaxNote}
      />
      <HoverNames rootRef={rootRef} />
    </div>
  );
}

/** Press the box's (i) and answer its card. */
function openCard(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'About text matching' }));
  act(() => {
    vi.advanceTimersByTime(RESTED);
  });
  const card = document.querySelector<HTMLElement>('.oh-info-popover');
  if (card === null) throw new Error('the (i) opened no card');
  return card;
}

/** The filter box, with the focus in it: where its chords are live. */
function focusedBox(): HTMLElement {
  const box = screen.getByRole('textbox');
  box.focus();
  return box;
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
  __resetStoreForTests();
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

  it('draws the toggles as case, whole word and regex — the glyphs the git log’s field uses', () => {
    render(<Surface />);
    expect(NAMES.map((name) => screen.getByRole('button', { name }).textContent)).toEqual(['Cc', 'W', '.*']);
  });
});

describe('FilterInput — the toggles’ chords', () => {
  const pressed = (name: string): string | null => screen.getByRole('button', { name }).getAttribute('aria-pressed');

  it('flips each toggle on Alt with its letter while the box has focus', () => {
    render(<Surface />);
    const box = focusedBox();
    fireEvent.keyDown(box, { altKey: true, key: 'c', code: 'KeyC' });
    fireEvent.keyDown(box, { altKey: true, key: 'w', code: 'KeyW' });
    fireEvent.keyDown(box, { altKey: true, key: 'r', code: 'KeyR' });
    expect(NAMES.map(pressed)).toEqual(['true', 'true', 'true']);
    fireEvent.keyDown(box, { altKey: true, key: 'w', code: 'KeyW' });
    expect(NAMES.map(pressed)).toEqual(['true', 'false', 'true']);
  });

  it('reads the press by the key’s place: a Mac’s Option with a letter types another character', () => {
    render(<Surface />);
    const box = focusedBox();
    // Option+C, Option+W and Option+R as a Mac reports them.
    expect(fireEvent.keyDown(box, { altKey: true, key: 'ç', code: 'KeyC' })).toBe(false);
    fireEvent.keyDown(box, { altKey: true, key: '∑', code: 'KeyW' });
    fireEvent.keyDown(box, { altKey: true, key: '®', code: 'KeyR' });
    expect(NAMES.map(pressed)).toEqual(['true', 'true', 'true']);
  });

  it('leaves a plain letter, and a letter with another modifier, to the box', () => {
    const onConfigChange = vi.fn();
    render(
      <FilterInput
        value=""
        onChange={() => undefined}
        config={DEFAULT_TEXT_MATCH_CONFIG}
        onConfigChange={onConfigChange}
        hasError={false}
      />,
    );
    const box = focusedBox();
    expect(fireEvent.keyDown(box, { key: 'c', code: 'KeyC' })).toBe(true);
    expect(fireEvent.keyDown(box, { altKey: true, shiftKey: true, key: 'C', code: 'KeyC' })).toBe(true);
    expect(fireEvent.keyDown(box, { altKey: true, metaKey: true, key: 'c', code: 'KeyC' })).toBe(true);
    expect(onConfigChange).not.toHaveBeenCalled();
  });

  it('follows a rebind in the keymap at once: the name says the new chord, which flips the toggle, and the old one does not', async () => {
    vi.useRealTimers();
    configureSettingsStorage(new MemoryDictStorage());
    await initSettingsStore();
    render(<Surface />);
    act(() => storeSet('keyboard.filter.matchCase', 'alt+k'));
    const toggle = screen.getByRole('button', { name: 'Match Case (Alt+K)' });
    expect(toggle.getAttribute('data-hover-name')).toBe('Match Case (Alt+K)');
    const box = focusedBox();
    fireEvent.keyDown(box, { altKey: true, key: 'c', code: 'KeyC' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.keyDown(box, { altKey: true, key: 'k', code: 'KeyK' });
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });

  it('leaves its chords to the page while the focus is elsewhere', () => {
    render(<Surface />);
    const toggle = screen.getByRole('button', { name: NAMES[1] });
    toggle.focus();
    expect(fireEvent.keyDown(toggle, { altKey: true, key: 'w', code: 'KeyW' })).toBe(true);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });

  it('takes a press in the box ahead of a page binding on the same chord', () => {
    const closeTab = vi.fn();
    const takeBack = registerKeymapBindings(() => [{ chord: () => 'alt+w', run: closeTab }]);
    render(<Surface />);

    fireEvent.keyDown(focusedBox(), { altKey: true, key: 'w', code: 'KeyW' });
    expect(pressed(NAMES[1])).toBe('true');
    expect(closeTab).not.toHaveBeenCalled();

    screen.getByRole('button', { name: NAMES[1] }).focus();
    fireEvent.keyDown(document.activeElement as Element, { altKey: true, key: 'w', code: 'KeyW' });
    expect(closeTab).toHaveBeenCalledTimes(1);
    takeBack();
  });

  it('says a toggle left unbound by its name alone, and no press flips it', async () => {
    vi.useRealTimers();
    configureSettingsStorage(new MemoryDictStorage());
    await initSettingsStore();
    render(<Surface />);
    act(() => storeSet('keyboard.filter.regex', ''));
    const toggle = screen.getByRole('button', { name: 'Use Regular Expression' });
    fireEvent.keyDown(focusedBox(), { altKey: true, key: 'r', code: 'KeyR' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('FilterInput — the (i) card', () => {
  it('explains the three toggles, each row led by its glyph', () => {
    render(<Surface />);
    const card = openCard();
    expect(card.querySelector('.oh-info-popover-title')?.textContent).toBe('Text matching');
    const rows = [...card.querySelectorAll('.oh-info-popover-section-item')].map((row) => [
      row.querySelector('.oh-info-popover-section-item-label')?.textContent,
      row.querySelector('.oh-info-popover-section-item-desc')?.textContent,
    ]);
    expect(rows).toEqual([
      ['Cc', 'Match case: capital and small letters must be the same. Alt+C'],
      ['W', 'Whole word: the text must not sit inside a longer word. Alt+W'],
      ['.*', 'Regular expression: the text is read as a pattern. Alt+R'],
    ]);
  });

  it('has no link where the host has no Filter Syntax page', () => {
    render(<Surface />);
    expect(openCard().querySelector('.oh-info-popover-header-link')).toBeNull();
  });

  it('links to the host’s Filter Syntax page where it has one', () => {
    const openDocs = vi.fn();
    render(
      <FilterSyntaxDocsProvider value={openDocs}>
        <Surface />
      </FilterSyntaxDocsProvider>,
    );
    const link = openCard().querySelector<HTMLButtonElement>('.oh-info-popover-header-link');
    expect(link?.textContent).toBe('More information');
    if (link) fireEvent.click(link);
    expect(openDocs).toHaveBeenCalledTimes(1);
  });

  it('says a surface’s own line under the summary, and nothing there without one', () => {
    const view = render(<Surface syntaxNote="This filter also takes key:value terms, such as status-code:404." />);
    expect(openCard().querySelector('.oh-info-popover-description')?.textContent).toBe(
      'This filter also takes key:value terms, such as status-code:404.',
    );
    view.unmount();
    render(<Surface />);
    expect(openCard().querySelector('.oh-info-popover-description')).toBeNull();
  });

  it('does not toggle anything, nor take the typed text, when pressed', () => {
    render(<Surface text="token" />);
    openCard();
    for (const name of NAMES) {
      expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('false');
    }
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('token');
  });
});
