/**
 * The texts the rules were given up on — a short memory, so a text that
 * hung the rules' room is not handed to it again when a tab reopens or
 * a second tab holds the same text. A text is remembered with its
 * format and the rules it was checked against: under another rules file
 * the same text is another check, and is tried. The last few are kept;
 * an older one is forgotten and would be tried once more.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';

export const MAX_GIVEN_UP_TEXTS = 8;

/** What the rules were asked: a text, its format, and the workspace's rules file as text or none. */
export interface RulesAsk {
  text: string;
  format: RuledFormat;
  rules: string | null;
}

export interface GivenUpTexts {
  has(ask: RulesAsk): boolean;
  add(ask: RulesAsk): void;
  forget(ask: RulesAsk): void;
}

export function createGivenUpTexts(): GivenUpTexts {
  let kept: RulesAsk[] = [];
  const isNot =
    ({ text, format, rules }: RulesAsk) =>
    (entry: RulesAsk) =>
      entry.format !== format || entry.rules !== rules || entry.text !== text;
  return {
    has: (ask) => !kept.every(isNot(ask)),
    add({ text, format, rules }) {
      const ask: RulesAsk = { text, format, rules };
      kept = [...kept.filter(isNot(ask)), ask].slice(-MAX_GIVEN_UP_TEXTS);
    },
    forget(ask) {
      kept = kept.filter(isNot(ask));
    },
  };
}
