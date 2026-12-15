// @vitest-environment jsdom
/**
 * CookieEditorTab — one browser-jar cookie opened as a full editor-tab
 * document. Canonical = the live jar row re-fetched one-shot through
 * the site-jar plane and matched by identity; dirty derives across the
 * whole attribute form; a same-identity save overwrites in place, an
 * identity change rides set-new-then-remove-old behind a collision
 * check (reasoned inline notes, never a silent overwrite) and re-keys
 * the tab via onRekeyed; hosts without a jar writer render read-only.
 * A sentence that names a cookie the jar holds ends in a link to that
 * cookie's row in Storage, where the host can show one.
 */

import { getTranslator, loadCatalog } from '@openheaders/i18n';
import { LocaleContext } from '@openheaders/ui/context/LocaleContext';
import { CookieEditorTab } from '@openheaders/ui/panel/components/storage/CookieEditorTab';
import { emptyEditForm, jarCookieToEditForm, jarCookieToKey } from '@openheaders/ui/panel/data/cookies/cookie-edit';
import {
  __resetCookieJarCacheForTests,
  type CookieWriteResult,
  invalidateJarCache,
  type JarCookieEdit,
  type JarCookieKey,
  jarCookieRowKey,
  type SiteJarCookie,
  setCookieJarWriter,
  setSiteCookieJarFetcher,
} from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { buildCookieDraftTab, buildCookieTab, type CookieInspectorTab } from '@openheaders/ui/panel/data/inspector-tab';
import {
  StorageRevealIntentProvider,
  useRegisterCookieRevealer,
} from '@openheaders/ui/panel/data/storage-reveal-intent';
import { TabActiveProvider } from '@openheaders/ui/shared/awareness/TabActiveContext';
// Side-effect import — a document's Save reads its chord from the settings.
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

// The document form renders TemplateInputs (suggestion popovers, caret
// mirrors) and the variable resolver (store subscriptions) — both are
// out of scope here; a plain controlled input keyed by placeholder and
// a pass-through resolver keep the form's own logic under test.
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

// The review dialog is a Monaco 3-pane merge — out of scope in jsdom.
// The mock exposes the three pane payloads and drives the same
// onResolveText/onClose seam, so the editor's wiring (pane projections,
// commit funnel, dismissals) stays under test.
vi.mock('@openheaders/ui/shared/conflicts/EntityConflictDialog', () => ({
  default: ({
    savedText,
    mineText,
    baseText,
    language,
    onResolveText,
    onClose,
  }: {
    savedText: string;
    mineText: string;
    baseText?: string;
    language?: string;
    onResolveText: (text: string) => Promise<void> | void;
    onClose: () => void;
  }) => (
    <div data-testid="merge-dialog" data-language={language}>
      <pre data-testid="merge-saved">{savedText}</pre>
      <pre data-testid="merge-mine">{mineText}</pre>
      <pre data-testid="merge-base">{baseText ?? ''}</pre>
      <textarea aria-label="Merge result" defaultValue={mineText} />
      <button
        type="button"
        onClick={(e) => {
          const result = e.currentTarget.parentElement?.querySelector('textarea')?.value ?? '';
          void Promise.resolve(onResolveText(result)).then(onClose);
        }}
      >
        Complete merge
      </button>
      <button type="button" onClick={onClose}>
        Cancel merge
      </button>
    </div>
  ),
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
    ...over,
  };
}

const COOKIE = makeJarCookie();

const TAB = buildCookieTab({
  cookieKey: jarCookieToKey(COOKIE),
  scopeUrl: SCOPE_URL,
  timestamp: 1_770_000_000_000,
});

function installJar(
  cookies: readonly SiteJarCookie[] | null,
  writer?: {
    set?: (edit: JarCookieEdit) => Promise<CookieWriteResult>;
    remove?: (key: JarCookieKey) => Promise<boolean>;
  },
) {
  setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(cookies)));
  if (writer) {
    setCookieJarWriter({
      set: writer.set ?? vi.fn(() => Promise.resolve({ cookie: null })),
      remove: writer.remove ?? vi.fn(() => Promise.resolve(false)),
    });
  }
}

function nameInput(): HTMLInputElement {
  return screen.getByLabelText('cookie name') as HTMLInputElement;
}

function valueInput(): HTMLInputElement {
  return screen.getByLabelText('value or {{variable}}') as HTMLInputElement;
}

beforeEach(() => {
  __resetCookieJarCacheForTests();
});

afterEach(() => {
  cleanup();
  __resetCookieJarCacheForTests();
});

