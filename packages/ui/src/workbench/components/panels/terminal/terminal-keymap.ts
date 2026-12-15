import { keymapOwnerOf } from '@openheaders/ui/shared/keyboard';

/**
 * Whether the terminal takes a key event itself. The shell keeps every
 * press it has a use for — but for the chord of an app action that
 * answers in the terminal too: that press is left to the page's keymap.
 */
export function terminalTakesKey(event: KeyboardEvent): boolean {
  if (event.type !== 'keydown') return true;
  return keymapOwnerOf(event)?.overTerminal !== true;
}
