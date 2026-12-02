/**
 * What a filter in a `given` may say: it compares, and it never calls.
 *
 * The engine's path engine writes a filter out as code and runs it, with
 * every member and every call the filter names left in — a filter that
 * calls `constructor.constructor("…")()` runs what the quotes hold. So a
 * rules file's filter is read here first, against a grammar that has no
 * call in it at all:
 *
 *   filter  := and ('||' and)*
 *   and     := not ('&&' not)*
 *   not     := '!' not | operand (compare operand)?
 *   operand := '(' filter ')' | a quoted text | a number | true | false | null
 *            | '@property' | '@' ('.' name | '[' quoted name or index ']')*
 *   compare := === !== == != <= >= < >
 *
 * Anything else stops the reading with its reason. A person who wants a
 * regular expression uses the `pattern` function of a rule's `then`.
 */

import type { GivenCursor } from './cursor';
import { readBareName, readQuotedName, startsQuotedName, takeIndex } from './names';

/** Longest first, so `===` is never read as `==` and a `=`. */
const COMPARISONS = ['===', '!==', '==', '!=', '<=', '>=', '<', '>'];
const WORDS = new Set(['true', 'false', 'null']);
const MEMBER_NAME = /[A-Za-z0-9_$]/;
const WORD = /[A-Za-z0-9_$@]/;
const NUMBER = /^-?[0-9]+(\.[0-9]+)?/;
/** How deep brackets and `!` may nest; a text deeper than any person writes stops here, not in the stack. */
const MAX_DEPTH = 16;

function refuseCall(cursor: GivenCursor): void {
  cursor.skipSpaces();
  if (cursor.next === '(') cursor.stop('call');
}

/** `@`, then the members it is followed down by. */
function readCurrentValue(cursor: GivenCursor): void {
  for (;;) {
    if (cursor.take('.')) {
      readBareName(cursor, MEMBER_NAME);
    } else if (cursor.take('[')) {
      if (startsQuotedName(cursor)) readQuotedName(cursor);
      else if (!takeIndex(cursor)) cursor.stop('computed-member');
      if (!cursor.take(']')) cursor.stop('computed-member');
    } else {
      return;
    }
  }
}

function readOperand(cursor: GivenCursor, depth: number): void {
  cursor.skipSpaces();
  if (cursor.take('(')) {
    readFilter(cursor, depth + 1);
    cursor.skipSpaces();
    if (!cursor.take(')')) cursor.stop('unclosed');
  } else if (startsQuotedName(cursor)) {
    readQuotedName(cursor);
  } else if (cursor.take('@property')) {
    if (MEMBER_NAME.test(cursor.next)) cursor.stop('unknown-word');
  } else if (cursor.take('@')) {
    if (MEMBER_NAME.test(cursor.next)) cursor.stop('unknown-word', cursor.at - 1);
    readCurrentValue(cursor);
  } else {
    const number = NUMBER.exec(cursor.text.slice(cursor.at));
    if (number !== null) {
      cursor.at += number[0].length;
    } else {
      const at = cursor.at;
      if (!WORDS.has(cursor.takeWhile(WORD))) cursor.stop('unknown-word', at);
    }
  }
  refuseCall(cursor);
}

function readNot(cursor: GivenCursor, depth: number): void {
  if (depth > MAX_DEPTH) cursor.stop('too-deep');
  cursor.skipSpaces();
  // `!==` never starts an operand, so a `!` here is a "not".
  if (cursor.take('!')) {
    readNot(cursor, depth + 1);
    return;
  }
  readOperand(cursor, depth);
  cursor.skipSpaces();
  const comparison = COMPARISONS.find((mark) => cursor.startsWith(mark));
  if (comparison === undefined) return;
  cursor.at += comparison.length;
  readOperand(cursor, depth);
}

function readAnd(cursor: GivenCursor, depth: number): void {
  readNot(cursor, depth);
  for (cursor.skipSpaces(); cursor.take('&&'); cursor.skipSpaces()) readNot(cursor, depth);
}

/** Read one filter from where the cursor is; it stops with a reason on anything outside the grammar. */
export function readFilter(cursor: GivenCursor, depth = 0): void {
  if (depth > MAX_DEPTH) cursor.stop('too-deep');
  readAnd(cursor, depth);
  for (cursor.skipSpaces(); cursor.take('||'); cursor.skipSpaces()) readAnd(cursor, depth);
}
