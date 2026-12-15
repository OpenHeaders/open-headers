/**
 * A code editor asks the page's keymap: a press in its text is offered
 * to the keymap ahead of the editor's own keys, and the press the
 * keymap owns runs once and goes no further.
 */

import { registerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import {
  type EditorKeyDown,
  type EditorKeymapHost,
  installEditorKeymapAsk,
  type KeymapAskingEditor,
  offerKeyToKeymap,
} from '@openheaders/ui/workbench/components/monaco/editor-keymap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The editor's key service: it listens on the editor's container, and
 *  so hears only the presses its text let through. */
let editorKeyService: ReturnType<typeof vi.fn<(event: KeyboardEvent) => void>>;
let text: HTMLElement;
let takeBack: (() => void)[];

/** The editor's own key-down event, fired from its text. */
function asEditorKeyDown(event: KeyboardEvent): EditorKeyDown {
  return { browserEvent: event, stopPropagation: () => event.stopPropagation() };
}

function press(init: KeyboardEventInit, from: HTMLElement = text): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  from.dispatchEvent(event);
  return event;
}

function declare(...bindings: Parameters<typeof registerKeymapBindings>): void {
  takeBack.push(registerKeymapBindings(...bindings));
}

beforeEach(() => {
  takeBack = [];
  document.body.innerHTML = `
    <div id="container">
      <div class="monaco-editor">
        <div id="text" class="native-edit-context" role="textbox" tabindex="0"></div>
        <div class="find-widget"><textarea id="find"></textarea></div>
      </div>
    </div>`;
  text = document.getElementById('text') as HTMLElement;
  text.addEventListener('keydown', (event) => offerKeyToKeymap(asEditorKeyDown(event)));
  editorKeyService = vi.fn<(event: KeyboardEvent) => void>();
  (document.getElementById('container') as HTMLElement).addEventListener('keydown', editorKeyService);
  text.focus();
});

afterEach(() => {
  for (const back of takeBack) back();
  document.body.innerHTML = '';
});

describe('a press in a code editor’s text', () => {
  it('runs the keymap’s binding once, and never reaches the editor’s own keys', () => {
    const palette = vi.fn();
    declare(() => [{ chord: () => 'mod+k', run: palette }]);

    const event = press({ key: 'k', code: 'KeyK', metaKey: true });

    expect(palette).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
    expect(editorKeyService).not.toHaveBeenCalled();
  });

  it('is the editor’s on a chord nothing is bound to', () => {
    declare(() => [{ chord: () => 'mod+k', run: () => {} }]);

    const event = press({ key: 'd', code: 'KeyD', metaKey: true });

    expect(event.defaultPrevented).toBe(false);
    expect(editorKeyService).toHaveBeenCalledTimes(1);
  });

  it('is the editor’s when it types a character, whatever is bound to it', () => {
    const debugMode = vi.fn();
    declare(() => [{ chord: () => 'shift+d', run: debugMode }]);

    press({ key: 'D', code: 'KeyD', shiftKey: true });

    expect(debugMode).not.toHaveBeenCalled();
    expect(editorKeyService).toHaveBeenCalledTimes(1);
  });

  it('is the editor’s while the binding is not live', () => {
    const closeTab = vi.fn();
    declare(() => [{ chord: () => 'alt+w', when: () => false, run: closeTab }]);

    press({ key: 'w', code: 'KeyW', altKey: true });

    expect(closeTab).not.toHaveBeenCalled();
    expect(editorKeyService).toHaveBeenCalledTimes(1);
  });

  it('is the editor’s in a modal dialog, where the page is quiet', () => {
    const palette = vi.fn();
    declare(() => [{ chord: () => 'mod+k', run: palette }]);
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    dialog.append(document.getElementById('container') as HTMLElement);
    text.focus();

    press({ key: 'k', code: 'KeyK', metaKey: true });

    expect(palette).not.toHaveBeenCalled();
    expect(editorKeyService).toHaveBeenCalledTimes(1);
  });

  it('goes to a binding of the editor’s own field ahead of the page’s', () => {
    const palette = vi.fn();
    const link = vi.fn();
    declare(() => [{ chord: () => 'mod+k', run: palette }]);
    declare(() => [{ chord: () => 'mod+k', run: link }], {
      kind: 'field',
      element: () => document.getElementById('container'),
    });

    press({ key: 'k', code: 'KeyK', metaKey: true });

    expect(link).toHaveBeenCalledTimes(1);
    expect(palette).not.toHaveBeenCalled();
    expect(editorKeyService).not.toHaveBeenCalled();
  });
});

describe('a press in a code editor’s find box', () => {
  it('reaches the editor’s own keys first', () => {
    const closeTab = vi.fn();
    declare(() => [{ chord: () => 'alt+w', run: closeTab }]);
    // The editor's key service takes a press it has a rule for.
    editorKeyService.mockImplementation((event) => event.stopPropagation());
    const find = document.getElementById('find') as HTMLElement;
    find.focus();

    press({ key: 'w', code: 'KeyW', altKey: true }, find);

    expect(editorKeyService).toHaveBeenCalledTimes(1);
    expect(closeTab).not.toHaveBeenCalled();
  });
});

describe('the install', () => {
  it('has every editor the page creates ask from its own key-down event', () => {
    const created: ((editor: KeymapAskingEditor) => void)[] = [];
    const host: EditorKeymapHost = {
      editor: {
        onDidCreateEditor: (listener) => {
          created.push(listener);
          return { dispose: () => {} };
        },
      },
    };
    const palette = vi.fn();
    declare(() => [{ chord: () => 'mod+k', run: palette }]);
    installEditorKeymapAsk(host);

    const listeners: ((event: EditorKeyDown) => void)[] = [];
    const editor: KeymapAskingEditor = {
      onKeyDown: (listener) => {
        listeners.push(listener);
        return { dispose: () => {} };
      },
    };
    for (const announce of created) announce(editor);
    const stopPropagation = vi.fn();
    for (const listener of listeners) {
      listener({
        browserEvent: new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', metaKey: true, cancelable: true }),
        stopPropagation,
      });
    }

    expect(listeners).toHaveLength(1);
    expect(palette).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
  });
});
