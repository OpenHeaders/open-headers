/**
 * The page's keymap: one key listener, the bindings its surfaces
 * declare, one owner a press.
 */

import { type KeymapBinding, registerKeymapBindings, useKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

function press(init: KeyboardEventInit, from: EventTarget = document): boolean {
  return from.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
}

function pressShiftD(from?: EventTarget): boolean {
  return press({ key: 'D', code: 'KeyD', shiftKey: true }, from);
}

function Surface({ bindings }: { bindings: readonly KeymapBinding[] }): null {
  useKeymapBindings(bindings);
  return null;
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('the page’s keymap', () => {
  it('runs the binding a press belongs to, and takes the press', () => {
    const run = vi.fn();
    render(<Surface bindings={[{ chord: () => 'shift+d', run }]} />);

    expect(pressShiftD()).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('leaves a press nobody owns to the browser', () => {
    const run = vi.fn();
    render(<Surface bindings={[{ chord: () => 'shift+d', run }]} />);

    expect(press({ key: 'R', code: 'KeyR', shiftKey: true })).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it('leaves a typed character to the focused field', () => {
    const run = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'shift+d', run }]} />
        <input data-testid="field" />
      </>,
    );
    screen.getByTestId('field').focus();

    expect(pressShiftD()).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it('leaves a typed character to a focused code editor', () => {
    const run = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'shift+d', run }]} />
        <div className="monaco-editor">
          <div className="native-edit-context" role="textbox" tabIndex={0} data-testid="editor" />
        </div>
      </>,
    );
    const editor = screen.getByTestId('editor');
    editor.focus();

    expect(pressShiftD(editor)).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it('runs a chord with Cmd or Ctrl held from inside a field', () => {
    const run = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'mod+k', run }]} />
        <input data-testid="field" />
      </>,
    );
    const field = screen.getByTestId('field');
    field.focus();

    expect(press({ key: 'k', code: 'KeyK', metaKey: true }, field)).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('gives a press to one surface alone: the one that declared first', () => {
    const first = vi.fn();
    const second = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'shift+d', run: first }]} />
        <Surface bindings={[{ chord: () => 'shift+d', run: second }]} />
      </>,
    );

    pressShiftD();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  it('reads a surface’s bindings at the press', () => {
    const before = vi.fn();
    const after = vi.fn();
    const view = render(<Surface bindings={[{ chord: () => 'shift+d', run: before }]} />);

    view.rerender(<Surface bindings={[{ chord: () => 'shift+d', run: after }]} />);
    pressShiftD();
    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('forgets a surface that is gone', () => {
    const run = vi.fn();
    const view = render(<Surface bindings={[{ chord: () => 'shift+d', run }]} />);

    view.unmount();
    expect(pressShiftD()).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it('listens only while a binding is declared', () => {
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const keydownCalls = (spy: typeof added | typeof removed): number =>
      spy.mock.calls.filter(([type]) => type === 'keydown').length;

    const takeBackFirst = registerKeymapBindings(() => []);
    const takeBackSecond = registerKeymapBindings(() => []);
    expect(keydownCalls(added)).toBe(1);

    takeBackFirst();
    expect(keydownCalls(removed)).toBe(0);
    takeBackSecond();
    expect(keydownCalls(removed)).toBe(1);

    added.mockRestore();
    removed.mockRestore();
  });
});
