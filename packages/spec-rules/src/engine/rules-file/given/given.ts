/**
 * A rule's `given`, read before the engine sees it — the path a rules
 * file may write to say where in a spec a rule looks:
 *
 *   given := '$' step* '~'?
 *   step  := '.' name | '.*' | '[*]' | '[' quoted name (',' quoted name)* ']'
 *          | '[' index ']' | '[?(' filter ')]'        each after an optional '..'
 *
 * with a filter as `./filter` reads it. A trailing `~` asks for the
 * key instead of the value. This reader is the wall: it takes nothing
 * it does not know, so what passes says the same thing to whichever of
 * the engine's two path readers gets it, and neither is asked to run a
 * call.
 */

import { GivenCursor } from './cursor';
import { type GivenFault, GivenStop } from './fault';
import { readFilter } from './filter';
import { readBareName, readQuotedName, startsQuotedName, takeIndex } from './names';

/** Longer than any path a person writes; a longer one is not read at all. */
export const MAX_GIVEN_LENGTH = 500;

const STEP_NAME = /[A-Za-z0-9_$-]/;

function readBracket(cursor: GivenCursor): void {
  if (cursor.take('?(')) {
    readFilter(cursor);
    cursor.skipSpaces();
    if (!cursor.take(')')) cursor.stop('unclosed');
  } else if (startsQuotedName(cursor)) {
    readQuotedName(cursor);
    while (cursor.take(',')) {
      if (!startsQuotedName(cursor)) cursor.stop('unknown-step');
      readQuotedName(cursor);
    }
  } else if (!cursor.take('*') && !takeIndex(cursor)) {
    cursor.stop('unknown-step');
  }
  if (!cursor.take(']')) cursor.stop('unclosed');
}

function readStep(cursor: GivenCursor): void {
  const at = cursor.at;
  const deep = cursor.take('..');
  if (cursor.take('[')) {
    readBracket(cursor);
  } else if (deep || cursor.take('.')) {
    if (!cursor.take('*')) readBareName(cursor, STEP_NAME);
  } else {
    cursor.stop('unknown-step', at);
  }
}

/** Why a `given` is refused; `null` for one a rules file may write. */
export function readGiven(given: string): GivenFault | null {
  if (given.length > MAX_GIVEN_LENGTH) return { kind: 'too-long', at: MAX_GIVEN_LENGTH };
  const cursor = new GivenCursor(given);
  try {
    if (!cursor.take('$')) cursor.stop('no-root');
    while (!cursor.done && cursor.next !== '~') readStep(cursor);
    if (cursor.take('~') && !cursor.done) cursor.stop('unclosed');
    return null;
  } catch (error) {
    if (error instanceof GivenStop) return error.fault;
    throw error;
  }
}
