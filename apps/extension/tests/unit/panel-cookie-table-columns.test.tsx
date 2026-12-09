// @vitest-environment jsdom
/**
 * A request's Cookies tables — draggable columns. Response Cookies and
 * Request Cookies are two tables drawn from one column model under one
 * set of widths: the status rail and the Value column have no grip, a
 * divider dragged in either table moves both, a column grows only as
 * far as the Value column can give, Escape and a double-click put a
 * column back, and the widths are the same in every request's tab when
 * the panel holds them.
 */

import { CookieSection } from '@openheaders/ui/panel/components/detail/cookies/CookieSection';
import { REQUEST_COOKIES_TABLE } from '@openheaders/ui/panel/components/detail/cookies/cookie-table-columns';
import { ColumnWidthsProvider, useColumnWidthsFor } from '@openheaders/ui/panel/components/held-column-widths';
import { paneGridTemplate, paneGripEdge } from '@openheaders/ui/panel/components/pane-grid-columns';
import type { CookieRow } from '@openheaders/ui/panel/data/cookies/cookie-model';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const MODEL = REQUEST_COOKIES_TABLE;

describe('the request Cookies table’s column model', () => {
  it('has one column that takes the spare room, and a rail that is never dragged', () => {
    expect(MODEL.columns.filter((column) => column.stretch).map((column) => column.key)).toEqual(['value']);
    expect(MODEL.columns.filter((column) => column.fixed).map((column) => column.key)).toEqual(['status']);
  });

  it('puts no grip on the rail or on Value, one on the end of Name and on the start of every column after Value', () => {
    expect(MODEL.columns.map((column) => paneGripEdge(MODEL, column.key))).toEqual([
      null,
      'end',
      null,
      'start',
      'start',
      'start',
      'start',
    ]);
  });

  it('resolves to its own tracks until a column is dragged, each with a floor', () => {
    expect(paneGridTemplate(MODEL, {})).toBe(
      '22px minmax(64px, 26%) minmax(64px, 1fr) minmax(64px, 180px) minmax(76px, 90px) 56px 56px',
    );
  });

  it('turns a dragged width into a track that may still give way to its floor', () => {
    expect(paneGridTemplate(MODEL, { name: 255, size: 80 })).toBe(
      '22px minmax(64px, 255px) minmax(64px, 1fr) minmax(64px, 180px) minmax(76px, 90px) minmax(56px, 80px) 56px',
    );
  });

  it('never sizes the rail or the Value column from a held width', () => {
    expect(paneGridTemplate(MODEL, { status: 80, value: 300 })).toBe(paneGridTemplate(MODEL, {}));
  });
});

function makeRow(over: Partial<CookieRow> = {}): CookieRow {
  return {
    name: 'sid',
    value: 'abc',
    direction: 'request',
    attribution: 'request-jar',
    id: 'sid',
    size: 6,
    ...over,
  };
}

/** The two tables as the Cookies tab draws them: one set of widths for both. */
function CookieTables() {
  const columnWidths = useColumnWidthsFor(MODEL.id);
  const section = (direction: 'request' | 'response') => (
    <CookieSection
      label={direction === 'response' ? 'Response Cookies' : 'Request Cookies'}
      direction={direction}
      rows={[
        makeRow(
          direction === 'response' ? { direction, attribution: 'response-set', id: 'set' } : { direction, id: 'sent' },
        ),
      ]}
      problemNames={new Set()}
      droppedNames={new Set()}
      pageOrigin={null}
      compiledQuery={[]}
      sortMode="original"
      expiresFormat="relative"
      decodeValues={false}
      showChips={true}
      groupByRole={false}
      now={0}
      columnWidths={columnWidths}
      onMakeRule={vi.fn()}
      writable={false}
      ruleTouched={false}
      scopeUrl="https://openheaders.io/"
      onApplyEdit={vi.fn().mockResolvedValue(true)}
      onDelete={vi.fn()}
    />
  );
  return (
    <>
      {section('response')}
      {section('request')}
    </>
  );
}

function tables(): HTMLElement[] {
  return screen.getAllByRole('table');
}

/** The template a table hands its head and rows. */
function template(table: HTMLElement): string {
  return table.style.getPropertyValue('--dt-cookie-cols');
}

function grip(table: HTMLElement, column: string): HTMLElement {
  return within(table).getByRole('button', { name: `Resize ${column} column` });
}

