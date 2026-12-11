// @vitest-environment jsdom
/**
 * CookieEditPopover — the quick-edit popover's live edit-mode tier.
 * With a document binding the popover syncs its canonical against the
 * jar while open (clean fields silently adopt external changes, touched
 * fields keep their drafts), surfaces genuine both-sides divergence
 * through the shared conflict tier (chips), notes a cookie deleted
 * underneath (Save writes it back), and escalates to the full
 * editor-tab document via the footer's "Open in new tab" link. The
 * link moves the form into a tab: on a host whose tabs take a hand-off
 * it carries an edit's unsaved fields and a new cookie's whole form; on
 * a host without one it waits for a clean form, so drafts are never
 * silently lost.
 *
 * A form that holds changes is kept when its popover closes: it is as
 * it was left when opened again, ends with its Save or the footer's
 * Discard, and claims the save chord only while it is shown.
 *
 * The trigger's holder says when the form is shown — a row keeps its
 * hover actions under an open form by it.
 *
 * A new cookie at a place a cookie already holds says before the Save
 * that it replaces that cookie, and the sentence ends in a link that
 * shows that cookie's row in Storage where the host can show one. So
 * does every other sentence that names a cookie the jar holds: the
 * Secure one that holds a write back, the one at the place a move asks
 * for, the two a move left, the ones a pasted list would write onto.
 *
 * Every sentence on what Save does is drawn in the form's foot, over
 * the buttons and outside what scrolls.
 *
 * One pasted name and value is held against the jar as each of a pasted
 * list is: a name the page is already sent fills the form as that cookie
 * with the new value. Under a pasted list, one sentence for each kind of
 * cookie it holds says what Save does with that kind.
 */

import {
  CookieEditPopover,
  type CookieEditPopoverDocument,
} from '@openheaders/ui/panel/components/detail/cookies/CookieEditPopover';
import type { CookiePasteBatchHost } from '@openheaders/ui/panel/components/detail/cookies/useCookiePasteBatch';
import { deleteKeyForRow, emptyEditForm, jarCookieToEditForm } from '@openheaders/ui/panel/data/cookies/cookie-edit';
import {
  __resetCookieJarCacheForTests,
  invalidateJarCache,
  jarCookieRowKey,
  type SiteJarCookie,
  setCookieJarWriter,
  setSiteCookieJarFetcher,
} from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { jarToRow } from '@openheaders/ui/panel/data/cookies/cookie-model';
import {
  StorageRevealIntentProvider,
  useRegisterCookieRevealer,
} from '@openheaders/ui/panel/data/storage-reveal-intent';
// The popover's save chord reads `keyboard.save` from the settings
// registry — import the schema barrel for its side effects.
import '@openheaders/ui/workbench/settings/schema';
import { getTranslator, loadCatalog } from '@openheaders/i18n';
import { LocaleContext } from '@openheaders/ui/context/LocaleContext';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The conflict chip's resolve popover rides antd Popover →
// rc-resize-observer; jsdom doesn't ship a ResizeObserver.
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

// Same seams the cookie-document suite stubs: the form's TemplateInputs
// and the variable resolver are out of scope — a plain controlled input
// keyed by placeholder keeps the popover's own logic under test.
vi.mock('@openheaders/ui/workbench/components/template-input', () => ({
  TemplateInput: ({
    value,
    onChange,
    placeholder,
  }: {
    value?: string;
    onChange?: (next: string) => void;
    placeholder?: string;
  }) => <input aria-label={placeholder} value={value ?? ''} onChange={(e) => onChange?.(e.target.value)} />,
}));

vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolver: () => ({ resolveTemplate: (raw: string) => ({ result: raw }) }),
}));

const SCOPE_URL = 'https://openheaders.io/';

function makeJarCookie(over: Partial<SiteJarCookie> = {}): SiteJarCookie {
  return {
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
    // Chrome jar entries always carry a storeId — the identity match
    // must survive it on both the storage- and detail-derived keys.
    storeId: '0',
    ...over,
  };
}

const COOKIE = makeJarCookie();

function renderEditPopover(
  document?: CookieEditPopoverDocument,
  onSubmit = vi.fn().mockResolvedValue({ cookie: COOKIE }),
) {
  render(
    <AntApp>
      <CookieEditPopover mode="edit" canonical={jarCookieToEditForm(COOKIE)} document={document} onSubmit={onSubmit}>
        <button type="button">Edit</button>
      </CookieEditPopover>
    </AntApp>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
}

function bindingFor(onOpen?: () => void): CookieEditPopoverDocument {
  // The key exactly as the request-detail Cookies tab derives it (from
  // the enriched ROW, not the jar entry) — the sync's identity match
  // must hold across that derivation (the storeId regression).
  const cookieKey = deleteKeyForRow(jarToRow(COOKIE, 'request', 'request-jar'));
  return { scopeUrl: SCOPE_URL, cookieKey, ...(onOpen ? { onOpen } : {}) };
}

function valueInput(): HTMLInputElement {
  return screen.getByLabelText('value or {{variable}}') as HTMLInputElement;
}

beforeEach(() => {
  __resetCookieJarCacheForTests();
  setSiteCookieJarFetcher(vi.fn(() => Promise.resolve<readonly SiteJarCookie[]>([COOKIE])));
});

afterEach(() => {
  cleanup();
  __resetCookieJarCacheForTests();
});

describe('Open in new tab link', () => {
  it('renders in edit mode with a document binding; clicking opens the document and closes the popover', async () => {
    const onOpen = vi.fn();
    renderEditPopover(bindingFor(onOpen));

    const link = await screen.findByRole('button', { name: 'Open in new tab →' });
    fireEvent.click(link);
    expect(onOpen).toHaveBeenCalledTimes(1);
    // jsdom never fires motion events, so destroyOnHidden can't unmount
    // the body here — closed shows as the leave/hidden popover classes.
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
  });

  it('waits for a clean form on a host that takes no hand-off — drafts are never silently lost', async () => {
    renderEditPopover(bindingFor(vi.fn()));

    const link = await screen.findByRole('button', { name: 'Open in new tab →' });
    expect(link.hasAttribute('disabled')).toBe(false);

    fireEvent.change(valueInput(), { target: { value: 'draft' } });
    expect(link.hasAttribute('disabled')).toBe(true);

    fireEvent.change(valueInput(), { target: { value: 'abc' } });
    expect(link.hasAttribute('disabled')).toBe(false);
  });

  it('carries an edit’s unsaved fields on a host that takes the hand-off, and the popover’s form ends there', async () => {
    const onOpen = vi.fn();
    const onOpenWithEdits = vi.fn();
    renderEditPopover({ ...bindingFor(onOpen), onOpenWithEdits });

    const link = await screen.findByRole('button', { name: 'Open in new tab →' });
    fireEvent.change(valueInput(), { target: { value: 'draft' } });
    expect(link.hasAttribute('disabled')).toBe(false);
    fireEvent.click(link);

    expect(onOpenWithEdits).toHaveBeenCalledTimes(1);
    expect(onOpenWithEdits.mock.calls[0][0]).toMatchObject({ name: 'sid', value: 'draft' });
    expect(onOpen).not.toHaveBeenCalled();
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
    // The tab holds the edits now: the popover opens on the jar's value again.
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await waitFor(() => expect(valueInput().value).toBe('abc'));
  });

  it('opens a clean form from the jar even where edits could be carried', async () => {
    const onOpen = vi.fn();
    const onOpenWithEdits = vi.fn();
    renderEditPopover({ ...bindingFor(onOpen), onOpenWithEdits });

    fireEvent.click(await screen.findByRole('button', { name: 'Open in new tab →' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpenWithEdits).not.toHaveBeenCalled();
  });

  it('moves a new cookie’s form into a draft tab, and the next new cookie starts empty', async () => {
    const onOpenDraft = vi.fn();
    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
          onOpenDraft={onOpenDraft}
          onSubmit={vi.fn().mockResolvedValue({ cookie: COOKIE })}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    const link = await screen.findByRole('button', { name: 'Open in new tab →' });
    const name = screen.getByLabelText('cookie name') as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'fresh' } });
    fireEvent.change(valueInput(), { target: { value: 'typed' } });
    fireEvent.click(link);

    expect(onOpenDraft).toHaveBeenCalledTimes(1);
    expect(onOpenDraft.mock.calls[0][0]).toMatchObject({ name: 'fresh', value: 'typed', domain: 'openheaders.io' });
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect((screen.getByLabelText('cookie name') as HTMLInputElement).value).toBe(''));
  });

  it('absent without an onOpen escalation, and absent in add mode', async () => {
    renderEditPopover(bindingFor());
    await screen.findByText('Edit cookie');
    expect(screen.queryByRole('button', { name: 'Open in new tab →' })).toBeNull();
    cleanup();

    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm()}
          onSubmit={vi.fn().mockResolvedValue({ cookie: COOKIE })}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await screen.findByText('Add cookie');
    expect(screen.queryByRole('button', { name: 'Open in new tab →' })).toBeNull();
  });
});