describe('CookieEditorTab', () => {
  it('fetches the cookie by identity from the site jar and seeds the form', async () => {
    installJar([makeJarCookie({ name: 'other', value: 'nope' }), COOKIE], {});
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    expect(valueInput().value).toBe('abc');
    expect((screen.getByLabelText('openheaders.com') as HTMLInputElement).value).toBe('openheaders.io');
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('derives dirty across the form and gates Save on it', async () => {
    installJar([COOKIE], {});
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save.hasAttribute('disabled')).toBe(true);

    fireEvent.change(valueInput(), { target: { value: 'rotated' } });
    expect(save.hasAttribute('disabled')).toBe(false);

    fireEvent.change(valueInput(), { target: { value: 'abc' } });
    expect(save.hasAttribute('disabled')).toBe(true);
  });

  it('an emptied name keeps Save disabled (invalid form)', async () => {
    installJar([COOKIE], {});
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(nameInput(), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
  });

  it('saves a same-identity edit as an in-place overwrite and re-fetches', async () => {
    const set = vi.fn((edit: JarCookieEdit) =>
      Promise.resolve<CookieWriteResult>({ cookie: { ...COOKIE, value: edit.value } }),
    );
    installJar([COOKIE], { set });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(valueInput(), { target: { value: 'rotated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
    expect(set.mock.calls[0][0]).toMatchObject({ name: 'sid', value: 'rotated', domain: 'openheaders.io', path: '/' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true));
  });

  it('commits an identity change as set-new-then-remove-old and re-keys via onRekeyed', async () => {
    const renamed = makeJarCookie({ name: 'sid2' });
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: renamed }));
    const remove = vi.fn(() => Promise.resolve(true));
    const onRekeyed = vi.fn();
    installJar([COOKIE], { set, remove });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} onRekeyed={onRekeyed} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(nameInput(), { target: { value: 'sid2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onRekeyed).toHaveBeenCalledWith(jarCookieToKey(renamed)));
    expect(set).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(jarCookieToKey(COOKIE));
  });

  it('rejects an identity change onto a DIFFERENT existing cookie with the collision note', async () => {
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: null }));
    installJar([COOKIE, makeJarCookie({ name: 'taken' })], { set });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(nameInput(), { target: { value: 'taken' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/already exists/)).toBeTruthy();
    expect(set).not.toHaveBeenCalled();
    // The drafts survive and the note clears on the next edit.
    expect(nameInput().value).toBe('taken');
    fireEvent.change(nameInput(), { target: { value: 'taken2' } });
    expect(screen.queryByText(/already exists/)).toBeNull();
  });

  it('notes a remove failure after a committed set (both cookies exist) without re-keying', async () => {
    const renamed = makeJarCookie({ name: 'sid2' });
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: renamed }));
    const remove = vi.fn(() => Promise.resolve(false));
    const onRekeyed = vi.fn();
    installJar([COOKIE], { set, remove });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} onRekeyed={onRekeyed} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(nameInput(), { target: { value: 'sid2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/couldn’t be removed/)).toBeTruthy();
    expect(onRekeyed).not.toHaveBeenCalled();
  });

  it('notes an unreasoned write failure and keeps the drafts', async () => {
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: null }));
    installJar([COOKIE], { set });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(valueInput(), { target: { value: 'rotated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/rejected the write/)).toBeTruthy();
    expect(valueInput().value).toBe('rotated');
  });

  it('degrades to the honest empty state when the cookie is gone, and Refresh retries', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValue([COOKIE] as readonly SiteJarCookie[] | null);
    setSiteCookieJarFetcher(fetcher);
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    expect(await screen.findByText('Cookie no longer in the jar')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Refresh cookie'));
    await waitFor(() => expect(nameInput().value).toBe('sid'));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('renders read-only (no Save, static fields, honest note) when the host has no jar writer', async () => {
    installJar([COOKIE]);
    const { container } = render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    expect(await screen.findByText(/read-only/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByLabelText('cookie name')).toBeNull();
    const statics = [...container.querySelectorAll('.dt-cookie-edit-static')].map((el) => el.textContent);
    expect(statics).toContain('sid');
    expect(statics).toContain('abc');
  });

  it('arms Refresh while dirty — only the confirm discards the drafts', async () => {
    const fetcher = vi.fn(() => Promise.resolve([COOKIE] as readonly SiteJarCookie[] | null));
    setSiteCookieJarFetcher(fetcher);
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(valueInput(), { target: { value: 'rotated' } });

    fireEvent.click(screen.getByLabelText('Refresh cookie'));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(valueInput().value).toBe('rotated');

    fireEvent.click(screen.getByLabelText('Refresh cookie — click again to confirm'));
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(valueInput().value).toBe('abc'));
  });

  it('mirrors dirty up through onDirtyChange and registers its save action', async () => {
    const set = vi.fn((edit: JarCookieEdit) =>
      Promise.resolve<CookieWriteResult>({ cookie: { ...COOKIE, value: edit.value } }),
    );
    installJar([COOKIE], { set });
    const onDirtyChange = vi.fn();
    const saves = new Map<string, () => Promise<boolean>>();
    render(
      <CookieEditorTab
        tab={TAB}
        onRevealInStorage={vi.fn()}
        onDirtyChange={onDirtyChange}
        registerSave={(save) => {
          if (save) saves.set(TAB.id, save);
          else saves.delete(TAB.id);
        }}
      />,
    );

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    fireEvent.change(valueInput(), { target: { value: 'rotated' } });
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);

    const save = saves.get(TAB.id);
    expect(save).toBeDefined();
    const ok = save ? await save() : false;
    expect(ok).toBe(true);
    expect(set).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
  });

  it('silently re-seeds a clean form when the jar changes underneath (live canonical)', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    rows = [makeJarCookie({ value: 'rotated-elsewhere' })];
    invalidateJarCache();

    await waitFor(() => expect(valueInput().value).toBe('rotated-elsewhere'));
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
  });

  it('catches up untouched fields under a dirty form while preserving the touched draft', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(nameInput(), { target: { value: 'sid-draft' } });
    rows = [makeJarCookie({ value: 'xyz' })];
    invalidateJarCache();

    await waitFor(() => expect(valueInput().value).toBe('xyz'));
    expect(nameInput().value).toBe('sid-draft');
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(false);
  });

  it('never overwrites a touched leaf even when the same field changed in the jar', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'my-draft' } });
    rows = [makeJarCookie({ value: 'theirs', httpOnly: false })];
    invalidateJarCache();

    // The untouched HttpOnly toggle catching up proves the sync ran…
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: /HttpOnly/ }).getAttribute('aria-checked')).toBe('false'),
    );
    // …while the touched value keeps the draft (the conflict stays pending).
    expect(valueInput().value).toBe('my-draft');
  });

  it('keeps a dirty form with an honest note when the cookie is deleted underneath', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'my-draft' } });
    rows = [];
    invalidateJarCache();

    expect(await screen.findByText(/deleted in the browser/)).toBeTruthy();
    expect(valueInput().value).toBe('my-draft');
    expect(screen.queryByText('Cookie no longer in the jar')).toBeNull();
  });

  it('re-seeds a clean form to the honest empty state when the cookie is deleted underneath', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    rows = [];
    invalidateJarCache();

    expect(await screen.findByText('Cookie no longer in the jar')).toBeTruthy();
  });

  it('saves via the keyboard chord — and the chord is inert while clean', async () => {
    const set = vi.fn((edit: JarCookieEdit) =>
      Promise.resolve<CookieWriteResult>({ cookie: { ...COOKIE, value: edit.value } }),
    );
    installJar([COOKIE], { set });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(set).not.toHaveBeenCalled();

    fireEvent.change(valueInput(), { target: { value: 'rotated' } });
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
    expect(set.mock.calls[0][0]).toMatchObject({ name: 'sid', value: 'rotated' });
  });

  it('chips a field only when BOTH sides diverged, and Use saved adopts the live value', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'my-draft' } });
    expect(screen.queryByTitle('External change available — click to resolve')).toBeNull();

    rows = [makeJarCookie({ value: 'theirs' })];
    invalidateJarCache();

    const chip = await screen.findByTitle('External change available — click to resolve');
    fireEvent.click(chip);
    fireEvent.click(await screen.findByRole('button', { name: 'Use saved' }));

    expect(valueInput().value).toBe('theirs');
    await waitFor(() => expect(screen.queryByTitle('External change available — click to resolve')).toBeNull());
    // Adopting the saved value converged the field — the form is clean again.
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
  });

  it('Keep mine hides the chip across syncs until the NEXT divergence', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'my-draft' } });
    rows = [makeJarCookie({ value: 'theirs', httpOnly: false })];
    invalidateJarCache();

    const chip = await screen.findByTitle('External change available — click to resolve');
    fireEvent.click(chip);
    fireEvent.click(await screen.findByRole('button', { name: 'Keep mine' }));
    await waitFor(() => expect(screen.queryByTitle('External change available — click to resolve')).toBeNull());

    // A sync that changes a DIFFERENT field keeps the dismissal…
    rows = [makeJarCookie({ value: 'theirs', httpOnly: true })];
    invalidateJarCache();
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: /HttpOnly/ }).getAttribute('aria-checked')).toBe('true'),
    );
    expect(screen.queryByTitle('External change available — click to resolve')).toBeNull();

    // …a further divergence on the dismissed field re-surfaces it.
    rows = [makeJarCookie({ value: 'theirs-2', httpOnly: true })];
    invalidateJarCache();
    expect(await screen.findByTitle('External change available — click to resolve')).toBeTruthy();
  });

  it('a convergent edit (draft equals the new live value) never chips', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'same-both-sides' } });
    rows = [makeJarCookie({ value: 'same-both-sides', httpOnly: false })];
    invalidateJarCache();

    // The untouched HttpOnly catching up proves the sync ran.
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: /HttpOnly/ }).getAttribute('aria-checked')).toBe('false'),
    );
    expect(screen.queryByTitle('External change available — click to resolve')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
  });

  it('a silently adopted field edited AFTERWARDS never mints a false conflict', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    // Keep the form dirty on another field so the value adoption rides
    // the per-field merge, not the whole-form re-seed.
    fireEvent.change(nameInput(), { target: { value: 'sid-draft' } });
    rows = [makeJarCookie({ value: 'v2' })];
    invalidateJarCache();
    await waitFor(() => expect(valueInput().value).toBe('v2'));

    // Editing on top of the adopted value diffs against v2 (what the
    // user saw), not the seed-time abc — the browser didn't move again,
    // so there is nothing to resolve.
    fireEvent.change(valueInput(), { target: { value: 'v3' } });
    expect(screen.queryByTitle('External change available — click to resolve')).toBeNull();
  });

  // Two-conflict setup shared by the banner legs: value and Expires are
  // the two non-identity fields with 3+ distinct states (a live change
  // to name/domain/path moves the jar identity — that's deleted-under-
  // you — and a boolean can only converge, never three-way diverge).
  async function divergeValueAndExpires(container: HTMLElement, rows: { current: readonly SiteJarCookie[] }) {
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'my-value-draft' } });
    fireEvent.click(screen.getByRole('radio', { name: 'On date' }));
    const dt = container.querySelector('.dt-cookie-edit-datetime') as HTMLInputElement;
    fireEvent.change(dt, { target: { value: '2099-01-01T00:00' } });
    rows.current = [makeJarCookie({ value: 'their-value', expirationDate: 4102444800, session: false })];
    invalidateJarCache();
    await waitFor(() => expect(screen.getAllByTitle('External change available — click to resolve').length).toBe(2));
  }

  it('banners at 2+ conflicts; Use all saved adopts the whole live form', async () => {
    const rows = { current: [COOKIE] as readonly SiteJarCookie[] };
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows.current)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const { container } = render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await divergeValueAndExpires(container, rows);
    expect(screen.getByText(/changed externally while you were editing/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Review changes' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Use all saved' }));
    await waitFor(() => expect(valueInput().value).toBe('their-value'));
    expect(screen.queryByText(/changed externally while you were editing/)).toBeNull();
    // Fully adopted ⇒ the form is the live canonical again.
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
  });

  it('Keep all mine dismisses every conflict and keeps the drafts', async () => {
    const rows = { current: [COOKIE] as readonly SiteJarCookie[] };
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows.current)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const { container } = render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await divergeValueAndExpires(container, rows);
    fireEvent.click(screen.getByRole('button', { name: 'Keep all mine' }));
    await waitFor(() => expect(screen.queryByTitle('External change available — click to resolve')).toBeNull());
    expect(valueInput().value).toBe('my-value-draft');
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(false);
  });

  it('Review opens the merge dialog over the 9-field JSON projections; completing writes the merged form and settles the conflicts', async () => {
    const rows = { current: [COOKIE] as readonly SiteJarCookie[] };
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows.current)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    // The merge commit toasts via App.useApp() — the provider must exist.
    const { container } = render(
      <AntApp>
        <CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />
      </AntApp>,
    );

    await divergeValueAndExpires(container, rows);
    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));

    const dialog = await screen.findByTestId('merge-dialog');
    expect(dialog.getAttribute('data-language')).toBe('json');
    const saved = JSON.parse(screen.getByTestId('merge-saved').textContent ?? '');
    const mine = JSON.parse(screen.getByTestId('merge-mine').textContent ?? '');
    const base = JSON.parse(screen.getByTestId('merge-base').textContent ?? '');
    expect(saved).toMatchObject({ name: 'sid', value: 'their-value' });
    expect(mine).toMatchObject({ value: 'my-value-draft', expires: '2099-01-01T00:00' });
    expect(base).toMatchObject({ value: 'abc', expires: 'Session' });

    // Hand-merge: the saved value, my expires.
    fireEvent.change(screen.getByLabelText('Merge result'), {
      target: { value: JSON.stringify({ ...mine, value: 'their-value' }) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Complete merge' }));

    await waitFor(() => expect(screen.queryByTestId('merge-dialog')).toBeNull());
    expect(await screen.findByText(/Merge applied to the form/)).toBeTruthy();
    expect(valueInput().value).toBe('their-value');
    expect((container.querySelector('.dt-cookie-edit-datetime') as HTMLInputElement).value).toBe('2099-01-01T00:00');
    // Merged-to-saved falls out via catch-up; kept-mine is dismissed.
    await waitFor(() => expect(screen.queryByTitle('External change available — click to resolve')).toBeNull());
    expect(screen.queryByText(/changed externally while you were editing/)).toBeNull();
    // The merge lands in the FORM — Save still commits to the jar.
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(false);
  });

  it('cancelling the merge dialog is inert — drafts and conflicts stay', async () => {
    const rows = { current: [COOKIE] as readonly SiteJarCookie[] };
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows.current)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const { container } = render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await divergeValueAndExpires(container, rows);
    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));
    await screen.findByTestId('merge-dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel merge' }));

    expect(screen.queryByTestId('merge-dialog')).toBeNull();
    expect(valueInput().value).toBe('my-value-draft');
    expect(screen.getAllByTitle('External change available — click to resolve').length).toBe(2);
    expect(screen.getByText(/changed externally while you were editing/)).toBeTruthy();
  });

  it('deleted-under-you: Discard my edits drops the drafts to the honest empty state', async () => {
    let rows: readonly SiteJarCookie[] = [COOKIE];
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(rows)));
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'my-draft' } });
    rows = [];
    invalidateJarCache();

    expect(await screen.findByText(/deleted in the browser/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Discard my edits' }));
    expect(await screen.findByText('Cookie no longer in the jar')).toBeTruthy();
    expect(screen.queryByText(/deleted in the browser/)).toBeNull();
  });

  it('routes Reveal in Storage back to the Cookies section', async () => {
    installJar([COOKIE], {});
    const onReveal = vi.fn();
    render(<CookieEditorTab tab={TAB} onRevealInStorage={onReveal} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.click(screen.getByText('Reveal in Storage'));
    expect(onReveal).toHaveBeenCalledTimes(1);
  });
});

