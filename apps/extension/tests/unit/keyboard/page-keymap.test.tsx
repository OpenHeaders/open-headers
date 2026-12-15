/**
 * The page's keymap: one key listener, the bindings its surfaces
 * declare, one owner a press.
 */

import {
  type KeymapBinding,
  registerKeymapBindings,
  runKeymapPress,
  useFieldKeymapBindings,
  useKeymapBindings,
  useLayerKeymapBindings,
} from '@openheaders/ui/shared/keyboard';
import { cleanup, render, screen } from '@testing-library/react';
import { type ReactNode, useRef } from 'react';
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

function Layer({ bindings, shown }: { bindings: readonly KeymapBinding[]; shown?: boolean }): null {
  useLayerKeymapBindings(bindings, shown);
  return null;
}

/** A dialog with a layer of its own: the layer stands in the dialog. */
function Dialog({ bindings, children }: { bindings: readonly KeymapBinding[]; children?: ReactNode }) {
  const title = useRef<HTMLSpanElement>(null);
  useLayerKeymapBindings(bindings, true, () => title.current);
  return (
    <div role="dialog" aria-modal="true">
      <span ref={title} />
      {children}
    </div>
  );
}

function Box({ bindings }: { bindings: readonly KeymapBinding[] }) {
  const box = useRef<HTMLInputElement>(null);
  useFieldKeymapBindings(box, bindings);
  return <input ref={box} data-testid="box" />;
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

  it('gives a press in a field to the field’s own binding, ahead of the page’s', () => {
    const closeTab = vi.fn();
    const wholeWord = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'alt+w', run: closeTab }]} />
        <Box bindings={[{ chord: () => 'alt+w', run: wholeWord }]} />
        <button type="button" data-testid="row" />
      </>,
    );

    const box = screen.getByTestId('box');
    box.focus();
    expect(press({ key: 'w', code: 'KeyW', altKey: true }, box)).toBe(false);
    expect(wholeWord).toHaveBeenCalledTimes(1);
    expect(closeTab).not.toHaveBeenCalled();

    const row = screen.getByTestId('row');
    row.focus();
    press({ key: 'w', code: 'KeyW', altKey: true }, row);
    expect(wholeWord).toHaveBeenCalledTimes(1);
    expect(closeTab).toHaveBeenCalledTimes(1);
  });

  it('keeps the page’s bindings quiet under a modal dialog, and takes the press', () => {
    const run = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'mod+k', run }]} />
        <div role="dialog" aria-modal="true">
          <button type="button" data-testid="confirm" />
        </div>
      </>,
    );
    const confirm = screen.getByTestId('confirm');
    confirm.focus();

    expect(press({ key: 'k', code: 'KeyK', metaKey: true }, confirm)).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it('leaves a chord nothing beneath the dialog holds to the browser', () => {
    render(
      <>
        <Surface bindings={[{ chord: () => 'mod+k', run: () => {} }]} />
        <Surface bindings={[{ chord: () => 'alt+w', when: () => false, run: () => {} }]} />
        <div role="dialog" aria-modal="true">
          <button type="button" data-testid="confirm" />
        </div>
      </>,
    );
    const confirm = screen.getByTestId('confirm');
    confirm.focus();

    expect(press({ key: 'j', code: 'KeyJ', metaKey: true }, confirm)).toBe(true);
    // A binding that is not live keeps nothing: no tab to close, the browser closes its own.
    expect(press({ key: 'w', code: 'KeyW', altKey: true }, confirm)).toBe(true);
  });

  it('leaves a press a field acts on as it came under a dialog: it presses the dialog’s button', () => {
    const run = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'enter', run }]} />
        <Surface bindings={[{ chord: () => 'shift+d', run }]} />
        <div role="dialog" aria-modal="true">
          <button type="button" data-testid="confirm" />
        </div>
      </>,
    );
    const confirm = screen.getByTestId('confirm');
    confirm.focus();

    expect(press({ key: 'Enter', code: 'Enter' }, confirm)).toBe(true);
    expect(pressShiftD(confirm)).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it('tells a widget that hands a press over under a dialog that the press is its own', () => {
    const run = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'mod+[', run }]} />
        <div role="dialog" aria-modal="true" />
      </>,
    );
    const outdent = new KeyboardEvent('keydown', { key: '[', code: 'BracketLeft', metaKey: true, cancelable: true });

    expect(runKeymapPress(outdent)).toBe(false);
    expect(outdent.defaultPrevented).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it('keeps them quiet with the focus in a popover drawn over the dialog, and gives them back once it is closed', () => {
    const run = vi.fn();
    function Page({ dialogClosed }: { dialogClosed: boolean }) {
      return (
        <>
          <Surface bindings={[{ chord: () => 'mod+k', run }]} />
          <div style={dialogClosed ? { display: 'none' } : undefined}>
            <div role="dialog" aria-modal="true" />
          </div>
          <div data-testid="popover">
            <button type="button" data-testid="option" />
          </div>
        </>
      );
    }
    const { rerender } = render(<Page dialogClosed={false} />);
    const option = screen.getByTestId('option');
    option.focus();

    expect(press({ key: 'k', code: 'KeyK', metaKey: true }, option)).toBe(false);
    expect(run).not.toHaveBeenCalled();

    rerender(<Page dialogClosed />);

    expect(press({ key: 'k', code: 'KeyK', metaKey: true }, option)).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('takes a press a widget hands over: the owner runs, and the widget is told', () => {
    const run = vi.fn();
    render(<Surface bindings={[{ chord: () => 'mod+k', run }]} />);
    const owned = new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', metaKey: true, cancelable: true });
    const unowned = new KeyboardEvent('keydown', { key: 'j', code: 'KeyJ', metaKey: true, cancelable: true });

    expect(runKeymapPress(owned)).toBe(true);
    expect(owned.defaultPrevented).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);

    expect(runKeymapPress(unowned)).toBe(false);
    expect(unowned.defaultPrevented).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('leaves a press to a widget that does not yield to its owner', () => {
    const run = vi.fn();
    render(<Surface bindings={[{ chord: () => 'alt+w', run }]} />);
    const kept = new KeyboardEvent('keydown', { key: 'w', code: 'KeyW', altKey: true, cancelable: true });

    expect(runKeymapPress(kept, (owner) => owner.alwaysAnswers === true)).toBe(false);
    expect(kept.defaultPrevented).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it('gives a press to a layer shown over the page, ahead of the page’s binding', () => {
    const pageSave = vi.fn();
    const popoverSave = vi.fn();
    const view = render(
      <>
        <Layer bindings={[{ chord: () => 'mod+s', run: popoverSave }]} />
        <Surface bindings={[{ chord: () => 'mod+s', run: pageSave }]} />
      </>,
    );

    expect(press({ key: 's', code: 'KeyS', metaKey: true })).toBe(false);
    expect(popoverSave).toHaveBeenCalledTimes(1);
    expect(pageSave).not.toHaveBeenCalled();

    view.rerender(<Surface bindings={[{ chord: () => 'mod+s', run: pageSave }]} />);
    press({ key: 's', code: 'KeyS', metaKey: true });
    expect(popoverSave).toHaveBeenCalledTimes(1);
    expect(pageSave).toHaveBeenCalledTimes(1);
  });

  it('asks the layer shown last first, and one that is hidden not at all', () => {
    const form = vi.fn();
    const dialog = vi.fn();
    const formKeys = [{ chord: () => 'mod+s', run: form }];
    const dialogKeys = [{ chord: () => 'mod+s', run: dialog }];
    const view = render(
      <>
        <Layer bindings={formKeys} />
        <Layer bindings={dialogKeys} />
      </>,
    );

    press({ key: 's', code: 'KeyS', metaKey: true });
    expect(dialog).toHaveBeenCalledTimes(1);
    expect(form).not.toHaveBeenCalled();

    // The form is hidden and shown again: it is now the one on top.
    view.rerender(
      <>
        <Layer bindings={formKeys} shown={false} />
        <Layer bindings={dialogKeys} />
      </>,
    );
    view.rerender(
      <>
        <Layer bindings={formKeys} />
        <Layer bindings={dialogKeys} />
      </>,
    );
    press({ key: 's', code: 'KeyS', metaKey: true });
    expect(form).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveBeenCalledTimes(1);

    view.rerender(
      <>
        <Layer bindings={formKeys} shown={false} />
        <Layer bindings={dialogKeys} />
      </>,
    );
    press({ key: 's', code: 'KeyS', metaKey: true });
    expect(form).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveBeenCalledTimes(2);
  });

  it('gives a dialog’s own layer the press under the dialog, where the page is quiet', () => {
    const pageSave = vi.fn();
    const dialogSave = vi.fn();
    render(
      <>
        <Surface bindings={[{ chord: () => 'mod+s', run: pageSave }]} />
        <Dialog bindings={[{ chord: () => 'mod+s', run: dialogSave }]}>
          <button type="button" data-testid="confirm" />
        </Dialog>
      </>,
    );
    const confirm = screen.getByTestId('confirm');
    confirm.focus();

    expect(press({ key: 's', code: 'KeyS', metaKey: true }, confirm)).toBe(false);
    expect(dialogSave).toHaveBeenCalledTimes(1);
    expect(pageSave).not.toHaveBeenCalled();
  });

  it('keeps a layer that stands on the page quiet under a dialog, and takes the press', () => {
    const documentSave = vi.fn();
    render(
      <>
        <Layer bindings={[{ chord: () => 'mod+s', run: documentSave }]} />
        <div role="dialog" aria-modal="true">
          <button type="button" data-testid="confirm" />
        </div>
      </>,
    );
    const confirm = screen.getByTestId('confirm');
    confirm.focus();

    expect(press({ key: 's', code: 'KeyS', metaKey: true }, confirm)).toBe(false);
    expect(documentSave).not.toHaveBeenCalled();
  });

  it('keeps a dialog’s own layer quiet under a dialog shown over it', () => {
    const dialogSave = vi.fn();
    function Page({ confirming }: { confirming: boolean }) {
      return (
        <>
          <Dialog bindings={[{ chord: () => 'mod+s', run: dialogSave }]} />
          {confirming && <div role="dialog" aria-modal="true" />}
        </>
      );
    }
    const { rerender } = render(<Page confirming />);

    expect(press({ key: 's', code: 'KeyS', metaKey: true })).toBe(false);
    expect(dialogSave).not.toHaveBeenCalled();

    rerender(<Page confirming={false} />);
    press({ key: 's', code: 'KeyS', metaKey: true });
    expect(dialogSave).toHaveBeenCalledTimes(1);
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
