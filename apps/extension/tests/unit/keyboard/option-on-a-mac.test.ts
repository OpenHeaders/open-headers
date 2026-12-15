/**
 * Option on a Mac, through the page's keymap: a plain keyboard
 * character typed with it stays in the focused field, and a press is
 * the chord of the key's place, never of the character Option types.
 */

import { registerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import {
  type EditorKeymapHost,
  installEditorKeymapAsk,
} from '@openheaders/ui/workbench/components/monaco/editor-keymap';
import { terminalTakesKey } from '@openheaders/ui/workbench/components/panels/terminal/terminal-keymap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/ui/shared/platform', () => ({ isMac: true, isLinux: false, isFirefox: false }));

/** Spanish keyboard: Option+2 types `@`. */
const AT_SIGN: KeyboardEventInit = { key: '@', code: 'Digit2', altKey: true };
/** German keyboard: Option+5 types `[`. */
const BRACKET: KeyboardEventInit = { key: '[', code: 'Digit5', altKey: true };
/** US keyboard: Option+W types `∑`. */
const SUM_SIGN: KeyboardEventInit = { key: '∑', code: 'KeyW', altKey: true };
/** Option+N: the tilde accent, nothing typed yet. */
const ACCENT: KeyboardEventInit = { key: 'Dead', code: 'KeyN', altKey: true };

let focusEditor: ReturnType<typeof vi.fn<() => void>>;
let previousTab: ReturnType<typeof vi.fn<() => void>>;
let closeTab: ReturnType<typeof vi.fn<() => void>>;
let newItem: ReturnType<typeof vi.fn<() => void>>;
let takeBack: () => void;

/** Dispatch a press; `true` when it was left as it came. */
function press(init: KeyboardEventInit, from: EventTarget = document): boolean {
  return from.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
}

function focusOn(html: string, selector: string): HTMLElement {
  document.body.innerHTML = html;
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector} in the fixture`);
  element.focus();
  return element;
}

beforeEach(() => {
  focusEditor = vi.fn<() => void>();
  previousTab = vi.fn<() => void>();
  closeTab = vi.fn<() => void>();
  newItem = vi.fn<() => void>();
  takeBack = registerKeymapBindings(() => [
    { chord: () => 'alt+2', alwaysAnswers: true, run: focusEditor },
    { chord: () => 'alt+[', run: previousTab },
    { chord: () => 'alt+w', run: closeTab },
    { chord: () => 'alt+n', run: newItem },
  ]);
});

afterEach(() => {
  takeBack();
  document.body.innerHTML = '';
});

describe('a plain keyboard character typed with Option', () => {
  it('stays in the focused field, whatever is bound to its key', () => {
    const field = focusOn('<input id="url" />', '#url');

    expect(press(AT_SIGN, field)).toBe(true);
    expect(focusEditor).not.toHaveBeenCalled();
  });

  it('runs the chord of its key with no field focused', () => {
    const button = focusOn('<button id="send"></button>', '#send');

    expect(press(AT_SIGN, button)).toBe(false);
    expect(focusEditor).toHaveBeenCalledTimes(1);
  });

  it('is never the chord of the character itself, in a field or out of one', () => {
    const field = focusOn('<input id="url" /><button id="send"></button>', '#url');

    expect(press(BRACKET, field)).toBe(true);
    expect(press(BRACKET, document.body)).toBe(true);
    expect(previousTab).not.toHaveBeenCalled();
  });

  it('stays in a dialog’s field: the dialog keeps no typed character from it', () => {
    const field = focusOn('<div role="dialog" aria-modal="true"><input id="name" /></div>', '#name');

    expect(press(AT_SIGN, field)).toBe(true);
    expect(focusEditor).not.toHaveBeenCalled();
  });

  it('is the shell’s in the terminal, ahead of an action that always answers', () => {
    focusOn('<textarea class="xterm-helper-textarea"></textarea>', 'textarea');

    expect(terminalTakesKey(new KeyboardEvent('keydown', AT_SIGN))).toBe(true);
  });

  it('is the code editor’s in its text', () => {
    const text = focusOn(
      '<div id="container"><div class="monaco-editor"><div id="text" role="textbox" tabindex="0"></div></div></div>',
      '#text',
    );
    const container = document.getElementById('container') as HTMLElement;
    const host: EditorKeymapHost = {
      editor: {
        onDidCreateEditor: (listener) => {
          listener({
            getContainerDomNode: () => container,
            hasTextFocus: () => true,
            onDidDispose: () => ({ dispose: () => {} }),
          });
          return { dispose: () => {} };
        },
      },
    };
    installEditorKeymapAsk(host);
    const editorKeyService = vi.fn<(event: KeyboardEvent) => void>();
    container.addEventListener('keydown', editorKeyService);

    expect(press(AT_SIGN, text)).toBe(true);
    expect(focusEditor).not.toHaveBeenCalled();
    expect(editorKeyService).toHaveBeenCalledTimes(1);
  });
});

describe('any other press with Option', () => {
  it('runs its chord from inside a field: a character no keyboard has a key for', () => {
    const field = focusOn('<input id="url" />', '#url');

    expect(press(SUM_SIGN, field)).toBe(false);
    expect(closeTab).toHaveBeenCalledTimes(1);
  });

  it('runs its chord from inside a field: an accent key', () => {
    const field = focusOn('<input id="url" />', '#url');

    expect(press(ACCENT, field)).toBe(false);
    expect(newItem).toHaveBeenCalledTimes(1);
  });

  it('is kept by a dialog from the chord beneath it, with nothing run', () => {
    const field = focusOn('<div role="dialog" aria-modal="true"><input id="name" /></div>', '#name');

    expect(press(SUM_SIGN, field)).toBe(false);
    expect(closeTab).not.toHaveBeenCalled();
  });
});
