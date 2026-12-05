// @vitest-environment jsdom
/**
 * Storage tool window — draggable columns. The column models (each
 * grid's tracks, the one column that takes the spare room, which edge
 * of a header cell carries its grip), the template a person's dragged
 * widths resolve to, and the drag itself on a rendered grid: a divider
 * before the stretch column sizes the column before it, a divider after
 * it sizes the column after it, a column grows only as far as the
 * stretch one can give, Escape and a double-click put a column back, and the widths outlive the section's own mount when the Storage
 * tool window holds them.
 */

import { CookiesSection } from '@openheaders/ui/panel/components/storage/CookiesSection';
import {
  CACHES_GRID,
  COOKIES_GRID,
  DOM_GRID,
  DOM_ORIGINS_GRID,
  IDB_GRID,
  storageGridTemplate,
  storageGripEdge,
  storageGrowRoom,
} from '@openheaders/ui/panel/components/storage/storage-grid-columns';
import { StorageGridWidthsProvider } from '@openheaders/ui/panel/components/storage/use-storage-grid-columns';
import type { ScopedJarCookie } from '@openheaders/ui/panel/data/cookies/site-jar-union';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const MODELS = [DOM_GRID, DOM_ORIGINS_GRID, COOKIES_GRID, IDB_GRID, CACHES_GRID];

describe('storage grid column models', () => {
  it('gives every grid exactly one column that takes the spare room', () => {
    for (const model of MODELS) {
      expect(model.columns.filter((column) => column.stretch)).toHaveLength(1);
    }
  });

  it('resolves to the model’s own tracks until a column is dragged', () => {
    expect(storageGridTemplate(COOKIES_GRID, {})).toBe(
      'minmax(90px, 18%) minmax(0, 1fr) minmax(90px, 18%) minmax(104px, 18%) minmax(52px, auto) 52px',
    );
    expect(storageGridTemplate(DOM_GRID, {})).toBe('minmax(120px, 30%) 1fr');
    expect(storageGridTemplate(DOM_ORIGINS_GRID, {})).toBe('minmax(110px, 24%) minmax(0, 1fr) minmax(170px, 34%)');
    expect(storageGridTemplate(IDB_GRID, {})).toBe('minmax(120px, 30%) 1fr');
    expect(storageGridTemplate(CACHES_GRID, {})).toBe('minmax(0, 1fr) 76px 64px minmax(120px, auto)');
  });

  it('turns a dragged width into a track that may still give way to its floor, the stretch column holding its own', () => {
    expect(storageGridTemplate(COOKIES_GRID, { scope: 200 })).toBe(
      'minmax(90px, 18%) minmax(60px, 1fr) minmax(60px, 200px) minmax(104px, 18%) minmax(52px, auto) 52px',
    );
    // Never under the floor.
    expect(storageGridTemplate(COOKIES_GRID, { name: 10 })).toBe(
      'minmax(60px, 60px) minmax(60px, 1fr) minmax(90px, 18%) minmax(104px, 18%) minmax(52px, auto) 52px',
    );
  });

  it('lets a column grow by what the stretch column holds above its floor, and by nothing under it', () => {
    expect(storageGrowRoom(COOKIES_GRID, 200)).toBe(140);
    expect(storageGrowRoom(COOKIES_GRID, 60)).toBe(0);
    expect(storageGrowRoom(COOKIES_GRID, 20)).toBe(0);
  });

  it('never fixes the stretch column, whatever width is held for it', () => {
    expect(storageGridTemplate(COOKIES_GRID, { value: 300 })).toBe(storageGridTemplate(COOKIES_GRID, {}));
  });

  it('puts a grip on the end of a column before the stretch one, on the start of one after it, and none on it', () => {
    expect(COOKIES_GRID.columns.map((column) => storageGripEdge(COOKIES_GRID, column.key))).toEqual([
      'end',
      null,
      'start',
      'start',
      'start',
      'start',
    ]);
    expect(DOM_ORIGINS_GRID.columns.map((column) => storageGripEdge(DOM_ORIGINS_GRID, column.key))).toEqual([
      'end',
      null,
      'start',
    ]);
    expect(CACHES_GRID.columns.map((column) => storageGripEdge(CACHES_GRID, column.key))).toEqual([
      null,
      'start',
      'start',
      'start',
    ]);
    expect(storageGripEdge(DOM_GRID, 'key')).toBe('end');
    expect(storageGripEdge(IDB_GRID, 'value')).toBeNull();
    expect(storageGripEdge(IDB_GRID, 'no-such-column')).toBeNull();
  });
});

