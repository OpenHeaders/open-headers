/**
 * A code editor asks the page's keymap: a press inside it is offered to
 * the keymap ahead of the editor's own keys, and the press the keymap
 * takes runs once and goes no further. In the editor's text every
 * binding is ahead of the editor; in its find box the box's keys are
 * first, but for an app action that always answers.
 */

import { type KeymapBinding, registerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import {
  type EditorKeymapHost,
  installEditorKeymapAsk,
  type KeymapAskingEditor,
} from '@openheaders/ui/workbench/components/monaco/editor-keymap';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The editor's key service: it listens on the editor's container, and
 *  so hears only the presses the ask let through. */
let editorKeyService: ReturnType<typeof vi.fn<(event: KeyboardEvent) => void>>;
let container: HTMLElement;
let text: HTMLElement;
let find: HTMLElement;
let disposeEditor: () => void;
let takeBack: (() => void)[];

/** Mount one editor the way the library does: announced as created. */
function mountEditor(): void {
  let announce: (editor: KeymapAskingEditor) => void = () => {};
  const host: EditorKeymapHost = {
    editor: {
      onDidCreateEditor: (listener) => {
        announce = listener;
        return { dispose: () => {} };
      },
    },
  };
  installEditorKeymapAsk(host);
  announce({
    getContainerDomNode: () => container,
    hasTextFocus: () => document.activeElement === text,
    onDidDispose: (listener) => {
      disposeEditor = listener;
      return { dispose: () => {} };
    },
  });
}

function press(init: KeyboardEventInit, from: HTMLElement = text): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  from.dispatchEvent(event);
  return event;
}

function declare(...bindings: Parameters<typeof registerKeymapBindings>): void {
  takeBack.push(registerKeymapBindings(...bindings));
}

function pagePalette(run: () => void): KeymapBinding {
  return { chord: () => 'mod+k', alwaysAnswers: true, run };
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
  container = document.getElementById('container') as HTMLElement;
  text = document.getElementById('text') as HTMLElement;
  find = document.getElementById('find') as HTMLElement;
  mountEditor();
  editorKeyService = vi.fn<(event: KeyboardEvent) => void>();
  container.addEventListener('keydown', editorKeyService);
  text.focus();
});

afterEach(() => {
  for (const back of takeBack) back();
  document.body.innerHTML = '';
});

describe('a press in a code editor’s text', () => {
  it('runs the keymap’s binding once, and never reaches the editor’s own keys', () => {
    const closeTab = vi.fn();
    declare(() => [{ chord: () => 'alt+w', run: closeTab }]);

    const event = press({ key: 'w', code: 'KeyW', altKey: true });

    expect(closeTab).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
    expect(editorKeyService).not.toHaveBeenCalled();
  });

  it('is the editor’s on a chord nothing is bound to', () => {
    declare(() => [pagePalette(() => {})]);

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
    declare(() => [pagePalette(palette)]);
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    dialog.append(container);
    text.focus();

    press({ key: 'k', code: 'KeyK', metaKey: true });

    expect(palette).not.toHaveBeenCalled();
    expect(editorKeyService).toHaveBeenCalledTimes(1);
  });

  it('goes to a binding of the editor’s own field ahead of the page’s', () => {
    const palette = vi.fn();
    const link = vi.fn();
    declare(() => [pagePalette(palette)]);
    declare(() => [{ chord: () => 'mod+k', run: link }], { kind: 'field', element: () => container });

    press({ key: 'k', code: 'KeyK', metaKey: true });

    expect(link).toHaveBeenCalledTimes(1);
    expect(palette).not.toHaveBeenCalled();
    expect(editorKeyService).not.toHaveBeenCalled();
  });
});

describe('a press in a code editor’s find box', () => {
  beforeEach(() => {
    // The editor's key service takes a press it has a rule for.
    editorKeyService.mockImplementation((event) => event.stopPropagation());
    find.focus();
  });

  it('runs an app action that always answers, ahead of the editor’s own keys', () => {
    const palette = vi.fn();
    declare(() => [pagePalette(palette)]);

    const event = press({ key: 'k', code: 'KeyK', metaKey: true }, find);

    expect(palette).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
    expect(editorKeyService).not.toHaveBeenCalled();
  });

  it('is the box’s on the chord of any other action', () => {
    const closeTab = vi.fn();
    declare(() => [{ chord: () => 'alt+w', run: closeTab }]);

    const event = press({ key: 'w', code: 'KeyW', altKey: true }, find);

    expect(editorKeyService).toHaveBeenCalledTimes(1);
    expect(closeTab).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves the chord of any other action to the page when the editor has no use for it', () => {
    const activityFeed = vi.fn();
    declare(() => [{ chord: () => 'shift+alt+a', run: activityFeed }]);
    editorKeyService.mockImplementation(() => {});

    press({ key: 'A', code: 'KeyA', shiftKey: true, altKey: true }, find);

    expect(editorKeyService).toHaveBeenCalledTimes(1);
    expect(activityFeed).toHaveBeenCalledTimes(1);
  });

  it('is the box’s when it types a character', () => {
    const palette = vi.fn();
    declare(() => [{ chord: () => 'k', alwaysAnswers: true, run: palette }]);

    press({ key: 'k', code: 'KeyK' }, find);

    expect(palette).not.toHaveBeenCalled();
    expect(editorKeyService).toHaveBeenCalledTimes(1);
  });
});

describe('an editor that is gone', () => {
  it('asks no more', () => {
    const closeTab = vi.fn();
    declare(() => [{ chord: () => 'alt+w', run: closeTab }]);
    editorKeyService.mockImplementation((event) => event.stopPropagation());

    disposeEditor();
    press({ key: 'w', code: 'KeyW', altKey: true });

    expect(editorKeyService).toHaveBeenCalledTimes(1);
    expect(closeTab).not.toHaveBeenCalled();
  });
});
