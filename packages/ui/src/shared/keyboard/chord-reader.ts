/**
 * The keymap's reader: a key press as the chord strings Settings →
 * Keymap stores (`mod+shift+k`, `alt+n`, `/`).
 */

const CODE_TO_KEY: Record<string, string> = {
  Digit0: '0',
  Digit1: '1',
  Digit2: '2',
  Digit3: '3',
  Digit4: '4',
  Digit5: '5',
  Digit6: '6',
  Digit7: '7',
  Digit8: '8',
  Digit9: '9',
  Numpad0: '0',
  Numpad1: '1',
  Numpad2: '2',
  Numpad3: '3',
  Numpad4: '4',
  Numpad5: '5',
  Numpad6: '6',
  Numpad7: '7',
  Numpad8: '8',
  Numpad9: '9',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`',
  // Space uses the word-mnemonic (`space`), not the raw ` ` character,
  // so the chord regex `[^\s+]+` accepts it and stored settings are
  // human-readable (consistent with `enter` / `escape` / arrow keys).
  Space: 'space',
  Enter: 'enter',
  Escape: 'escape',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

function codeToKey(code: string): string | null {
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toLowerCase();
  return CODE_TO_KEY[code] ?? null;
}

/**
 * Normalize a keyboard event into every chord string it could match.
 *
 * macOS quirk: `Option+letter` composes a dead-key character (e.g.
 * `Option+F` → `Ï`), so `event.key` no longer contains the base letter.
 * We work around this by also deriving a key from `event.code`
 * (`KeyF` → `f`), which is layout-independent and unaffected by dead
 * keys. Every permutation is returned so downstream matchers can use
 * `Array.includes(chord)`.
 */
export function buildChordsFromEvent(e: KeyboardEvent): string[] {
  const mods: string[] = [];
  if (e.metaKey || e.ctrlKey) mods.push('mod');
  if (e.shiftKey) mods.push('shift');
  if (e.altKey) mods.push('alt');
  const keys = new Set<string>();
  const eventKey = e.key.toLowerCase();
  // Normalize spacebar to the word-mnemonic `space` so stored chord
  // strings never contain raw whitespace (which the validation regex
  // rightly rejects). Other named keys (`enter`, `escape`, arrow
  // keys) already pass the regex as-is.
  const normalizedEventKey = eventKey === ' ' ? 'space' : eventKey;
  if (normalizedEventKey && normalizedEventKey !== 'dead') keys.add(normalizedEventKey);
  const codeKey = codeToKey(e.code);
  if (codeKey) keys.add(codeKey);
  // Skip pure modifier presses
  keys.delete('control');
  keys.delete('shift');
  keys.delete('alt');
  keys.delete('meta');
  keys.delete('cmd');
  const chords: string[] = [];
  for (const key of keys) {
    chords.push([...mods, key].join('+'));
  }
  return chords;
}
