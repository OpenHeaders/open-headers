/**
 * The texts the rules were given up on — a short memory, so a text that
 * hung the rules' room is not handed to it again when a tab reopens or
 * a second tab holds the same text. The last few are kept; an older one
 * is forgotten and would be tried once more.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';

export const MAX_GIVEN_UP_TEXTS = 8;

export interface GivenUpTexts {
  has(text: string, format: RuledFormat): boolean;
  add(text: string, format: RuledFormat): void;
  forget(text: string, format: RuledFormat): void;
}

export function createGivenUpTexts(): GivenUpTexts {
  let kept: Array<{ text: string; format: RuledFormat }> = [];
  const isNot = (text: string, format: RuledFormat) => (entry: { text: string; format: RuledFormat }) =>
    entry.format !== format || entry.text !== text;
  return {
    has: (text, format) => !kept.every(isNot(text, format)),
    add(text, format) {
      kept = [...kept.filter(isNot(text, format)), { text, format }].slice(-MAX_GIVEN_UP_TEXTS);
    },
    forget(text, format) {
      kept = kept.filter(isNot(text, format));
    },
  };
}