describe('a new cookie’s draft, and a form handed over', () => {
  const FORM = { ...emptyEditForm({ domain: 'openheaders.io', secure: true }), name: 'fresh', value: 'typed' };
  const DRAFT = buildCookieDraftTab({
    nonce: 'n1',
    form: FORM,
    title: 'Add cookie',
    scopeUrl: SCOPE_URL,
    timestamp: 1_770_000_000_000,
  });
  const WRITTEN = makeJarCookie({ name: 'fresh', value: 'typed' });

  const REPLACES_NOTE = 'A cookie with this name, domain and path already exists — Save replaces it.';

  it('a draft shows the form it was opened with, is unsaved from the start, and reads the jar it would join', async () => {
    const fetcher = vi.fn(() => Promise.resolve([COOKIE] as readonly SiteJarCookie[] | null));
    setSiteCookieJarFetcher(fetcher);
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const onDirtyChange = vi.fn();
    render(<CookieEditorTab tab={DRAFT} onRevealInStorage={vi.fn()} onDirtyChange={onDirtyChange} />);

    await waitFor(() => expect(nameInput().value).toBe('fresh'));
    expect(valueInput().value).toBe('typed');
    // Read through the address the cookie would be written through: no cookie is at its place.
    await waitFor(() => expect(fetcher).toHaveBeenCalledWith(SCOPE_URL));
    expect(screen.queryByText(REPLACES_NOTE)).toBeNull();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(false);
    // No cookie yet to read again, or to point at in Storage.
    expect(screen.queryByLabelText('Refresh cookie')).toBeNull();
    expect(screen.queryByText('Reveal in Storage')).toBeNull();
  });

  it('a draft’s first Save writes the cookie and re-keys the tab to it', async () => {
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: WRITTEN }));
    const remove = vi.fn(() => Promise.resolve(true));
    const onRekeyed = vi.fn();
    installJar([COOKIE], { set, remove });
    render(<CookieEditorTab tab={DRAFT} onRevealInStorage={vi.fn()} onRekeyed={onRekeyed} />);

    await waitFor(() => expect(nameInput().value).toBe('fresh'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onRekeyed).toHaveBeenCalledWith(jarCookieToKey(WRITTEN)));
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0]).toMatchObject([{ name: 'fresh', value: 'typed', domain: 'openheaders.io', path: '/' }]);
    expect(remove).not.toHaveBeenCalled();
  });

  it('a draft at a place a cookie already holds says so before the Save, and its Save replaces that cookie', async () => {
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: WRITTEN }));
    const onRekeyed = vi.fn();
    // As a browser's jar hands its cookies over: each names its store.
    installJar([COOKIE, makeJarCookie({ name: 'fresh', value: 'held', storeId: '0' })], { set });
    render(<CookieEditorTab tab={DRAFT} onRevealInStorage={vi.fn()} onRekeyed={onRekeyed} />);

    expect(await screen.findByText(REPLACES_NOTE)).toBeTruthy();
    expect(set).not.toHaveBeenCalled();
    // A name no cookie holds: nothing to say.
    fireEvent.change(nameInput(), { target: { value: 'fresh2' } });
    expect(screen.queryByText(REPLACES_NOTE)).toBeNull();
    fireEvent.change(nameInput(), { target: { value: 'fresh' } });
    expect(screen.getByText(REPLACES_NOTE)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onRekeyed).toHaveBeenCalledWith(jarCookieToKey(WRITTEN)));
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0]).toMatchObject([{ name: 'fresh', value: 'typed' }]);
    expect(screen.queryByText(/Pick a different identity/)).toBeNull();
  });

  it('a cookie’s own document never says it replaces a cookie', async () => {
    installJar([COOKIE], { set: vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: COOKIE })) });
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(valueInput(), { target: { value: 'next' } });
    expect(screen.queryByText(REPLACES_NOTE)).toBeNull();
  });

  // The Secure one is the whole domain’s: another identity than a draft’s, so no collision.
  const SECURE_ABOVE = makeJarCookie({ name: 'fresh', domain: '.openheaders.io', hostOnly: false });

  function plainDraft(scopeUrl: string) {
    return buildCookieDraftTab({
      nonce: 'n2',
      form: { ...FORM, secure: false },
      title: 'Add cookie',
      scopeUrl,
      timestamp: 1_770_000_000_000,
    });
  }

  function installChromiumJar(
    cookies: readonly SiteJarCookie[],
    set: (edit: JarCookieEdit) => Promise<CookieWriteResult>,
  ) {
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve(cookies)));
    setCookieJarWriter({ engine: 'chromium', set, remove: vi.fn(() => Promise.resolve(false)) });
  }

  it('a plain draft on a plain http page is held at Save by the Secure cookie of its name, and says why', async () => {
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: WRITTEN }));
    const onRekeyed = vi.fn();
    installChromiumJar([SECURE_ABOVE], set);
    render(
      <CookieEditorTab tab={plainDraft('http://openheaders.io/')} onRevealInStorage={vi.fn()} onRekeyed={onRekeyed} />,
    );

    await waitFor(() => expect(nameInput().value).toBe('fresh'));
    // A draft is held against the jar at its Save: nothing holds Save before the press.
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/A Secure cookie named “fresh” already covers this host/)).toBeTruthy();
    expect(set).not.toHaveBeenCalled();
    expect(onRekeyed).not.toHaveBeenCalled();
    expect(valueInput().value).toBe('typed');
  });

  it('a plain draft on an https page is written as that page would write it, a Secure cookie of its name or not', async () => {
    const stored = makeJarCookie({ name: 'fresh', value: 'typed', secure: false });
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: stored }));
    const onRekeyed = vi.fn();
    installChromiumJar([SECURE_ABOVE], set);
    render(<CookieEditorTab tab={plainDraft(SCOPE_URL)} onRevealInStorage={vi.fn()} onRekeyed={onRekeyed} />);

    await waitFor(() => expect(nameInput().value).toBe('fresh'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onRekeyed).toHaveBeenCalledWith(jarCookieToKey(stored)));
    expect(set.mock.calls[0]).toMatchObject([{ name: 'fresh', secure: false, pageOrigin: 'https://openheaders.io' }]);
    expect(screen.queryByText(/A Secure cookie named/)).toBeNull();
  });

  it('Secure turned off on an https page’s cookie is saved in place; on a plain http page the form says why not', async () => {
    const set = vi.fn((edit: JarCookieEdit) =>
      Promise.resolve<CookieWriteResult>({ cookie: { ...COOKIE, secure: edit.secure } }),
    );
    installChromiumJar([COOKIE], set);
    const turnedOff = (scopeUrl: string) =>
      buildCookieTab({
        cookieKey: jarCookieToKey(COOKIE),
        scopeUrl,
        handOff: { ...jarCookieToEditForm(COOKIE), secure: false },
        timestamp: 1_770_000_000_000,
      });
    const onHttps = render(
      <CookieEditorTab tab={turnedOff(SCOPE_URL)} onRevealInStorage={vi.fn()} onRekeyed={vi.fn()} />,
    );

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    expect(screen.queryByText(/A Secure cookie named/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
    expect(set.mock.calls[0]).toMatchObject([{ name: 'sid', secure: false, pageOrigin: 'https://openheaders.io' }]);
    onHttps.unmount();

    render(<CookieEditorTab tab={turnedOff('http://openheaders.io/')} onRevealInStorage={vi.fn()} />);
    expect(await screen.findByText(/A Secure cookie named “sid” already covers this host/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('a draft for a one-label host says it replaces that host’s own cookie where the jar is Chromium’s', async () => {
    const local = buildCookieDraftTab({
      nonce: 'n3',
      form: { ...FORM, domain: 'localhost', hostOnly: false, secure: false },
      title: 'Add cookie',
      scopeUrl: 'http://localhost/',
      timestamp: 1_770_000_000_000,
    });
    const held = makeJarCookie({ name: 'fresh', value: 'held', domain: 'localhost', secure: false });
    const stored = makeJarCookie({ name: 'fresh', value: 'typed', domain: 'localhost', secure: false });
    const set = vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: stored }));
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve([held])));
    setCookieJarWriter({ engine: 'chromium', set, remove: vi.fn(() => Promise.resolve(false)) });
    render(<CookieEditorTab tab={local} onRevealInStorage={vi.fn()} onRekeyed={vi.fn()} />);

    // Domain is typed with Host-only off: that jar keeps the cookie host-only, where the held one is.
    expect(await screen.findByText(REPLACES_NOTE)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
  });

  it('lays an edit’s handed-over fields over the jar’s, and a re-read shows the jar', async () => {
    const fetcher = vi.fn(() => Promise.resolve([COOKIE] as readonly SiteJarCookie[] | null));
    setSiteCookieJarFetcher(fetcher);
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const carried = buildCookieTab({
      cookieKey: jarCookieToKey(COOKIE),
      scopeUrl: SCOPE_URL,
      handOff: { ...jarCookieToEditForm(COOKIE), value: 'mid-edit' },
      timestamp: 1_770_000_000_000,
    });
    render(<CookieEditorTab tab={carried} onRevealInStorage={vi.fn()} />);

    await waitFor(() => expect(valueInput().value).toBe('mid-edit'));
    expect(nameInput().value).toBe('sid');
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(false);

    // The person's own re-read throws the carried fields away, like any draft.
    fireEvent.click(screen.getByLabelText('Refresh cookie'));
    fireEvent.click(screen.getByLabelText('Refresh cookie — click again to confirm'));
    await waitFor(() => expect(valueInput().value).toBe('abc'));
  });

  it('a save in place tells the tab its handed-over form is spent', async () => {
    const set = vi.fn((edit: JarCookieEdit) =>
      Promise.resolve<CookieWriteResult>({ cookie: { ...COOKIE, value: edit.value } }),
    );
    const onRekeyed = vi.fn();
    installJar([COOKIE], { set });
    const carried = buildCookieTab({
      cookieKey: jarCookieToKey(COOKIE),
      scopeUrl: SCOPE_URL,
      handOff: { ...jarCookieToEditForm(COOKIE), value: 'mid-edit' },
      timestamp: 1_770_000_000_000,
    });
    render(<CookieEditorTab tab={carried} onRevealInStorage={vi.fn()} onRekeyed={onRekeyed} />);

    await waitFor(() => expect(valueInput().value).toBe('mid-edit'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onRekeyed).toHaveBeenCalledWith(jarCookieToKey(COOKIE)));
    expect(set.mock.calls[0]).toMatchObject([{ name: 'sid', value: 'mid-edit' }]);
  });

  it('a read the document waits on lands though a catch-up starts beside it', async () => {
    installJar([COOKIE], {});
    const tabOfStrip = (active: boolean, scopeUrl: string) => (
      <TabActiveProvider value={active}>
        <CookieEditorTab tab={{ ...TAB, scopeUrl }} onRevealInStorage={vi.fn()} />
      </TabActiveProvider>
    );
    const view = render(tabOfStrip(false, SCOPE_URL));
    await waitFor(() => expect(nameInput().value).toBe('sid'));

    // Another address to read the jar through and the document shown, in
    // one step: its own read and a shown tab's catch-up start together.
    view.rerender(tabOfStrip(true, `${SCOPE_URL}account`));

    await waitFor(() => expect(nameInput().value).toBe('sid'));
    expect(screen.queryByText('Loading…')).toBeNull();
  });
});

