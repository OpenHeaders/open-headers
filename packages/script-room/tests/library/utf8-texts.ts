/**
 * Texts for the suites of the library's codecs: every length of UTF-8
 * sequence, a half of a pair alone and the halves the wrong way round,
 * a zero, a mark, and the last code unit of the plane.
 */

export const TEXTS = [
  '',
  'plain ASCII',
  'café',
  '✓ three bytes',
  '\u{1f600} four bytes',
  'mixed aé✓\u{1f600}z',
  '\ud83d alone, a high half',
  '\ude00 alone, a low half',
  '\ude00\ud83d the halves the wrong way round',
  '\u0000 a zero',
  '﻿ a mark that is kept',
  '￿ the last of the plane',
];
