/**
 * Whether a script compiles where it runs, said without compiling it.
 *
 * The script runner compiles a source as the body of an async arrow
 * inside a strict function taking `oh` and `console`
 * (`core/src/scripts/runner.ts`). This parses that same function as
 * text and builds no code, so an import surface whose page refuses
 * run-time code gets the verdict every other surface gets.
 */

import { getLineInfo, parse } from 'acorn';

const OPENING = 'function compiled(oh, console) {\n"use strict";\nreturn (async () => {\n';
const CLOSING = '\n})();\n}';
const LINES_BEFORE_SOURCE = OPENING.split('\n').length - 1;

export interface CompileFault {
  /** The parser's words for what is wrong. */
  words: string;
  /** The line of the source it is wrong at, the first being 1. */
  line: number;
}

/** What stops `source` from compiling under the runner's wrapper, or null when it compiles. */
export function compileFault(source: string): CompileFault | null {
  const text = `${OPENING}${source}${CLOSING}`;
  const lastLine = source.split('\n').length;
  const lineAt = (offset: number): number =>
    Math.min(Math.max(getLineInfo(text, offset).line - LINES_BEFORE_SOURCE, 1), lastLine);

  try {
    const [compiled, ...after] = parse(text, { ecmaVersion: 'latest', sourceType: 'script' }).body;
    // A source that closes the function and goes on is no body of it.
    if (compiled === undefined || after.length > 0 || compiled.end !== text.length) {
      return { words: 'The script closes the function it runs in', line: lineAt(compiled?.end ?? 0) };
    }
    return null;
  } catch (err) {
    const fault = parseFault(err);
    if (fault === null) throw err;
    const { line, column } = getLineInfo(text, fault.offset);
    const position = ` (${line}:${column})`;
    const words = fault.message.endsWith(position) ? fault.message.slice(0, -position.length) : fault.message;
    return { words, line: lineAt(fault.offset) };
  }
}

/** A fault of the parser's own: it carries the offset it is at as `pos`, and ends its message with that position. */
function parseFault(err: unknown): { offset: number; message: string } | null {
  if (!(err instanceof SyntaxError) || !('pos' in err)) return null;
  const offset = err.pos;
  return typeof offset === 'number' ? { offset, message: err.message } : null;
}
