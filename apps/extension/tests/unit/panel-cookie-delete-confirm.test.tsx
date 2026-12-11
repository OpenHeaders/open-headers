// @vitest-environment jsdom
/**
 * A jar cookie's bin asks before it deletes — a small popover anchored
 * to the bin, in a request's Cookies tab and in Storage → Cookies alike:
 * the press alone deletes nothing, the question names the cookie, Cancel
 * leaves it, and Delete removes that row's cookie once. A scroll of a list
 * the bin sits in closes the question.
 */

import { CookieSection } from '@openheaders/ui/panel/components/detail/cookies/CookieSection';
import { CookiesSection } from '@openheaders/ui/panel/components/storage/CookiesSection';
import type { CookieRow } from '@openheaders/ui/panel/data/cookies/cookie-model';
import type { ScopedJarCookie } from '@openheaders/ui/panel/data/cookies/site-jar-union';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

/** Both surfaces measure through one; jsdom has none. */
class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const QUESTION = 'Delete cookie “sid”?';

function requestRow(over: Partial<CookieRow> = {}): CookieRow {
  return {
    name: 'sid',
    value: 'abc',
    direction: 'request',
    attribution: 'request-jar',
    id: 'sid',
    size: 6,
    domain: 'openheaders.io',
    path: '/',
    ...over,
  };
}

function renderRequestTable(rows: CookieRow[], onDelete: (row: CookieRow) => void): void {
  render(
    <CookieSection
      label="Request Cookies"
      direction="request"
      rows={rows}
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
      columnWidths={[{}, vi.fn()]}
      onMakeRule={vi.fn()}
      writable={true}
      ruleTouched={false}
      scopeUrl="https://openheaders.io/"
      onApplyEdit={vi.fn().mockResolvedValue(true)}
      onDelete={onDelete}
    />,
  );
}

function jarCookie(over: Partial<ScopedJarCookie> = {}): ScopedJarCookie {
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

describe('the bin of a request’s Cookies row', () => {
  it('asks in a popover that names the cookie, and deletes nothing on the press alone', async () => {
    const onDelete = vi.fn();
    renderRequestTable([requestRow()], onDelete);
    const bin = screen.getByLabelText('Delete cookie');
    const holder = bin.closest('.dt-cookie-delete-trigger');
    expect(holder?.hasAttribute('data-open')).toBe(false);
    fireEvent.click(bin);
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    expect(
      screen.getByText('This removes it from the browser cookie jar. The page will stop sending it.'),
    ).toBeTruthy();
    expect(onDelete).not.toHaveBeenCalled();
    // The bin's holder says the question is open — the row keeps its actions by it.
    expect(holder?.hasAttribute('data-open')).toBe(true);
  });

  it('leaves the cookie on Cancel', async () => {
    const onDelete = vi.fn();
    renderRequestTable([requestRow()], onDelete);
    fireEvent.click(screen.getByLabelText('Delete cookie'));
    fireEvent.click(await screen.findByText('Cancel'));
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('deletes the row’s own cookie once on Delete', async () => {
    const onDelete = vi.fn();
    const kept = requestRow({ id: 'other', name: 'theme' });
    const gone = requestRow();
    renderRequestTable([kept, gone], onDelete);
    fireEvent.click(screen.getAllByLabelText('Delete cookie')[1]);
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    fireEvent.click(screen.getByText('Delete'));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(gone);
  });
});

describe('the bin of a Storage → Cookies row', () => {
  it('asks the same question, and deletes nothing on the press alone', async () => {
    const onDelete = vi.fn();
    render(
      <CookiesSection
        cookies={[jarCookie()]}
        writable={true}
        onApplyEdit={vi.fn().mockResolvedValue(true)}
        onDelete={onDelete}
      />,
    );
    fireEvent.click(screen.getByLabelText('Delete cookie sid'));
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Cancel'));
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('deletes the row’s own cookie once on Delete, and never opens the cookie’s tab', async () => {
    const onDelete = vi.fn();
    const onOpen = vi.fn();
    const cookie = jarCookie();
    render(
      <CookiesSection
        cookies={[cookie]}
        writable={true}
        onApplyEdit={vi.fn().mockResolvedValue(true)}
        onDelete={onDelete}
        onOpen={onOpen}
        isActive={() => false}
      />,
    );
    fireEvent.click(screen.getByLabelText('Delete cookie sid'));
    fireEvent.click(await screen.findByText('Delete'));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(cookie);
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('a scroll under an open question', () => {
  function openStorageQuestion(onDelete: () => void): { bin: HTMLElement; holder: Element; list: HTMLElement } {
    const { container } = render(
      <CookiesSection
        cookies={[jarCookie()]}
        writable={true}
        onApplyEdit={vi.fn().mockResolvedValue(true)}
        onDelete={onDelete}
      />,
    );
    const bin = screen.getByLabelText('Delete cookie sid');
    const holder = bin.closest('.dt-cookie-delete-trigger');
    if (holder === null) throw new Error('no holder');
    fireEvent.click(bin);
    return { bin, holder, list: container };
  }

  it('closes it at a scroll of a list its bin sits in, and deletes nothing', async () => {
    const onDelete = vi.fn();
    const { bin, holder, list } = openStorageQuestion(onDelete);
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    expect(holder.hasAttribute('data-open')).toBe(true);

    fireEvent.scroll(list);

    expect(holder.hasAttribute('data-open')).toBe(false);
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
    expect(onDelete).not.toHaveBeenCalled();
    // The bin asks again.
    fireEvent.click(bin);
    await waitFor(() => expect(holder.hasAttribute('data-open')).toBe(true));
  });

  it('stays open at a scroll of something its bin is not in', async () => {
    const { holder } = openStorageQuestion(vi.fn());
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    const elsewhere = document.createElement('div');
    document.body.appendChild(elsewhere);

    fireEvent.scroll(elsewhere);
    fireEvent.scroll(screen.getByText(QUESTION));

    expect(holder.hasAttribute('data-open')).toBe(true);
    elsewhere.remove();
  });

  it('closes in a request’s Cookies tab the same way', async () => {
    const onDelete = vi.fn();
    renderRequestTable([requestRow()], onDelete);
    const bin = screen.getByLabelText('Delete cookie');
    const holder = bin.closest('.dt-cookie-delete-trigger');
    const table = bin.closest('table');
    if (holder === null || table === null) throw new Error('no holder or no table');
    fireEvent.click(bin);
    expect(await screen.findByText(QUESTION)).toBeTruthy();

    fireEvent.scroll(table);

    expect(holder.hasAttribute('data-open')).toBe(false);
    expect(onDelete).not.toHaveBeenCalled();
  });
});
