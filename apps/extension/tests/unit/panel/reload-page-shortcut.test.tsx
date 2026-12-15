/**
 * The DevTools panel's reload chord.
 *
 * `useReloadPageShortcut` (mounted by the panel's root) declares one
 * binding on the page's keymap: the chord kept under
 * `keyboard.devpanel.reloadPage` calls the caller's reload. It is left
 * alone while a field has focus, while the caller has no page to reload,
 * and when unbound; a rebind is live. The hook says the chord for the
 * hints that draw it.
 */

import { useReloadPageShortcut } from '@openheaders/ui/panel/components/reload-page-shortcut';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const reload = vi.fn();

function Harness({ onReload }: { onReload: (() => void) | null }) {
  const label = useReloadPageShortcut(onReload);
  return <output data-testid="label">{label}</output>;
}

function press(init: KeyboardEventInit): boolean {
  return document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
}

function pressShiftR(): boolean {
  return press({ key: 'R', code: 'KeyR', shiftKey: true });
}

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  reload.mockReset();
});

afterEach(() => {
  cleanup();
  __resetStoreForTests();
});

describe('the panel’s reload chord', () => {
  it('reloads on Shift with R, and takes the press', () => {
    render(<Harness onReload={reload} />);

    expect(pressShiftR()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('leaves the browser’s own reload chord alone', () => {
    render(<Harness onReload={reload} />);

    expect(press({ key: 'r', code: 'KeyR', metaKey: true })).toBe(true);
    expect(press({ key: 'r', code: 'KeyR', ctrlKey: true })).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it('ignores the chord while a text field is focused', () => {
    render(
      <>
        <Harness onReload={reload} />
        <input data-testid="field" />
      </>,
    );
    (screen.getByTestId('field') as HTMLInputElement).focus();

    expect(pressShiftR()).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it('ignores the chord while there is no page to reload', () => {
    render(<Harness onReload={null} />);

    expect(pressShiftR()).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it('follows a rebind without a reload, and says the chord it is on', () => {
    render(<Harness onReload={reload} />);
    expect(screen.getByTestId('label').textContent).toMatch(/R$/);

    act(() => set('keyboard.devpanel.reloadPage', 'shift+l'));
    expect(screen.getByTestId('label').textContent).toMatch(/L$/);
    pressShiftR();
    expect(reload).not.toHaveBeenCalled();
    press({ key: 'L', code: 'KeyL', shiftKey: true });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does nothing, and says nothing, when unbound', () => {
    render(<Harness onReload={reload} />);

    act(() => set('keyboard.devpanel.reloadPage', ''));
    expect(screen.getByTestId('label').textContent).toBe('');
    expect(pressShiftR()).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });
});