describe('paste row (add mode)', () => {
  const PASTE_LABEL = 'Paste a cookie header or code';

  function renderAddPopover(onSubmit = vi.fn().mockResolvedValue({ cookie: COOKIE })) {
    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
          onSubmit={onSubmit}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    return onSubmit;
  }

  function paste(text: string): void {
    fireEvent.paste(screen.getByLabelText(PASTE_LABEL), { clipboardData: { getData: () => text } });
  }

  function nameInput(): HTMLInputElement {
    return screen.getByLabelText('cookie name') as HTMLInputElement;
  }

  function flag(name: RegExp): string | null {
    return screen.getByRole('switch', { name }).getAttribute('aria-checked');
  }

  const CHIP_TITLE = 'Replaced by the paste — click to compare';

  /** The form field whose label reads `label` (Name, Path, SameSite…). */
  function fieldOf(label: string): HTMLElement {
    return screen
      .getByText(label, { selector: '.dt-cookie-edit-label' })
      .closest('.dt-cookie-edit-field') as HTMLElement;
  }

  function chipIn(scope: HTMLElement): HTMLElement {
    return within(scope).getByTitle(CHIP_TITLE);
  }

  it('holds Save and says why when the pasted cookie has already expired', async () => {
    const onSubmit = renderAddPopover();
    await screen.findByText('Add cookie');

    paste('document.cookie = "username=John Doe; expires=Thu, 18 Dec 2013 12:00:00 UTC; path=/"');

    expect(nameInput().value).toBe('username');
    expect(screen.getByText('This expiry is already past — the browser would store nothing.')).toBeTruthy();
    const save = screen.getByRole('button', { name: /Save$/ }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(save);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps the form open and says why when the browser refuses the write', async () => {
    const onSubmit = renderAddPopover(
      vi.fn().mockResolvedValue({ cookie: null, error: 'Failed to parse or set cookie named "session".' }),
    );
    await screen.findByText('Add cookie');

    paste('session=abc123');
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Not saved — Failed to parse or set cookie named "session".')).toBeTruthy();
    expect(nameInput().value).toBe('session');
  });

  it('fills every field from a pasted Set-Cookie line and saves what it stated', async () => {
    const onSubmit = renderAddPopover();
    await screen.findByText('Add cookie');

    paste('session=abc123; Domain=.openheaders.io; Path=/account; HttpOnly; SameSite=Strict');

    expect(nameInput().value).toBe('session');
    expect(valueInput().value).toBe('abc123');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/account');
    expect(flag(/HttpOnly/)).toBe('true');
    expect(flag(/Secure/)).toBe('false');
    expect(flag(/Host-only/)).toBe('false');
    expect(screen.getByText('Filled the whole cookie')).toBeTruthy();
    expect((screen.getByLabelText(PASTE_LABEL) as HTMLInputElement).value).toBe('');

    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'session',
      value: 'abc123',
      domain: 'openheaders.io',
      path: '/account',
      hostOnly: false,
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
    });
  });

  it('a pasted pair fills Name and Value only', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste('session=abc123');

    expect(nameInput().value).toBe('session');
    expect(valueInput().value).toBe('abc123');
    expect(flag(/Secure/)).toBe('true');
    expect(flag(/Host-only/)).toBe('true');
    expect(screen.getByText('Filled Name and Value')).toBeTruthy();
  });

  it('Undo all restores the form as it stood before the paste', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'draft' } });

    paste('session=abc123; Path=/account; Secure');
    expect(nameInput().value).toBe('session');

    fireEvent.click(screen.getByRole('button', { name: 'Undo all' }));
    expect(nameInput().value).toBe('draft');
    expect(valueInput().value).toBe('');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/');
    expect(screen.queryByText('Filled the whole cookie')).toBeNull();
  });

  it('Undo all keeps a field edited since the paste', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'draft' } });

    paste('session=abc123; Path=/account; Secure');
    fireEvent.change(valueInput(), { target: { value: 'kept-by-hand' } });
    fireEvent.click(screen.getByRole('button', { name: 'Undo all' }));

    expect(nameInput().value).toBe('draft');
    expect(valueInput().value).toBe('kept-by-hand');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/');
  });

  it('an edit accepts that one field — the rest of the fill, and its way back, stand', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste('session=abc123');
    fireEvent.change(valueInput(), { target: { value: 'rotated' } });
    expect(screen.getAllByLabelText('Filled from the paste')).toHaveLength(1);
    expect(screen.getByText('Filled Name and Value')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo all' })).toBeTruthy();

    fireEvent.change(nameInput(), { target: { value: 'renamed' } });
    expect(screen.queryByLabelText('Filled from the paste')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo all' })).toBeNull();
    expect(screen.getByText('Optional — fills the fields below')).toBeTruthy();
  });

  it('chips each field the paste replaced; its popover sets the previous value beside the pasted one', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'draft' } });

    paste('session=abc123; Path=/account; Secure');
    // Name, Path, SameSite were replaced. Value was blank — nothing to go
    // back to, so it carries the plain mark.
    expect(screen.getAllByTitle(CHIP_TITLE)).toHaveLength(3);

    fireEvent.click(chipIn(fieldOf('Name')));
    expect(await screen.findByText('Replaced by the paste')).toBeTruthy();
    expect(screen.getByText('Previous value')).toBeTruthy();
    expect(screen.getByText('draft')).toBeTruthy();
    expect(screen.getByText('Pasted value')).toBeTruthy();
    // The form already holds the pasted value while the popover is open.
    expect(nameInput().value).toBe('session');

    fireEvent.click(screen.getByRole('button', { name: 'Use previous' }));
    expect(nameInput().value).toBe('draft');
    expect(valueInput().value).toBe('abc123');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/account');
    expect(screen.getByText('Filled the whole cookie')).toBeTruthy();
    expect(screen.getAllByTitle(CHIP_TITLE)).toHaveLength(2);
  });

  it('Keep pasted settles a field — the chip gives way to the plain mark, the value stays', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'draft' } });

    paste('session=abc123');
    expect(screen.getAllByLabelText('Filled from the paste')).toHaveLength(1);

    fireEvent.click(chipIn(fieldOf('Name')));
    fireEvent.click(await screen.findByRole('button', { name: 'Keep pasted' }));

    expect(nameInput().value).toBe('session');
    expect(screen.queryByTitle(CHIP_TITLE)).toBeNull();
    expect(screen.getAllByLabelText('Filled from the paste')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Undo all' })).toBeTruthy();
  });

  it('a flag takes its previous value back without the press reaching the switch', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste('session=abc123; HttpOnly');
    expect(flag(/HttpOnly/)).toBe('true');
    expect(flag(/Secure/)).toBe('false');

    const httpOnly = screen.getByRole('switch', { name: /HttpOnly/ }).closest('label') as HTMLElement;
    fireEvent.click(chipIn(httpOnly));
    // Opening the chip is not a press on the toggle.
    expect(flag(/HttpOnly/)).toBe('true');
    fireEvent.click(await screen.findByRole('button', { name: 'Use previous' }));
    expect(flag(/HttpOnly/)).toBe('false');
    expect(flag(/Secure/)).toBe('false');
  });

  it('a second paste keeps the way back to the form as it was last left by hand', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'draft' } });

    paste('session=abc123; Path=/account; Secure');
    paste('token=def456');
    expect(nameInput().value).toBe('token');
    expect(screen.getByText('Filled Name and Value')).toBeTruthy();
    // The first paste's Path still stands, and still knows what it replaced.
    expect(within(fieldOf('Path')).getByTitle(CHIP_TITLE)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Undo all' }));
    expect(nameInput().value).toBe('draft');
    expect(valueInput().value).toBe('');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/');
  });

  it('names what a Set-Cookie line carried that the form ignores, and leaves an expiry already past to the sentence beside Save', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste('session=abc123; Max-Age=0; Priority=High');

    expect(screen.getByText('Filled the whole cookie · ignored: Priority=High')).toBeTruthy();
    expect(screen.getByText('This expiry is already past — the browser would store nothing.')).toBeTruthy();
  });

  it('fills every field from pasted console code, as the browser would take it', async () => {
    const onSubmit = renderAddPopover();
    await screen.findByText('Add cookie');

    paste('document.cookie = "session=abc123; path=/account; SameSite=Strict; theme=dark";');

    expect(nameInput().value).toBe('session');
    expect(valueInput().value).toBe('abc123');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/account');
    expect(flag(/Secure/)).toBe('false');
    expect(flag(/Host-only/)).toBe('true');
    expect(screen.getByText('Filled the whole cookie · ignored: theme=dark')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'session',
      value: 'abc123',
      domain: 'openheaders.io',
      path: '/account',
      hostOnly: true,
      sameSite: 'strict',
    });
  });

  it('fills from the string a console printed, its quotes off', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste("document.cookie\n'session=abc123'");

    expect(nameInput().value).toBe('session');
    expect(valueInput().value).toBe('abc123');
    expect(screen.getByText('Filled Name and Value')).toBeTruthy();
  });

  it('fills what it read of a paste and says how much it did not', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste('document.cookie = "sid=" + token;\ncookieStore.set("session", "abc123");');

    expect(nameInput().value).toBe('session');
    expect(flag(/Secure/)).toBe('true');
    expect(screen.getByText('Filled the whole cookie · not read: 1')).toBeTruthy();

    paste('token=def456');
    expect(screen.getByText('Filled Name and Value')).toBeTruthy();
  });

  it('leaves the fields alone on code it cannot read, and never fills them with the code', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    for (const code of [
      // biome-ignore lint/suspicious/noTemplateCurlyInString: pasted code that interpolates, read as text
      'document.cookie = `sid=${token}; path=/`',
      "curl 'https://openheaders.io/?a=1&b=2' -H 'accept: */*' -b cookies.txt",
      'xhr.setRequestHeader("Cookie", token)',
      'if (document.cookie == "a=1") {}',
    ]) {
      paste(code);
      expect(nameInput().value).toBe('');
      expect(valueInput().value).toBe('');
      expect(screen.getByText('No cookie could be read from this text.')).toBeTruthy();
    }
  });

  it('fills Name and Value from the one cookie a copied request sends', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste("curl 'https://openheaders.io/?a=1' \\\n  -H 'accept: */*' \\\n  -b 'session=abc123' \\\n  --compressed");

    expect(nameInput().value).toBe('session');
    expect(valueInput().value).toBe('abc123');
    expect(flag(/Secure/)).toBe('true');
    expect(screen.getByText('Filled Name and Value')).toBeTruthy();
  });

  it('fills from the Set-Cookie of a whole pasted response, and none of its other headers', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste(
      'HTTP/1.1 200 OK\nCache-Control: max-age=0\nSet-Cookie: session=abc123; Path=/account; HttpOnly\nVary: Cookie',
    );

    expect(nameInput().value).toBe('session');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/account');
    expect(flag(/HttpOnly/)).toBe('true');
    expect(screen.getByText('Filled the whole cookie')).toBeTruthy();
  });

  it('leaves the fields alone on a Cookie header of several cookies and says how many', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'draft' } });

    paste('user=john.doe; tz=Europe%2FMadrid; logged_in=yes');

    expect(nameInput().value).toBe('draft');
    expect(screen.getByText('Several cookies in this text (3) — paste one at a time.')).toBeTruthy();
    expect((screen.getByLabelText(PASTE_LABEL) as HTMLInputElement).value).toBe(
      'user=john.doe; tz=Europe%2FMadrid; logged_in=yes',
    );
  });

  it('leaves the fields alone on unreadable text, and clears the note once the text changes', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste('just some words');
    expect(nameInput().value).toBe('');
    expect(screen.getByText('No cookie could be read from this text.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(PASTE_LABEL), { target: { value: 'session=abc123' } });
    expect(screen.queryByText('No cookie could be read from this text.')).toBeNull();

    fireEvent.keyDown(screen.getByLabelText(PASTE_LABEL), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(nameInput().value).toBe('session');
    expect(valueInput().value).toBe('abc123');
  });

  describe('a refused paste of several lines', () => {
    const TWO = 'Set-Cookie: a=1; Path=/\r\nSet-Cookie: b=2; Path=/account';
    const SHOWN = 'Set-Cookie: a=1; Path=/↵Set-Cookie: b=2; Path=/account';

    function pasteField(): HTMLInputElement {
      return screen.getByLabelText(PASTE_LABEL) as HTMLInputElement;
    }

    function pressEnter(): void {
      fireEvent.keyDown(pasteField(), { key: 'Enter', code: 'Enter', keyCode: 13 });
      fireEvent.keyUp(pasteField(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    }

    it('stays in the one line with a mark where each line broke', async () => {
      renderAddPopover();
      await screen.findByText('Add cookie');

      paste(TWO);

      expect(screen.getByText('Several cookies in this text (2) — paste one at a time.')).toBeTruthy();
      expect(pasteField().value).toBe(SHOWN);
    });

    it('is still its lines after an edit — Enter reads the same two cookies, not the lines run together', async () => {
      renderAddPopover();
      await screen.findByText('Add cookie');
      paste(TWO);

      fireEvent.change(pasteField(), { target: { value: SHOWN.replace('a=1', 'a=9') } });
      expect(pasteField().value).toBe(SHOWN.replace('a=1', 'a=9'));
      pressEnter();

      expect(nameInput().value).toBe('');
      expect(screen.getByText('Several cookies in this text (2) — paste one at a time.')).toBeTruthy();
    });

    it('reads the one line left once the other is cut away, as the cookie that line states', async () => {
      renderAddPopover();
      await screen.findByText('Add cookie');
      paste(TWO);

      fireEvent.change(pasteField(), { target: { value: SHOWN.slice(SHOWN.indexOf('↵') + 1) } });
      pressEnter();

      expect(nameInput().value).toBe('b');
      expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/account');
      expect(screen.getByText('Filled the whole cookie')).toBeTruthy();
      expect(pasteField().value).toBe('');
    });

    it('joins two lines only when their mark is taken out by hand', async () => {
      renderAddPopover();
      await screen.findByText('Add cookie');
      paste('user=john.doe\ntz=Europe%2FMadrid');
      expect(pasteField().value).toBe('user=john.doe↵tz=Europe%2FMadrid');

      fireEvent.change(pasteField(), { target: { value: 'user=john.doe; tz=Europe%2FMadrid' } });
      pressEnter();

      expect(screen.getByText('Several cookies in this text (2) — paste one at a time.')).toBeTruthy();
      expect(pasteField().value).toBe('user=john.doe; tz=Europe%2FMadrid');
    });
  });

  it('says it is optional and what it does before anything is pasted', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    expect(screen.getByText('Optional — fills the fields below')).toBeTruthy();
    expect(screen.queryByLabelText('Filled from the paste')).toBeNull();
  });

  it('marks every field a Set-Cookie line filled — bar Domain when the line left it out', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    const marks = () =>
      screen.queryAllByLabelText('Filled from the paste').length + screen.queryAllByTitle(CHIP_TITLE).length;

    paste('session=abc123; Path=/account; Secure');
    // Name, Value, Path, Expires, SameSite, HttpOnly, Secure, Host-only.
    expect(marks()).toBe(8);
    expect(screen.queryByText('Optional — fills the fields below')).toBeNull();

    paste('session=abc123; Domain=openheaders.io; Path=/account; Secure');
    expect(marks()).toBe(9);
  });

  it('pasting the same text again leaves the standing fill as it is', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'draft' } });

    paste('session=abc123');
    paste('session=abc123');

    expect(screen.getByText('Filled Name and Value')).toBeTruthy();
    fireEvent.click(chipIn(fieldOf('Name')));
    fireEvent.click(await screen.findByRole('button', { name: 'Use previous' }));
    expect(nameInput().value).toBe('draft');
  });

  it('is absent in edit mode — an edit never renames by paste', async () => {
    renderEditPopover(bindingFor());
    await screen.findByText('Edit cookie');
    expect(screen.queryByLabelText(PASTE_LABEL)).toBeNull();
  });
});

