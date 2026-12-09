/**
 * The glyph each text-match toggle is drawn with — letterform icons,
 * not prose. One set for every field that carries the toggles: the
 * devtools panel's filter box, its `(i)` card and its docs, and the git
 * log's text field.
 */

import type { TextMatchConfig } from './text-match-config';

export const TEXT_MATCH_GLYPHS: Readonly<Record<keyof TextMatchConfig, string>> = {
  matchCase: 'Cc',
  wholeWord: 'W',
  regexMode: '.*',
};
