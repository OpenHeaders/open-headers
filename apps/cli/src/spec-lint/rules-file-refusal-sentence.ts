/**
 * Why a rules file is refused, said on the command line — one sentence
 * a reason, the twin of what the rules file's tab says in the app (the
 * shared UI's `rules-file-refusal-sentence`), in the command line's own
 * English.
 *
 * What a refusal is about is a stranger's word: a key or a name out of
 * the rules file is quoted in the sentence; the parser's and the
 * engine's own sentences are said as they came; a `given`'s finer
 * reason is one of its reader's words, each with a sentence of its own,
 * and a word this table does not know falls back to the plain sentence
 * for a `given`. A reason that should name something and names nothing
 * is said without the name.
 */

import type { RulesFileRefusalReason } from '@openheaders/spec-rules/rules-file-refusal';

const MAY_NOT_HOLD_THIS = 'A rules file may not hold this';

/** A `given`'s finer reasons, by the reader's own words for them. */
const GIVEN_SENTENCES = {
  'no-root': "A given starts at the document's root, $",
  'too-long': 'This given is longer than a given may be',
  'unknown-step': 'This given takes a step a rules file may not write',
  'open-name': 'A quoted name in this given is not closed, or holds a backslash or a line break',
  unclosed: 'A filter in this given is not closed, or text follows where the path ends',
  call: 'A filter in this given calls something, which a rules file may not',
  'computed-member': 'A filter in this given reaches a member by something other than a name or an index',
  'refused-name': 'This given uses a name a rules file may not',
  'unknown-word': 'A filter in this given holds a word or a mark a rules file does not know',
  'too-deep': 'The filters in this given are nested too deep',
} as const;

function isGivenReason(word: string): word is keyof typeof GIVEN_SENTENCES {
  return Object.hasOwn(GIVEN_SENTENCES, word);
}

export function rulesFileRefusalSentence(reason: RulesFileRefusalReason, about: string | null): string {
  switch (reason) {
    case 'too-large':
      return 'The text is larger than a rules file may be';
    case 'unreadable':
      return about ?? 'The text does not read as YAML or JSON';
    case 'not-a-rules-file':
      return 'This is not a rules file: it holds neither rules nor extends';
    case 'unknown-key':
      return about === null ? MAY_NOT_HOLD_THIS : `"${about}" is not a key a rules file may hold here`;
    case 'unknown-set':
      return about === null ? 'This is not the name of a built-in set' : `"${about}" is not a built-in set`;
    case 'rule-name':
      return about === null ? MAY_NOT_HOLD_THIS : `"${about}" is not a name a rule may have`;
    case 'unknown-rule':
      return about === null ? MAY_NOT_HOLD_THIS : `No set this file extends holds a rule named "${about}"`;
    case 'unknown-function':
      return about === null ? 'This rule names no function' : `"${about}" is not one of the rules' functions`;
    case 'evaluated-text':
      return 'A rules file may not hold #{{ in a text';
    case 'field-as-path':
      return 'A field is a name here, not a path that starts with $';
    case 'given':
      return about !== null && isGivenReason(about)
        ? GIVEN_SENTENCES[about]
        : 'This given is not one a rules file may write';
    case 'engine':
      return about ?? 'The rules engine refused this file';
  }
}