describe('paste checklist (add mode, several cookies)', () => {
  const PASTE_LABEL = 'Paste a cookie header or code';
  type BatchSubmit = CookiePasteBatchHost['onSubmit'];

  const saveAll: BatchSubmit = async (edits) => edits.map((edit) => ({ cookie: makeJarCookie({ name: edit.name }) }));

  function renderBatchPopover(onSubmit: BatchSubmit = saveAll) {
    const submit = vi.fn(onSubmit);
    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
          batch={{ scopeUrl: SCOPE_URL, onSubmit: submit }}
          onSubmit={vi.fn().mockResolvedValue({ cookie: COOKIE })}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    return submit;
  }

  function paste(text: string): void {
    fireEvent.paste(screen.getByLabelText(PASTE_LABEL), { clipboardData: { getData: () => text } });
  }

  it('lists every cookie, tags what the jar already holds, and stands Name and Value down', async () => {
    renderBatchPopover();
    await screen.findByText('Add cookie');

    paste('sid=rotated; user=john.doe; tz=Europe%2FMadrid');

    expect(await screen.findByText('Replaces')).toBeTruthy();
    expect(screen.getAllByText('New')).toHaveLength(2);
    expect(screen.getByText('Cookies read: 3')).toBeTruthy();
    expect(screen.getByText('Selected: 3 of 3')).toBeTruthy();
    expect(screen.queryByLabelText('cookie name')).toBeNull();
    expect(screen.queryByLabelText('value or {{variable}}')).toBeNull();
    expect(screen.getByRole('button', { name: /Save \(3\)$/ })).toBeTruthy();
  });

  it('offers no tab for a checklist — several cookies are not one document', async () => {
    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
          batch={{ scopeUrl: SCOPE_URL, onSubmit: vi.fn(saveAll) }}
          onOpenDraft={vi.fn()}
          onSubmit={vi.fn().mockResolvedValue({ cookie: COOKIE })}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('button', { name: 'Open in new tab →' })).toBeTruthy();

    paste('sid=rotated; user=john.doe; tz=Europe%2FMadrid');
    expect(await screen.findByText('Cookies read: 3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open in new tab →' })).toBeNull();
  });

  it('lists the cookies of pasted code and says how many statements it did not read', async () => {
    const submit = renderBatchPopover();
    await screen.findByText('Add cookie');

    paste(
      'document.cookie = "user=john.doe; path=/account";\ndocument.cookie = token;\ncookieStore.set("tz", "Europe%2FMadrid");',
    );

    expect(await screen.findByText('Cookies read: 2 · not read: 1')).toBeTruthy();
    expect(await screen.findAllByText('New')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: /Save \(2\)$/ }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    const [user, tz] = submit.mock.calls[0][0];
    expect(user).toMatchObject({ name: 'user', value: 'john.doe', path: '/account', secure: false, hostOnly: true });
    expect(tz).toMatchObject({ name: 'tz', value: 'Europe%2FMadrid', path: '/', secure: true, sameSite: 'strict' });
  });

  it('lists the cookies a console printed as a list', async () => {
    renderBatchPopover();
    await screen.findByText('Add cookie');

    paste("(3) ['sid=rotated', 'user=john.doe', 'tz=Europe%2FMadrid']");

    expect(await screen.findByText('Replaces')).toBeTruthy();
    expect(screen.getByText('Cookies read: 3')).toBeTruthy();
  });

  it('lists the cookies a copied request sends, and none of its other headers', async () => {
    renderBatchPopover();
    await screen.findByText('Add cookie');

    paste(
      'fetch("https://openheaders.io/", {\n  "headers": {\n    "cache-control": "max-age=0",\n    "cookie": "sid=rotated; user=john.doe"\n  }\n});',
    );

    expect(await screen.findByText('Replaces')).toBeTruthy();
    expect(screen.getByText('Cookies read: 2')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'user' })).toBeTruthy();
  });

  it('lists the cookies of a saved state and writes each as it states itself', async () => {
    const submit = renderBatchPopover();
    await screen.findByText('Add cookie');

    paste(
      JSON.stringify({
        cookies: [
          {
            name: 'user',
            value: 'john.doe',
            domain: '.openheaders.io',
            path: '/account',
            httpOnly: true,
            secure: true,
          },
          { name: 'tz', value: 'Europe%2FMadrid' },
        ],
        origins: [{ origin: 'https://openheaders.io', localStorage: [{ name: 'token', value: 'x' }] }],
      }),
    );

    expect(await screen.findByText('Cookies read: 2')).toBeTruthy();
    expect(await screen.findAllByText('New')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /Save \(2\)$/ }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    const [user, tz] = submit.mock.calls[0][0];
    expect(user).toMatchObject({ name: 'user', path: '/account', hostOnly: false, httpOnly: true, secure: true });
    expect(tz).toMatchObject({ name: 'tz', value: 'Europe%2FMadrid', path: '/', hostOnly: true, secure: true });
  });

  it('lists the cookies of a cookie file', async () => {
    renderBatchPopover();
    await screen.findByText('Add cookie');

    paste(
      '# Netscape HTTP Cookie File\n.openheaders.io\tTRUE\t/\tTRUE\t1924992000\tuser\tjohn.doe\n#HttpOnly_openheaders.io\tFALSE\t/\tFALSE\t0\ttz\tEurope%2FMadrid\nnot a cookie',
    );

    expect(await screen.findByText('Cookies read: 2 · not read: 1')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'tz' })).toBeTruthy();
  });

  it('saves the batch — a held cookie keeps its own attributes, a new one takes the shared fields', async () => {
    const submit = renderBatchPopover();
    await screen.findByText('Add cookie');
    paste('sid=rotated; user=john.doe');
    await screen.findByText('Replaces');

    fireEvent.click(screen.getByRole('button', { name: /Save \(2\)$/ }));

    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    const [held, fresh] = submit.mock.calls[0][0];
    expect(held).toMatchObject({ name: 'sid', value: 'rotated', httpOnly: true, hostOnly: true, storeId: '0' });
    expect(fresh).toMatchObject({
      name: 'user',
      value: 'john.doe',
      domain: 'openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
    });
    // Every write of the batch names the page the checklist was opened on.
    expect([held.pageOrigin, fresh.pageOrigin]).toEqual(['https://openheaders.io', 'https://openheaders.io']);
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
  });

  it('writes only the checked rows', async () => {
    const submit = renderBatchPopover();
    await screen.findByText('Add cookie');
    paste('sid=rotated; user=john.doe; tz=Europe%2FMadrid');
    await screen.findByText('Replaces');

    fireEvent.click(screen.getByRole('checkbox', { name: 'user' }));
    expect(screen.getByText('Selected: 2 of 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Save \(2\)$/ }));

    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(submit.mock.calls[0][0].map((edit) => edit.name)).toEqual(['sid', 'tz']);
  });

  it('stays open on a failed row, says why, and leaves only that row to retry', async () => {
    const submit = renderBatchPopover(async (edits) =>
      edits.map((edit) =>
        edit.name === 'user'
          ? { cookie: null, error: 'Invalid domain' }
          : { cookie: makeJarCookie({ name: edit.name }) },
      ),
    );
    await screen.findByText('Add cookie');
    paste('sid=rotated; user=john.doe');
    await screen.findByText('Replaces');

    fireEvent.click(screen.getByRole('button', { name: /Save \(2\)$/ }));

    expect(await screen.findByText('Not saved — Invalid domain')).toBeTruthy();
    expect(screen.getByText('Saved')).toBeTruthy();
    expect((screen.getByRole('checkbox', { name: 'sid' }) as HTMLInputElement).disabled).toBe(true);
    expect(document.querySelector('.ant-popover')?.className).not.toMatch(/-leave|-hidden/);

    // Save leaves its busy state a render after the outcome lands, and drops a press until it has.
    const retry = screen.getByRole('button', { name: /Save \(1\)$/ });
    await waitFor(() => expect(retry.className).not.toContain('ant-btn-loading'));
    fireEvent.click(retry);
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    expect(submit.mock.calls[1][0].map((edit) => edit.name)).toEqual(['user']);
  });

  it('blocks a row the shared fields make unwritable, and frees it once they are fixed', async () => {
    renderBatchPopover();
    await screen.findByText('Add cookie');
    paste('__Host-token=abc123; user=john.doe');
    await waitFor(() => expect(screen.getAllByText('New')).toHaveLength(2));

    fireEvent.click(screen.getByRole('switch', { name: /Secure/ }));
    expect(screen.getByText('__Host- cookies must have the Secure flag on.')).toBeTruthy();
    expect((screen.getByRole('checkbox', { name: '__Host-token' }) as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: /Save \(1\)$/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('switch', { name: /Secure/ }));
    expect(screen.queryByText('__Host- cookies must have the Secure flag on.')).toBeNull();
    expect(screen.getByRole('button', { name: /Save \(2\)$/ })).toBeTruthy();
  });

  it('the header checkbox clears and restores every row', async () => {
    renderBatchPopover();
    await screen.findByText('Add cookie');
    paste('sid=rotated; user=john.doe');
    await screen.findByText('Replaces');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Selected: 2 of 2' }));
    expect(screen.getByText('Selected: 0 of 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Save \(0\)$/ }).hasAttribute('disabled')).toBe(true);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Selected: 0 of 2' }));
    expect(screen.getByText('Selected: 2 of 2')).toBeTruthy();
  });

  it('Undo leaves the checklist for the form as it stood; a single-cookie paste does too', async () => {
    renderBatchPopover();
    await screen.findByText('Add cookie');
    fireEvent.change(screen.getByLabelText('cookie name'), { target: { value: 'draft' } });

    paste('sid=rotated; user=john.doe');
    await screen.findByText('Replaces');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect((screen.getByLabelText('cookie name') as HTMLInputElement).value).toBe('draft');
    expect(screen.queryByText('Cookies read: 2')).toBeNull();

    paste('sid=rotated; user=john.doe');
    await screen.findByText('Replaces');
    paste('session=abc123');
    // A name and value alone are held against the jar first: the fill lands once it is read.
    await waitFor(() => expect((screen.getByLabelText('cookie name') as HTMLInputElement).value).toBe('session'));
    expect(screen.queryByText('Cookies read: 2')).toBeNull();
  });

  it('says what Save does with each kind of cookie the list holds', async () => {
    const PAIRS = 'New cookies take the attributes below. Existing ones keep theirs and only change value.';
    const WHOLE = 'Whole cookies are saved as pasted — an existing one is replaced entirely.';
    renderBatchPopover();
    await screen.findByText('Add cookie');

    paste('sid=rotated; user=john.doe');
    await screen.findByText('Replaces');
    expect(screen.getByText(PAIRS)).toBeTruthy();
    expect(screen.queryByText(WHOLE)).toBeNull();

    paste('Set-Cookie: sid=rotated; Path=/; Secure\nSet-Cookie: user=john.doe; Path=/');
    await screen.findByText('Replaces');
    expect(screen.getByText(WHOLE)).toBeTruthy();
    expect(screen.queryByText(PAIRS)).toBeNull();

    paste('Cookie: sid=rotated\nSet-Cookie: user=john.doe; Path=/');
    await screen.findByText('Replaces');
    expect(screen.getByText(PAIRS)).toBeTruthy();
    expect(screen.getByText(WHOLE)).toBeTruthy();
  });
});

