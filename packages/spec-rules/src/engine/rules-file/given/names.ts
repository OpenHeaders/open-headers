/**
 * The names a `given` may hold — a bare name after a dot, a quoted name
 * in brackets, an index — and the few it may never hold.
 *
 * A quoted name is taken as written: no backslash and no line break, so
 * no reader further on can take it for anything but the same text.
 */

import type { GivenCursor } from './cursor';

/** Names that reach an object's own machinery instead of its data. */
const REFUSED_NAMES = new Set([
  'constructor',
  'prototype',
  '__proto__',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
]);

const DIGIT = /[0-9]/;

function refuseMachinery(cursor: GivenCursor, name: string, at: number): string {
  if (REFUSED_NAMES.has(name)) cursor.stop('refused-name', at);
  return name;
}

/** A bare name of the characters `character` allows; stops if none comes next. */
export function readBareName(cursor: GivenCursor, character: RegExp): string {
  const at = cursor.at;
  const name = cursor.takeWhile(character);
  if (name === '') cursor.stop('unknown-step', at);
  return refuseMachinery(cursor, name, at);
}

export function startsQuotedName(cursor: GivenCursor): boolean {
  return cursor.next === "'" || cursor.next === '"';
}

/** A name between two quotes of one kind. */
export function readQuotedName(cursor: GivenCursor): string {
  const at = cursor.at;
  const quote = cursor.next;
  cursor.at += 1;
  const start = cursor.at;
  while (!cursor.done && cursor.next !== quote) {
    if (cursor.next === '\\' || cursor.next === '\n' || cursor.next === '\r') cursor.stop('open-name');
    cursor.at += 1;
  }
  if (cursor.done) cursor.stop('open-name', at);
  const name = cursor.text.slice(start, cursor.at);
  cursor.at += 1;
  return refuseMachinery(cursor, name, at);
}

/** A run of digits, stepped over; whether there was one. */
export function takeIndex(cursor: GivenCursor): boolean {
  return cursor.takeWhile(DIGIT) !== '';
}
