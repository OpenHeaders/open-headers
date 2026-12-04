/**
 * The texts the rules were given up on — a short memory, so a text that
 * hung the rules' room is not handed to it again when a tab reopens or
 * a second tab holds the same text. A spec's text is remembered with
 * its format and the rules it was checked against: under another rules
 * file the same text is another check, and is tried. A rules file asked
 * about by itself is remembered as that ask and no other: a spec's text
 * under the same rules is another ask, and is tried. The last few are
 * kept; an older one is forgotten and would be tried once more.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';

export const MAX_GIVEN_UP_TEXTS = 8;

/** A spec's text asked of the rules: the text, its format, and the workspace's rules file as text or none. */
export interface SpecTextAsk {
  kind: 'spec-text';
  text: string;
  format: RuledFormat;
  rules: string | null;
}

/** The rules file asked about by itself. */
export interface RulesFileAsk {
  kind: 'rules-file';
  rules: string;
}

/** What the rules were asked. */
export type RulesAsk = SpecTextAsk | RulesFileAsk;

export interface GivenUpTexts {
  has(ask: RulesAsk): boolean;
  add(ask: RulesAsk): void;
  forget(ask: RulesAsk): void;
}

function sameAsk(one: RulesAsk, other: RulesAsk): boolean {
  if (one.kind === 'rules-file') return other.kind === 'rules-file' && other.rules === one.rules;
  return (
    other.kind === 'spec-text' && other.format === one.format && other.rules === one.rules && other.text === one.text
  );
}

/** What was asked and nothing that came with it. */
function askAlone(ask: RulesAsk): RulesAsk {
  return ask.kind === 'rules-file'
    ? { kind: 'rules-file', rules: ask.rules }
    : { kind: 'spec-text', text: ask.text, format: ask.format, rules: ask.rules };
}

export function createGivenUpTexts(): GivenUpTexts {
  let kept: RulesAsk[] = [];
  const isNot = (ask: RulesAsk) => (entry: RulesAsk) => !sameAsk(entry, ask);
  return {
    has: (ask) => !kept.every(isNot(ask)),
    add(ask) {
      kept = [...kept.filter(isNot(ask)), askAlone(ask)].slice(-MAX_GIVEN_UP_TEXTS);
    },
    forget(ask) {
      kept = kept.filter(isNot(ask));
    },
  };
}