describe('a sentence that names a cookie the jar holds ends in a link to it', () => {
  const FORM = { ...emptyEditForm({ domain: 'openheaders.io', secure: true }), name: 'fresh', value: 'typed' };
  const draft = (form: typeof FORM, scopeUrl: string): CookieInspectorTab =>
    buildCookieDraftTab({ nonce: 'n9', form, title: 'Add cookie', scopeUrl, timestamp: 1_770_000_000_000 });

  /** Render the document under a host that shows jar rows, and answer the host's revealer. */
  function renderShown(tab: CookieInspectorTab) {
    const reveal = vi.fn();
    function Shell({ children }: { children: ReactNode }) {
      useRegisterCookieRevealer(reveal);
      return children;
    }
    render(
      <StorageRevealIntentProvider>
        <Shell>
          <CookieEditorTab tab={tab} onRevealInStorage={vi.fn()} onRekeyed={vi.fn()} />
        </Shell>
      </StorageRevealIntentProvider>,
    );
    return reveal;
  }

  it('the cookie at the place a move asks for', async () => {
    const taken = makeJarCookie({ name: 'taken' });
    installJar([COOKIE, taken], {});
    const reveal = renderShown(TAB);
    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(nameInput(), { target: { value: 'taken' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText(/already exists/);

    fireEvent.click(screen.getByRole('button', { name: 'Go to cookie →' }));

    expect(reveal).toHaveBeenCalledWith({ rows: [jarCookieRowKey(taken)], origin: 'https://openheaders.io' });
    expect(nameInput().value).toBe('taken');
  });

  it('the two cookies a move left when the one it came from could not be deleted', async () => {
    const renamed = makeJarCookie({ name: 'sid2' });
    installJar([COOKIE], {
      set: vi.fn(() => Promise.resolve<CookieWriteResult>({ cookie: renamed })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const reveal = renderShown(TAB);
    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(nameInput(), { target: { value: 'sid2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Go to cookies →' }));

    expect(reveal).toHaveBeenCalledWith({
      rows: [jarCookieRowKey(renamed), jarCookieRowKey(COOKIE)],
      origin: 'https://openheaders.io',
    });
  });

  it('the cookie a draft’s Save would replace', async () => {
    const held = makeJarCookie({ name: 'fresh', value: 'held', storeId: '0' });
    installJar([COOKIE, held], {});
    const reveal = renderShown(draft(FORM, SCOPE_URL));

    fireEvent.click(await screen.findByRole('button', { name: 'Go to cookie →' }));

    expect(reveal).toHaveBeenCalledWith({ rows: [jarCookieRowKey(held)], origin: 'https://openheaders.io' });
  });

  it('the Secure cookie that holds a plain draft at its Save', async () => {
    const above = makeJarCookie({ name: 'fresh', domain: '.openheaders.io', hostOnly: false });
    setSiteCookieJarFetcher(vi.fn(() => Promise.resolve([above])));
    setCookieJarWriter({
      engine: 'chromium',
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const reveal = renderShown(draft({ ...FORM, secure: false }, 'http://openheaders.io/'));
    await waitFor(() => expect(nameInput().value).toBe('fresh'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText(/A Secure cookie named “fresh” already covers this host/);

    fireEvent.click(screen.getByRole('button', { name: 'Go to cookie →' }));

    expect(reveal).toHaveBeenCalledWith({ rows: [jarCookieRowKey(above)], origin: 'http://openheaders.io' });
  });

  it('draws no link on a host that shows no jar rows', async () => {
    installJar([COOKIE, makeJarCookie({ name: 'taken' })], {});
    render(<CookieEditorTab tab={TAB} onRevealInStorage={vi.fn()} />);
    await waitFor(() => expect(nameInput().value).toBe('sid'));
    fireEvent.change(nameInput(), { target: { value: 'taken' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByText(/already exists/);
    expect(screen.queryByRole('button', { name: /Go to cookie/ })).toBeNull();
  });
});

describe('a language change under the document', () => {
  beforeAll(() => loadCatalog('de'));

  const inLanguage = (locale: string, tab: CookieInspectorTab) => (
    <LocaleContext.Provider value={{ locale, direction: 'ltr', t: getTranslator(locale) }}>
      <CookieEditorTab tab={tab} onRevealInStorage={vi.fn()} />
    </LocaleContext.Provider>
  );

  it('leaves a cookie’s tab what was typed and not saved, and reads the jar no second time', async () => {
    const fetcher = vi.fn(() => Promise.resolve([COOKIE] as readonly SiteJarCookie[] | null));
    setSiteCookieJarFetcher(fetcher);
    setCookieJarWriter({
      set: vi.fn(() => Promise.resolve({ cookie: null })),
      remove: vi.fn(() => Promise.resolve(false)),
    });
    const view = render(inLanguage('en', TAB));
    await waitFor(() => expect(valueInput().value).toBe('abc'));
    fireEvent.change(valueInput(), { target: { value: 'typed, not saved' } });
    const reads = fetcher.mock.calls.length;

    view.rerender(inLanguage('de', TAB));
    await act(async () => {});

    expect(screen.getByDisplayValue('typed, not saved')).toBeTruthy();
    expect(screen.queryByDisplayValue('abc')).toBeNull();
    expect(fetcher.mock.calls.length).toBe(reads);
  });

  it('leaves a draft what was typed after its form was handed over', async () => {
    const draft = buildCookieDraftTab({
      nonce: 'n-language',
      form: { ...emptyEditForm({ domain: 'openheaders.io', secure: true }), name: 'fresh', value: 'handed over' },
      title: 'Add cookie',
      scopeUrl: SCOPE_URL,
      timestamp: 1_770_000_000_000,
    });
    installJar([COOKIE], {});
    const view = render(inLanguage('en', draft));
    await waitFor(() => expect(valueInput().value).toBe('handed over'));
    fireEvent.change(valueInput(), { target: { value: 'typed in the draft' } });

    view.rerender(inLanguage('de', draft));
    await act(async () => {});

    expect(screen.getByDisplayValue('typed in the draft')).toBeTruthy();
    expect(screen.queryByDisplayValue('handed over')).toBeNull();
  });
});