function makeCookie(over: Partial<ScopedJarCookie> = {}): ScopedJarCookie {
  return {
    scopeUrl: 'https://openheaders.io/',
    name: 'sid',
    value: 'abc',
    domain: 'openheaders.io',
    path: '/',
    hostOnly: true,
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    session: true,
    sendable: true,
    ...over,
  };
}

function Cookies() {
  return (
    <CookiesSection
      cookies={[makeCookie()]}
      writable={false}
      onApplyEdit={vi.fn().mockResolvedValue(true)}
      onDelete={vi.fn()}
    />
  );
}

/** The template the grid hands its header and rows. */
function template(): string {
  return screen.getByRole('grid').style.getPropertyValue('--dt-storage-cols');
}

function grip(column: string): HTMLElement {
  return screen.getByRole('button', { name: `Resize ${column} column` });
}

/** A drag of `column`'s grip from x=300 by `dx`, the pointer still down. */
function dragBy(column: string, dx: number): void {
  fireEvent(grip(column), new MouseEvent('pointerdown', { bubbles: true, clientX: 300 }));
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 300 + dx }));
  });
}

function release(): void {
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
}

describe('a Storage grid’s column drag', () => {
  beforeEach(() => {
    // jsdom lays nothing out: every header cell starts 100px wide.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 100,
      height: 22,
      top: 0,
      left: 0,
      right: 100,
      bottom: 22,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.classList.remove('dt-resizing-col');
  });

  it('draws a grip on every column but the one that takes the spare room', () => {
    render(<Cookies />);
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, {}));
    for (const column of ['Name', 'Domain · Path', 'Partition', 'Expires', 'Sec']) expect(grip(column)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Resize Value column' })).toBeNull();
    expect(grip('Name').className).toBe('dt-col-resizer');
    expect(grip('Domain · Path').className).toBe('dt-col-resizer dt-col-resizer--start');
  });

  it('grows a column before the stretch one as its divider is dragged forward', () => {
    render(<Cookies />);
    dragBy('Name', 40);
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, { name: 140 }));
    expect(document.body.classList.contains('dt-resizing-col')).toBe(true);
    release();
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, { name: 140 }));
    expect(document.body.classList.contains('dt-resizing-col')).toBe(false);
  });

  it('grows a column after the stretch one as its divider is dragged back', () => {
    render(<Cookies />);
    dragBy('Domain · Path', -40);
    release();
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, { scope: 140 }));
    // Forward again, past its floor: the floor holds.
    dragBy('Domain · Path', 500);
    release();
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, { scope: 60 }));
  });

  it('stops a column where the stretch one reaches its floor', () => {
    render(<Cookies />);
    // The Value cell is 100 wide over a floor of 60: 40 to give, on either side of it.
    dragBy('Name', 90);
    release();
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, { name: 140 }));
    dragBy('Domain · Path', -300);
    release();
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, { name: 140, scope: 140 }));
  });

  it('puts a column back on Escape mid-drag, and on a double-click of its grip', () => {
    render(<Cookies />);
    dragBy('Name', 40);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, {}));

    dragBy('Expires', -30);
    release();
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, { expires: 130 }));
    fireEvent.doubleClick(grip('Expires'));
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, {}));
  });

  it('keeps the dragged widths through the section’s own unmount when the tool window holds them', () => {
    const { rerender } = render(
      <StorageGridWidthsProvider>
        <Cookies />
      </StorageGridWidthsProvider>,
    );
    dragBy('Domain · Path', -40);
    release();
    rerender(<StorageGridWidthsProvider>{null}</StorageGridWidthsProvider>);
    expect(screen.queryByRole('grid')).toBeNull();
    rerender(
      <StorageGridWidthsProvider>
        <Cookies />
      </StorageGridWidthsProvider>,
    );
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, { scope: 140 }));
  });

  it('a grid drawn outside the tool window keeps its own widths, and loses them with its mount', () => {
    const { unmount } = render(<Cookies />);
    dragBy('Domain · Path', -40);
    release();
    unmount();
    render(<Cookies />);
    expect(template()).toBe(storageGridTemplate(COOKIES_GRID, {}));
  });
});