describe('one pasted name and value whose name the page is already sent', () => {
  const PASTE_LABEL = 'Paste a cookie header or code';
  const REPLACES = 'A cookie with this name, domain and path already exists — Save replaces it.';
  // The whole site's cookie, as a sign-in leaves one.
  const HELD = makeJarCookie({ domain: '.openheaders.io', hostOnly: false, path: '/account', sameSite: 'strict' });

  function renderAddPopover() {
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve<readonly SiteJarCookie[]>([HELD])));
    const onSubmit = vi.fn().mockResolvedValue({ cookie: HELD });
    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
          batch={{ scopeUrl: SCOPE_URL, onSubmit: vi.fn().mockResolvedValue([]) }}
          onSubmit={onSubmit}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    return onSubmit;
  }

  function paste(text: string): void {
    fireEvent.paste(screen.getByLabelText(PASTE_LABEL), { clipboardData: { getData: () => text } });
  }

  function flag(name: RegExp): string | null {
    return screen.getByRole('switch', { name }).getAttribute('aria-checked');
  }

  it('fills the form as that cookie with the new value, says so, and Save writes that cookie', async () => {
    const onSubmit = renderAddPopover();
    await screen.findByText('Add cookie');

    paste('sid=rotated');

    expect(await screen.findByText('Filled Name and Value · the rest from the existing cookie')).toBeTruthy();
    expect(valueInput().value).toBe('rotated');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/account');
    expect(flag(/HttpOnly/)).toBe('true');
    expect(flag(/Host-only/)).toBe('false');
    expect(await screen.findByText(REPLACES)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'sid',
      value: 'rotated',
      domain: '.openheaders.io',
      path: '/account',
      hostOnly: false,
      httpOnly: true,
      sameSite: 'strict',
      storeId: '0',
    });
  });

  it('Undo all returns the form to what it held before the paste', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste('sid=rotated');
    await screen.findByText('Filled Name and Value · the rest from the existing cookie');
    fireEvent.click(screen.getByRole('button', { name: 'Undo all' }));

    expect((screen.getByLabelText('cookie name') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('/') as HTMLInputElement).value).toBe('/');
    expect(flag(/HttpOnly/)).toBe('false');
    expect(flag(/Host-only/)).toBe('true');
    expect(screen.queryByText(REPLACES)).toBeNull();
  });

  it('fills Name and Value alone for a name the jar does not hold, and for a cookie pasted whole', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    paste('session=abc123');
    expect(await screen.findByText('Filled Name and Value')).toBeTruthy();
    expect(flag(/HttpOnly/)).toBe('false');
    expect(flag(/Host-only/)).toBe('true');

    paste('Set-Cookie: sid=rotated; Path=/');
    expect(screen.getByText('Filled the whole cookie')).toBeTruthy();
    expect(flag(/HttpOnly/)).toBe('false');
    expect(flag(/Host-only/)).toBe('true');
  });

  it('a later paste overtakes one whose jar is still being read', async () => {
    // Every read of the jar from here waits to be answered — the paste's among them.
    const waiting: Array<(jar: readonly SiteJarCookie[]) => void> = [];
    renderAddPopover();
    await screen.findByText('Add cookie');
    setSiteCookieJarFetcher(
      vi.fn(
        () =>
          new Promise<readonly SiteJarCookie[]>((resolve) => {
            waiting.push(resolve);
          }),
      ),
    );

    paste('sid=rotated');
    paste('Set-Cookie: theme=dark; Path=/');
    expect((screen.getByLabelText('cookie name') as HTMLInputElement).value).toBe('theme');
    expect(waiting.length).toBeGreaterThan(0);
    await act(async () => {
      for (const answer of waiting) answer([HELD]);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect((screen.getByLabelText('cookie name') as HTMLInputElement).value).toBe('theme');
    expect(screen.getByText('Filled the whole cookie')).toBeTruthy();
  });
});

