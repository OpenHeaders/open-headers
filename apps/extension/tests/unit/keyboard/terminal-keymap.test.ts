/**
 * Who gets a press while a terminal has the focus: the shell, but for
 * the chord of an app action that answers in the terminal too.
 */

import { registerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { terminalTakesKey } from '@openheaders/ui/workbench/components/panels/terminal/terminal-keymap';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

function key(type: string, init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });
}

let takeBack: () => void;
let terminalTabLive: boolean;

beforeEach(() => {
  terminalTabLive = true;
  // The terminal's own textarea: where its presses are typed.
  document.body.innerHTML = '<textarea class="xterm-helper-textarea"></textarea>';
  (document.body.firstElementChild as HTMLElement).focus();
  takeBack = registerKeymapBindings(() => [
    { chord: () => 'mod+t', when: () => terminalTabLive, alwaysAnswers: true, run: () => {} },
    { chord: () => 'mod+w', run: () => {} },
    { chord: () => 'shift+d', alwaysAnswers: true, run: () => {} },
  ]);
});

afterEach(() => {
  takeBack();
  document.body.innerHTML = '';
});

describe('a press in the terminal', () => {
  it('is the app’s on the chord of an action that answers there', () => {
    expect(terminalTakesKey(key('keydown', { key: 't', code: 'KeyT', ctrlKey: true }))).toBe(false);
  });

  it('is the shell’s on the chord of any other action', () => {
    expect(terminalTakesKey(key('keydown', { key: 'w', code: 'KeyW', ctrlKey: true }))).toBe(true);
  });

  it('is the shell’s on a chord nothing is bound to', () => {
    expect(terminalTakesKey(key('keydown', { key: 'c', code: 'KeyC', ctrlKey: true }))).toBe(true);
  });

  it('is the shell’s while the action is not live', () => {
    terminalTabLive = false;

    expect(terminalTakesKey(key('keydown', { key: 't', code: 'KeyT', ctrlKey: true }))).toBe(true);
  });

  it('is the shell’s when it types a character, whatever is bound to it', () => {
    expect(terminalTakesKey(key('keydown', { key: 'D', code: 'KeyD', shiftKey: true }))).toBe(true);
  });

  it('is asked on the press alone, never on the release', () => {
    expect(terminalTakesKey(key('keyup', { key: 't', code: 'KeyT', ctrlKey: true }))).toBe(true);
  });
});
