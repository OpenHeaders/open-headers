/**
 * Save as a layer of the page's keymap: one press saves one surface —
 * the one shown last — and never the page beneath it too.
 */

import { useSaveKey } from '@openheaders/ui/shared/hooks/dom/useSaveKey';
import { useSaveShortcut } from '@openheaders/ui/shared/hooks/dom/useSaveShortcut';
import { useKeymapBindings } from '@openheaders/ui/shared/keyboard';
// Side-effect import — the Save chord is read from the settings store.
import '@openheaders/ui/workbench/settings/schema';
import { reset as resetSetting, set as setSetting } from '@openheaders/ui/workbench/settings/store';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

function pressSave(): boolean {
  return window.dispatchEvent(
    new KeyboardEvent('keydown', { key: 's', code: 'KeyS', metaKey: true, cancelable: true }),
  );
}

/** The workbench's own Save, on the page. */
function Page({ onSave }: { onSave: () => void }): null {
  useKeymapBindings([{ chord: () => 'mod+s', run: onSave }]);
  return null;
}

/** A popover with a form: its Save is the closure it holds while it can save. */
function Popover({ onSave, shown }: { onSave: (() => void) | null; shown?: boolean }): null {
  const { handleSaveRef } = useSaveShortcut(shown);
  handleSaveRef.current = onSave;
  return null;
}

/** A dialog, a value editor, a document. */
function Dialog({ onSave, shown }: { onSave: () => void; shown?: boolean }): null {
  useSaveKey(onSave, shown);
  return null;
}

afterEach(() => {
  cleanup();
  resetSetting('keyboard.save');
});

describe('one press of Save', () => {
  it('saves the popover shown over the page, and not the page', () => {
    const page = vi.fn();
    const popover = vi.fn();
    render(
      <>
        <Page onSave={page} />
        <Popover onSave={popover} />
      </>,
    );

    expect(pressSave()).toBe(false);
    expect(popover).toHaveBeenCalledTimes(1);
    expect(page).not.toHaveBeenCalled();
  });

  it('saves the surface shown last of two', () => {
    const popover = vi.fn();
    const valueEditor = vi.fn();
    render(
      <>
        <Popover onSave={popover} />
        <Dialog onSave={valueEditor} />
      </>,
    );

    pressSave();
    expect(valueEditor).toHaveBeenCalledTimes(1);
    expect(popover).not.toHaveBeenCalled();
  });

  it('is taken by a top surface with nothing to save, and saves nothing beneath it', () => {
    const page = vi.fn();
    const beneath = vi.fn();
    render(
      <>
        <Page onSave={page} />
        <Popover onSave={beneath} />
        <Popover onSave={null} />
      </>,
    );

    expect(pressSave()).toBe(false);
    expect(beneath).not.toHaveBeenCalled();
    expect(page).not.toHaveBeenCalled();
  });

  it('is the page’s again once the surface is hidden', () => {
    const page = vi.fn();
    const form = vi.fn();
    render(
      <>
        <Page onSave={page} />
        <Popover onSave={form} shown={false} />
        <Dialog onSave={form} shown={false} />
      </>,
    );

    pressSave();
    expect(form).not.toHaveBeenCalled();
    expect(page).toHaveBeenCalledTimes(1);
  });

  it('follows a rebind of Save on every surface: one Save chord everywhere', () => {
    const popover = vi.fn();
    const dialog = vi.fn();
    const pressRebound = (): boolean =>
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'S', code: 'KeyS', metaKey: true, shiftKey: true, cancelable: true }),
      );
    setSetting('keyboard.save', 'mod+shift+s');
    const view = render(<Popover onSave={popover} />);

    expect(pressSave()).toBe(true);
    expect(popover).not.toHaveBeenCalled();
    expect(pressRebound()).toBe(false);
    expect(popover).toHaveBeenCalledTimes(1);

    view.rerender(<Dialog onSave={dialog} />);
    expect(pressSave()).toBe(true);
    expect(dialog).not.toHaveBeenCalled();
    expect(pressRebound()).toBe(false);
    expect(dialog).toHaveBeenCalledTimes(1);
  });

  it('saves no surface by key while Save is unbound', () => {
    const dialog = vi.fn();
    setSetting('keyboard.save', '');
    render(<Dialog onSave={dialog} />);

    expect(pressSave()).toBe(true);
    expect(dialog).not.toHaveBeenCalled();
  });
});