describe('a new cookie at a place a cookie already holds', () => {
  const NOTE = 'A cookie with this name, domain and path already exists — Save replaces it.';

  function renderAddPopover() {
    const onSubmit = vi.fn().mockResolvedValue({ cookie: COOKIE });
    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
          batch={{ scopeUrl: SCOPE_URL, onSubmit: vi.fn().mockResolvedValue([]) }}
          onSubmit={onSubmit}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    return onSubmit;
  }

  function nameInput(): HTMLInputElement {
    return screen.getByLabelText('cookie name') as HTMLInputElement;
  }

  it('says before the Save that it replaces that cookie, and the Save writes it', async () => {
    const onSubmit = renderAddPopover();
    await screen.findByText('Add cookie');
    expect(screen.queryByText(NOTE)).toBeNull();

    fireEvent.change(nameInput(), { target: { value: 'sid' } });
    expect(await screen.findByText(NOTE)).toBeTruthy();

    fireEvent.change(valueInput(), { target: { value: 'next' } });
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'sid', value: 'next', domain: 'openheaders.io' });
  });

  it('says nothing for a name no cookie holds, or for the whole domain’s cookie of that name', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    fireEvent.change(nameInput(), { target: { value: 'sid' } });
    await screen.findByText(NOTE);
    fireEvent.change(nameInput(), { target: { value: 'sid2' } });
    expect(screen.queryByText(NOTE)).toBeNull();

    fireEvent.change(nameInput(), { target: { value: 'sid' } });
    expect(screen.getByText(NOTE)).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: /Host-only/ }));
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('says it of one pasted cookie that names a held one', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    fireEvent.paste(screen.getByLabelText('Paste a cookie header or code'), {
      clipboardData: { getData: () => 'Set-Cookie: sid=next; Path=/; Secure' },
    });

    expect(await screen.findByText(NOTE)).toBeTruthy();
  });

  it('an edit never says it', async () => {
    renderEditPopover(bindingFor());

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'next' } });
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('ends in a link that shows that cookie’s row in Storage, and the form stays as it is', async () => {
    const reveal = vi.fn();
    function Shell({ children }: { children: ReactNode }) {
      useRegisterCookieRevealer(reveal);
      return children;
    }
    render(
      <AntApp>
        <StorageRevealIntentProvider>
          <Shell>
            <CookieEditPopover
              mode="add"
              canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
              batch={{ scopeUrl: SCOPE_URL, onSubmit: vi.fn().mockResolvedValue([]) }}
              onSubmit={vi.fn().mockResolvedValue({ cookie: COOKIE })}
            >
              <button type="button">Add</button>
            </CookieEditPopover>
          </Shell>
        </StorageRevealIntentProvider>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await screen.findByText('Add cookie');

    fireEvent.change(nameInput(), { target: { value: 'sid' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Go to cookie →' }));

    expect(reveal).toHaveBeenCalledTimes(1);
    expect(reveal).toHaveBeenCalledWith({ rows: [jarCookieRowKey(COOKIE)], origin: 'https://openheaders.io' });
    expect(nameInput().value).toBe('sid');
    expect(screen.getByText(NOTE)).toBeTruthy();
  });

  it('draws no link on a host that shows no jar rows', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    fireEvent.change(nameInput(), { target: { value: 'sid' } });
    await screen.findByText(NOTE);
    expect(screen.queryByRole('button', { name: /Go to cookie/ })).toBeNull();
  });
});

describe('a sentence that names a cookie the jar holds ends in a link to it', () => {
  const ORIGIN = 'https://openheaders.io';

  /** Render under a host that shows jar rows, press the trigger, and answer the host's revealer. */
  function renderShown(popover: ReactNode, trigger: string) {
    const reveal = vi.fn();
    function Shell({ children }: { children: ReactNode }) {
      useRegisterCookieRevealer(reveal);
      return children;
    }
    render(
      <AntApp>
        <StorageRevealIntentProvider>
          <Shell>{popover}</Shell>
        </StorageRevealIntentProvider>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: trigger }));
    return reveal;
  }

  function editOf(
    binding: CookieEditPopoverDocument,
    onSubmit = vi.fn().mockResolvedValue({ cookie: COOKIE }),
    inRevealedList = false,
  ) {
    return (
      <CookieEditPopover
        mode="edit"
        canonical={jarCookieToEditForm(COOKIE)}
        document={binding}
        onSubmit={onSubmit}
        inRevealedList={inRevealedList}
      >
        <button type="button">Edit</button>
      </CookieEditPopover>
    );
  }

  function nameInput(): HTMLInputElement {
    return screen.getByLabelText('cookie name') as HTMLInputElement;
  }

  function installWriter(removed: boolean) {
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(removed)),
    });
  }

  /** A row's Edit renamed onto the place of `taken`, Save pressed. */
  async function moveOntoTaken(taken: SiteJarCookie, inRevealedList: boolean) {
    installWriter(true);
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve<readonly SiteJarCookie[]>([COOKIE, taken])));
    const reveal = renderShown(editOf(bindingFor(), undefined, inRevealedList), 'Edit');
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(nameInput(), { target: { value: taken.name } });
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    await screen.findByText(/already exists/);
    return reveal;
  }

  it('the Secure cookie that holds a write back', async () => {
    setCookieJarWriter({
      engine: 'chromium',
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const reveal = renderShown(editOf({ ...bindingFor(), scopeUrl: 'http://openheaders.io/' }), 'Edit');
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.click(screen.getByRole('switch', { name: /Secure/ }));
    await screen.findByText(/A Secure cookie named “sid” already covers this host/);

    fireEvent.click(screen.getByRole('button', { name: 'Go to cookie →' }));

    expect(reveal).toHaveBeenCalledWith({ rows: [jarCookieRowKey(COOKIE)], origin: 'http://openheaders.io' });
  });

  it('a rule of the form alone names no cookie, and has no link', async () => {
    const reveal = renderShown(editOf(bindingFor()), 'Edit');
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(nameInput(), { target: { value: '__Secure-sid' } });
    fireEvent.click(screen.getByRole('switch', { name: /Secure/ }));

    await screen.findByText('__Secure- cookies must have the Secure flag on.');
    expect(screen.queryByRole('button', { name: /Go to cookie/ })).toBeNull();
    expect(reveal).not.toHaveBeenCalled();
  });

  it('the cookie at the place a move asks for — the form stays beside its button', async () => {
    const taken = makeJarCookie({ name: 'taken' });
    const reveal = await moveOntoTaken(taken, false);

    fireEvent.click(screen.getByRole('button', { name: 'Go to cookie →' }));

    expect(reveal).toHaveBeenCalledWith({ rows: [jarCookieRowKey(taken)], origin: ORIGIN });
    expect(document.querySelector('.ant-popover')?.className).not.toMatch(/-leave|-hidden/);
    expect(nameInput().value).toBe('taken');
  });

  it('puts a form away whose button is a row of the list the link scrolls, and keeps it', async () => {
    const taken = makeJarCookie({ name: 'taken' });
    const reveal = await moveOntoTaken(taken, true);

    fireEvent.click(screen.getByRole('button', { name: 'Go to cookie →' }));

    expect(reveal).toHaveBeenCalledWith({ rows: [jarCookieRowKey(taken)], origin: ORIGIN });
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
    // As any close keeps a form that holds changes: the pencil shows it as it was left.
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).not.toMatch(/-leave|-hidden/));
    expect(nameInput().value).toBe('taken');
    expect(screen.getByText(/already exists/)).toBeTruthy();
  });

  it('the two cookies a move left when the one it came from could not be deleted', async () => {
    installWriter(false);
    const written = makeJarCookie({ name: 'sid2' });
    const reveal = renderShown(editOf(bindingFor(), vi.fn().mockResolvedValue({ cookie: written })), 'Edit');
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(nameInput(), { target: { value: 'sid2' } });
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    await screen.findByText(/couldn’t be removed/);

    fireEvent.click(screen.getByRole('button', { name: 'Go to cookies →' }));

    expect(reveal).toHaveBeenCalledWith({
      rows: [jarCookieRowKey(written), jarCookieRowKey(COOKIE)],
      origin: ORIGIN,
    });
  });

  it('a pasted list’s sentence shows every cookie its rows would write onto, and none where all are new', async () => {
    const USER = makeJarCookie({ name: 'user' });
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve<readonly SiteJarCookie[]>([COOKIE, USER])));
    const reveal = renderShown(
      <CookieEditPopover
        mode="add"
        canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
        batch={{ scopeUrl: SCOPE_URL, onSubmit: vi.fn().mockResolvedValue([]) }}
        onSubmit={vi.fn().mockResolvedValue({ cookie: COOKIE })}
      >
        <button type="button">Add</button>
      </CookieEditPopover>,
      'Add',
    );
    await screen.findByText('Add cookie');
    const paste = (text: string): void => {
      fireEvent.paste(screen.getByLabelText('Paste a cookie header or code'), {
        clipboardData: { getData: () => text },
      });
    };

    paste('sid=rotated; user=john.doe; tz=Europe%2FMadrid');
    fireEvent.click(await screen.findByRole('button', { name: 'Go to cookies →' }));
    expect(reveal).toHaveBeenLastCalledWith({ rows: [jarCookieRowKey(COOKIE), jarCookieRowKey(USER)], origin: ORIGIN });

    // One cookie written onto: the link says one. A whole cookie's sentence has its own.
    paste('Cookie: user=john.doe; tz=Europe%2FMadrid\nSet-Cookie: sid=rotated; Path=/; Secure');
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Go to cookie →' })).toHaveLength(2));
    const [pairs, whole] = screen.getAllByRole('button', { name: 'Go to cookie →' });
    fireEvent.click(pairs);
    expect(reveal).toHaveBeenLastCalledWith({ rows: [jarCookieRowKey(USER)], origin: ORIGIN });
    fireEvent.click(whole);
    expect(reveal).toHaveBeenLastCalledWith({ rows: [jarCookieRowKey(COOKIE)], origin: ORIGIN });

    paste('tz=Europe%2FMadrid; lang=en');
    await waitFor(() => expect(screen.getAllByText('New')).toHaveLength(2));
    expect(screen.queryByRole('button', { name: /Go to cookie/ })).toBeNull();
  });
});