/** A drag of a grip from x=300 by `dx`, the pointer still down. */
function dragBy(handle: HTMLElement, dx: number): void {
  fireEvent(handle, new MouseEvent('pointerdown', { bubbles: true, clientX: 300 }));
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 300 + dx }));
  });
}

function release(): void {
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
}

/** A section measures its head row through one; jsdom has none. */
class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

describe('a request Cookies table’s column drag', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    // jsdom lays nothing out: every head cell starts 100px wide.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 100,
      height: 20,
      top: 0,
      left: 0,
      right: 100,
      bottom: 20,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.classList.remove('dt-resizing-col');
  });

  it('draws both tables from the model, each with a grip on every column but the rail and Value', () => {
    render(<CookieTables />);
    expect(tables()).toHaveLength(2);
    for (const table of tables()) {
      expect(template(table)).toBe(paneGridTemplate(MODEL, {}));
      expect(within(table).getAllByRole('columnheader')).toHaveLength(MODEL.columns.length);
      expect(within(table).getAllByRole('button', { name: /^Resize .* column$/ })).toHaveLength(5);
      expect(within(table).queryByRole('button', { name: 'Resize Value column' })).toBeNull();
      expect(grip(table, 'Name').className).toBe('dt-col-resizer');
      for (const column of ['Scope', 'Expires', 'Size', 'Sec']) {
        expect(grip(table, column).className).toBe('dt-col-resizer dt-col-resizer--start');
      }
    }
  });

  it('a divider dragged in one table moves both', () => {
    render(<CookieTables />);
    const [response, request] = tables();
    dragBy(grip(request, 'Name'), 30);
    release();
    expect(template(request)).toBe(paneGridTemplate(MODEL, { name: 130 }));
    expect(template(response)).toBe(paneGridTemplate(MODEL, { name: 130 }));
    // A column after Value grows as its divider is dragged back — from the other table.
    dragBy(grip(response, 'Scope'), -30);
    release();
    expect(template(request)).toBe(paneGridTemplate(MODEL, { name: 130, scope: 130 }));
    expect(template(response)).toBe(template(request));
  });

  it('stops a column where the Value column reaches its floor, and at its own floor the other way', () => {
    render(<CookieTables />);
    const [, request] = tables();
    // The Value head is 100 wide over a floor of 64: 36 to give.
    dragBy(grip(request, 'Name'), 300);
    release();
    expect(template(request)).toBe(paneGridTemplate(MODEL, { name: 136 }));
    dragBy(grip(request, 'Expires'), 500);
    release();
    expect(template(request)).toBe(paneGridTemplate(MODEL, { name: 136, expires: 76 }));
  });

  it('puts a column back on Escape mid-drag, and on a double-click of its grip in either table', () => {
    render(<CookieTables />);
    const [response, request] = tables();
    dragBy(grip(request, 'Name'), 40);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(template(request)).toBe(paneGridTemplate(MODEL, {}));

    dragBy(grip(request, 'Size'), -20);
    release();
    expect(template(response)).toBe(paneGridTemplate(MODEL, { size: 120 }));
    fireEvent.doubleClick(grip(response, 'Size'));
    expect(template(request)).toBe(paneGridTemplate(MODEL, {}));
  });

  it('keeps the widths for every request’s tab, and through a tab’s unmount, when the panel holds them', () => {
    const { rerender } = render(
      <ColumnWidthsProvider>
        <CookieTables />
        <CookieTables />
      </ColumnWidthsProvider>,
    );
    expect(tables()).toHaveLength(4);
    dragBy(grip(tables()[1], 'Scope'), -30);
    release();
    for (const table of tables()) expect(template(table)).toBe(paneGridTemplate(MODEL, { scope: 130 }));

    rerender(<ColumnWidthsProvider>{null}</ColumnWidthsProvider>);
    expect(screen.queryByRole('table')).toBeNull();
    rerender(
      <ColumnWidthsProvider>
        <CookieTables />
      </ColumnWidthsProvider>,
    );
    for (const table of tables()) expect(template(table)).toBe(paneGridTemplate(MODEL, { scope: 130 }));
  });

  it('a tab drawn with no holder above keeps its own widths, and loses them with its mount', () => {
    const { unmount } = render(<CookieTables />);
    dragBy(grip(tables()[1], 'Scope'), -30);
    release();
    unmount();
    render(<CookieTables />);
    for (const table of tables()) expect(template(table)).toBe(paneGridTemplate(MODEL, {}));
  });
});
