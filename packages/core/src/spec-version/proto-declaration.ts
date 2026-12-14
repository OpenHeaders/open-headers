/**
 * The version a Protobuf text declares: its `syntax` statement
 * (`proto2`, `proto3`) or its `edition` statement (a year), which the
 * language has as a file's first statement. A file that opens with
 * another statement declares none, and the language reads it as proto2.
 * A text with no statement yet, or one whose declaration is half
 * written, declares nothing.
 */

import type { SpecVersion } from './spec-version';

const TRIVIA = /(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/y;
const WORD = /[A-Za-z_][A-Za-z0-9_]*/y;
const ASSIGNED_STRING = /\s*=\s*(?:"([^"\n]*)"|'([^'\n]*)')/y;
const EDITION_YEAR = /^\d{4}$/;

/** The statements a file may open with in place of a declaration. */
const OPENING_STATEMENTS: ReadonlySet<string> = new Set([
  'package',
  'import',
  'option',
  'message',
  'enum',
  'service',
  'extend',
]);

const SYNTAX_VERSIONS: Readonly<Record<string, SpecVersion>> = {
  proto2: { major: 2, minor: null, edition: false },
  proto3: { major: 3, minor: null, edition: false },
};

function matchAt(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

export function protoDeclaredVersion(text: string): SpecVersion | null {
  const start = matchAt(TRIVIA, text, 0)?.[0].length ?? 0;
  const word = matchAt(WORD, text, start)?.[0];
  if (word === undefined) return null;
  if (word !== 'syntax' && word !== 'edition') return OPENING_STATEMENTS.has(word) ? SYNTAX_VERSIONS.proto2 : null;
  const assigned = matchAt(ASSIGNED_STRING, text, start + word.length);
  const value = assigned?.[1] ?? assigned?.[2];
  if (value === undefined) return null;
  if (word === 'syntax') return SYNTAX_VERSIONS[value] ?? null;
  return EDITION_YEAR.test(value) ? { major: Number(value), minor: null, edition: true } : null;
}