describe('the form’s foot', () => {
  const PASTE_LABEL = 'Paste a cookie header or code';

  /** The sentence is drawn over the buttons, and is no part of what scrolls. */
  function expectBesideSave(sentence: HTMLElement): void {
    const foot = sentence.closest('.dt-cookie-edit-foot');
    expect(foot).not.toBeNull();
    expect(foot?.contains(screen.getByRole('button', { name: /Save/ }))).toBe(true);
    expect(sentence.closest('.dt-cookie-edit-scroll')).toBeNull();
  }

  function renderAddPopover() {
    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm({ domain: 'openheaders.io', secure: false })}
          batch={{ scopeUrl: SCOPE_URL, onSubmit: vi.fn().mockResolvedValue([]) }}
          onSubmit={vi.fn().mockResolvedValue({ cookie: COOKIE })}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  }

  it('holds what Save replaces and why Save waits, and the fields scroll above it', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');
    const name = screen.getByLabelText('cookie name') as HTMLInputElement;
    expect(name.closest('.dt-cookie-edit-scroll')).not.toBeNull();
    expect(name.closest('.dt-cookie-edit-foot')).toBeNull();

    fireEvent.change(name, { target: { value: 'sid' } });
    expectBesideSave(
      await screen.findByText('A cookie with this name, domain and path already exists — Save replaces it.'),
    );

    fireEvent.change(name, { target: { value: '__Secure-sid' } });
    expectBesideSave(screen.getByText('__Secure- cookies must have the Secure flag on.'));
    expect((screen.getByRole('button', { name: /Save/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('holds what Save does with each kind of a pasted list', async () => {
    renderAddPopover();
    await screen.findByText('Add cookie');

    fireEvent.paste(screen.getByLabelText(PASTE_LABEL), {
      clipboardData: { getData: () => 'Cookie: sid=rotated\nSet-Cookie: user=john.doe; Path=/' },
    });
    await screen.findByText('Replaces');
    expectBesideSave(
      screen.getByText('New cookies take the attributes below. Existing ones keep theirs and only change value.'),
    );
    expectBesideSave(screen.getByText('Whole cookies are saved as pasted — an existing one is replaced entirely.'));
    expect(screen.getByText('Replaces').closest('.dt-cookie-edit-scroll')).not.toBeNull();
  });

  it('holds the word that a cookie deleted under an edit is written back', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    renderEditPopover(bindingFor());

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    rows = [];
    invalidateJarCache();

    expectBesideSave(await screen.findByText(/deleted in the browser/));
  });
});

describe('save chord', () => {
  it('saves via Cmd/Ctrl+S while savable — and the chord is inert while clean', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ cookie: COOKIE });
    renderEditPopover(bindingFor(), onSubmit);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(valueInput(), { target: { value: 'rotated' } });
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'sid', value: 'rotated' });
  });
});

describe('the page a cookie is written for', () => {
  function turnSecureOff(scopeUrl: string) {
    // The jar is the browser's own: its rule on a plain cookie under a Secure one is known.
    setCookieJarWriter({
      engine: 'chromium',
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const onSubmit = vi.fn().mockResolvedValue({ cookie: makeJarCookie({ secure: false }) });
    renderEditPopover({ ...bindingFor(), scopeUrl }, onSubmit);
    return onSubmit;
  }

  it('saves Secure turned off on an https page’s cookie, the write naming the page', async () => {
    const onSubmit = turnSecureOff(SCOPE_URL);
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.click(screen.getByRole('switch', { name: /Secure/ }));

    const save = screen.getByRole('button', { name: /Save$/ });
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false));
    expect(screen.queryByText(/A Secure cookie named/)).toBeNull();
    fireEvent.click(save);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'sid',
      secure: false,
      pageOrigin: 'https://openheaders.io',
    });
  });

  it('holds the same edit on a plain http page and says why', async () => {
    const onSubmit = turnSecureOff('http://openheaders.io/');
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.click(screen.getByRole('switch', { name: /Secure/ }));

    expect(await screen.findByText(/A Secure cookie named “sid” already covers this host/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Save$/ }).hasAttribute('disabled')).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('an edit that changes the cookie’s place', () => {
  function nameInput(): HTMLInputElement {
    return screen.getByLabelText('cookie name') as HTMLInputElement;
  }

  function installWriter(removed: boolean) {
    const remove = vi.fn(() => Promise.resolve(removed));
    setCookieJarWriter({ set: vi.fn(() => Promise.resolve({ cookie: null })), remove });
    return remove;
  }

  it('moves the cookie: the new one is written, then the one the form opened on is deleted', async () => {
    const remove = installWriter(true);
    const onSubmit = vi.fn().mockResolvedValue({ cookie: makeJarCookie({ name: 'sid2' }) });
    renderEditPopover(bindingFor(), onSubmit);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(nameInput(), { target: { value: 'sid2' } });
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));

    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'sid2', value: 'abc' });
    expect(remove).toHaveBeenCalledWith(bindingFor().cookieKey);
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
  });

  it('never writes over a different cookie already at the new place, and says so in the form', async () => {
    const remove = installWriter(true);
    setSiteCookieJarFetcher(
      vi.fn(() => Promise.resolve<readonly SiteJarCookie[]>([COOKIE, makeJarCookie({ name: 'taken' })])),
    );
    const onSubmit = vi.fn().mockResolvedValue({ cookie: COOKIE });
    renderEditPopover(bindingFor(), onSubmit);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(nameInput(), { target: { value: 'taken' } });
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));

    expect(await screen.findByText(/already exists/)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(nameInput().value).toBe('taken');
  });

  it('says both exist when the cookie it left could not be deleted, and stays open', async () => {
    installWriter(false);
    const onSubmit = vi.fn().mockResolvedValue({ cookie: makeJarCookie({ name: 'sid2' }) });
    renderEditPopover(bindingFor(), onSubmit);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(nameInput(), { target: { value: 'sid2' } });
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));

    expect(await screen.findByText(/couldn’t be removed/)).toBeTruthy();
    expect(nameInput().value).toBe('sid2');
  });

  it('an edit that keeps the cookie’s place writes it and deletes nothing', async () => {
    const remove = installWriter(true);
    const onSubmit = vi.fn().mockResolvedValue({ cookie: makeJarCookie({ value: 'rotated' }) });
    renderEditPopover(bindingFor(), onSubmit);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'rotated' } });
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
    expect(remove).not.toHaveBeenCalled();
  });
});

describe('live jar sync', () => {
  it('silently re-seeds a clean form when the jar changes underneath; Save stays disabled', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    renderEditPopover(bindingFor());

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    rows = [makeJarCookie({ value: 'rotated-elsewhere' })];
    invalidateJarCache();

    await waitFor(() => expect(valueInput().value).toBe('rotated-elsewhere'));
    expect(screen.getByRole('button', { name: /Save$/ }).hasAttribute('disabled')).toBe(true);
  });

  it('catches up untouched fields under a dirty form while preserving the touched draft', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    renderEditPopover(bindingFor());

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'my-draft' } });
    rows = [makeJarCookie({ httpOnly: false })];
    invalidateJarCache();

    await waitFor(() =>
      expect(screen.getByRole('switch', { name: /HttpOnly/ }).getAttribute('aria-checked')).toBe('false'),
    );
    expect(valueInput().value).toBe('my-draft');
  });

  it('chips a field when BOTH sides diverged, and Use saved adopts the live value', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    renderEditPopover(bindingFor());

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'my-draft' } });
    expect(screen.queryByTitle('External change available — click to resolve')).toBeNull();

    rows = [makeJarCookie({ value: 'theirs' })];
    invalidateJarCache();

    const chip = await screen.findByTitle('External change available — click to resolve');
    fireEvent.click(chip);
    fireEvent.click(await screen.findByRole('button', { name: 'Use saved' }));
    await waitFor(() => expect(valueInput().value).toBe('theirs'));
  });

  it('notes a cookie deleted underneath and keeps Save armed to write it back', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    renderEditPopover(bindingFor());

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    rows = [];
    invalidateJarCache();

    expect(await screen.findByText(/deleted in the browser/)).toBeTruthy();
    expect(valueInput().value).toBe('abc');
    expect(screen.getByRole('button', { name: /Save$/ }).hasAttribute('disabled')).toBe(false);
  });

  it('never syncs without a document binding — the open-time canonical stands', async () => {
    const fetcher = vi.fn(() => Promise.resolve<readonly SiteJarCookie[]>([makeJarCookie({ value: 'newer' })]));
    setSiteCookieJarFetcher(fetcher);
    renderEditPopover(undefined);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    invalidateJarCache();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(valueInput().value).toBe('abc');
  });
});

describe('a form that holds changes', () => {
  function renderAdd(onSubmit = vi.fn().mockResolvedValue({ cookie: COOKIE })) {
    render(
      <AntApp>
        <CookieEditPopover
          mode="add"
          canonical={emptyEditForm({ domain: 'openheaders.io', secure: true })}
          onSubmit={onSubmit}
        >
          <button type="button">Add</button>
        </CookieEditPopover>
      </AntApp>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    return onSubmit;
  }

  function nameInput(): HTMLInputElement {
    return screen.getByLabelText('cookie name') as HTMLInputElement;
  }

  async function closed(): Promise<void> {
    await waitFor(() => expect(document.querySelector('.ant-popover')?.className).toMatch(/-leave|-hidden/));
  }

  it('offers Discard only while it holds changes, and Discard puts an edit’s fields back', async () => {
    renderEditPopover(bindingFor());
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    expect(screen.queryByRole('button', { name: 'Discard' })).toBeNull();

    fireEvent.change(valueInput(), { target: { value: 'draft' } });
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    expect(screen.queryByRole('button', { name: 'Discard' })).toBeNull();
  });

  it('is as it was left when a new cookie’s popover is opened again, and empty after Discard', async () => {
    renderAdd();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'session' } });
    fireEvent.change(valueInput(), { target: { value: 'abc123' } });

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await closed();
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(nameInput().value).toBe('session');
    expect(valueInput().value).toBe('abc123');

    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(nameInput().value).toBe(''));
    expect(valueInput().value).toBe('');
  });

  it('ends with its Save — the next new cookie starts from an empty form', async () => {
    const onSubmit = renderAdd();
    await screen.findByText('Add cookie');
    fireEvent.change(nameInput(), { target: { value: 'session' } });
    fireEvent.change(valueInput(), { target: { value: 'abc123' } });
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await closed();

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(nameInput().value).toBe(''));
    expect(valueInput().value).toBe('');
  });

  it('claims the save chord only while it is shown', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ cookie: COOKIE });
    renderEditPopover(bindingFor(), onSubmit);
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'rotated' } });

    // Closed with its changes kept: the chord is not this form's.
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await closed();
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(valueInput().value).toBe('rotated');
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'sid', value: 'rotated' });
  });
});

describe('the trigger’s holder', () => {
  it('says the form is open while it is shown, and no longer once it is closed', async () => {
    render(
      <AntApp>
        <CookieEditPopover mode="edit" canonical={jarCookieToEditForm(COOKIE)} onSubmit={vi.fn()}>
          <button type="button">Edit</button>
        </CookieEditPopover>
      </AntApp>,
    );
    const pencil = screen.getByRole('button', { name: 'Edit' });
    const holder = pencil.closest('.dt-cookie-edit-trigger');
    expect(holder?.hasAttribute('data-open')).toBe(false);

    fireEvent.click(pencil);
    await screen.findByText('Edit cookie');
    expect(holder?.hasAttribute('data-open')).toBe(true);

    fireEvent.click(pencil);
    await waitFor(() => expect(holder?.hasAttribute('data-open')).toBe(false));
  });

  it('closes the form at a press on its button, as the pointer makes one', async () => {
    render(
      <AntApp>
        <CookieEditPopover mode="edit" canonical={jarCookieToEditForm(COOKIE)} onSubmit={vi.fn()}>
          <button type="button">Edit</button>
        </CookieEditPopover>
      </AntApp>,
    );
    const pencil = screen.getByRole('button', { name: 'Edit' });
    const holder = pencil.closest('.dt-cookie-edit-trigger');
    fireEvent.click(pencil);
    await screen.findByText('Edit cookie');

    // The form hears the press as one outside it and closes; the click that follows does not open it again.
    fireEvent.pointerDown(pencil);
    fireEvent.mouseDown(pencil);
    fireEvent.click(pencil);
    await waitFor(() => expect(holder?.hasAttribute('data-open')).toBe(false));

    fireEvent.pointerDown(pencil);
    fireEvent.mouseDown(pencil);
    fireEvent.click(pencil);
    await waitFor(() => expect(holder?.hasAttribute('data-open')).toBe(true));
  });
});

describe('the place the form hangs from', () => {
  const box = (left: number, top: number, width: number, height: number): DOMRect =>
    new DOMRect(left, top, width, height);

  function renderInAList() {
    render(
      <AntApp>
        <div data-testid="list" style={{ overflowY: 'auto' }}>
          <CookieEditPopover mode="edit" canonical={jarCookieToEditForm(COOKIE)} onSubmit={vi.fn()}>
            <button type="button">Edit</button>
          </CookieEditPopover>
        </div>
      </AntApp>,
    );
    const pencil = screen.getByRole('button', { name: 'Edit' });
    const holder = pencil.closest<HTMLElement>('.dt-cookie-edit-trigger');
    if (holder === null) throw new Error('no holder');
    const list = screen.getByTestId('list');
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(box(0, 100, 600, 300));
    return { pencil, holder, list };
  }
  const anchor = (): HTMLElement => {
    const found = document.querySelector<HTMLElement>('.dt-cookie-edit-anchor');
    if (found === null) throw new Error('no anchor');
    return found;
  };

  it('is the button’s box as the form opened, drawn outside the button’s list', async () => {
    const { pencil, holder, list } = renderInAList();
    vi.spyOn(holder, 'getBoundingClientRect').mockReturnValue(box(500, 240, 18, 18));
    fireEvent.click(pencil);
    await screen.findByText('Edit cookie');

    expect(list.contains(anchor())).toBe(false);
    expect(anchor().style.left).toBe('500px');
    expect(anchor().style.top).toBe('240px');
    expect(anchor().style.width).toBe('18px');
  });

  it('stays while the list scrolls the button away, and moves with the button at a resize only while it is in sight', async () => {
    const { pencil, holder, list } = renderInAList();
    const where = vi.spyOn(holder, 'getBoundingClientRect').mockReturnValue(box(500, 240, 18, 18));
    fireEvent.click(pencil);
    await screen.findByText('Edit cookie');

    // The list scrolled: the button is 120 px higher, the form's place is not.
    where.mockReturnValue(box(500, 120, 18, 18));
    fireEvent.scroll(list);
    await act(async () => {});
    expect(anchor().style.top).toBe('240px');

    // The window changed size with the button in sight: the place is the button's again.
    where.mockReturnValue(box(460, 200, 18, 18));
    fireEvent(window, new Event('resize'));
    await waitFor(() => expect(anchor().style.top).toBe('200px'));
    expect(anchor().style.left).toBe('460px');

    // Scrolled out of its list, the button has no place to give at a resize: the held one stands.
    where.mockReturnValue(box(460, 40, 18, 18));
    fireEvent(window, new Event('resize'));
    await act(async () => {});
    expect(anchor().style.top).toBe('200px');
  });
});

describe('a language change under an open form', () => {
  beforeAll(() => loadCatalog('de'));

  it('leaves what was typed, and marks no conflict on a switch flipped by hand', async () => {
    const inLanguage = (locale: string) => (
      <LocaleContext.Provider value={{ locale, direction: 'ltr', t: getTranslator(locale) }}>
        <AntApp>
          <CookieEditPopover
            mode="edit"
            canonical={jarCookieToEditForm(COOKIE)}
            document={bindingFor()}
            onSubmit={vi.fn()}
          >
            <button type="button">Edit</button>
          </CookieEditPopover>
        </AntApp>
      </LocaleContext.Provider>
    );
    const view = render(inLanguage('en'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'typed, not saved' } });
    fireEvent.click(screen.getByRole('switch', { name: /HttpOnly/ }));

    view.rerender(inLanguage('de'));
    await act(async () => {});

    expect(screen.getByDisplayValue('typed, not saved')).toBeTruthy();
    expect(screen.queryByTestId('conflict-diff-chip')).toBeNull();
  });
});
