/**
 * Where a scaffolded part lands in a text of brace-delimited blocks —
 * the placement half of an outline row's Add for the formats that have
 * a syntax of their own. A format says WHAT to write and names the
 * places its parser gives it; this module says how the text goes in,
 * and knows nothing of any format.
 *
 * Three places: the text's end, one blank line after what is there (a
 * new definition); the line before a block's closing brace (a new
 * member, indented as the block's last member is); and right after a
 * declaration that has no block yet, which gets one. Written with the
 * text's own line ends, so an edit never mixes two kinds.
 */

import type { SpecInsertion, SpecSnippet } from './spec-insertion';

const MEMBER_INDENT = '  ';

function lineEnding(content: string): string {
  return content.includes('\r\n') ? '\r\n' : '\n';
}

function lineStart(content: string, offset: number): number {
  return content.lastIndexOf('\n', offset - 1) + 1;
}

/** The whitespace the line holding `offset` opens with. */
function lineIndent(content: string, offset: number): string {
  return /^[ \t]*/.exec(content.slice(lineStart(content, offset)))?.[0] ?? '';
}

/** Whether nothing but whitespace is written on its line before `offset`. */
function opensItsLine(content: string, offset: number): boolean {
  return content.slice(lineStart(content, offset), offset).trim() === '';
}

function insertion(offset: number, before: string, body: string, after: string, token: string): SpecInsertion {
  const selectionStart = offset + before.length + body.indexOf(token);
  return { offset, text: `${before}${body}${after}`, selectionStart, selectionEnd: selectionStart + token.length };
}

function indented(snippet: SpecSnippet, indent: string, eol: string): string {
  return snippet.lines.map((line) => `${indent}${line}${eol}`).join('');
}

/** A definition at the text's end, one blank line after what is written there. */
export function appendAtEnd(content: string, snippet: SpecSnippet): SpecInsertion {
  const eol = lineEnding(content);
  const blankLineHeld = content.trim() === '' || /\n[ \t\r]*\n[ \t\r]*$/.test(content);
  const lead = blankLineHeld ? '' : /\n[ \t\r]*$/.test(content) ? eol : `${eol}${eol}`;
  return insertion(content.length, lead, indented(snippet, '', eol), '', snippet.token);
}

/**
 * A member on its own line before a block's closing brace, which sits
 * at `closeOffset`. The member is indented as the block's last one is
 * (`lastMemberOffset`), or a step in from the block's own line where it
 * has none; a brace that shares its line moves to a line of its own.
 */
export function insertBeforeClose(
  content: string,
  closeOffset: number,
  lastMemberOffset: number | null,
  snippet: SpecSnippet,
): SpecInsertion {
  const eol = lineEnding(content);
  const outer = lineIndent(content, closeOffset);
  const indent =
    lastMemberOffset !== null && opensItsLine(content, lastMemberOffset)
      ? lineIndent(content, lastMemberOffset)
      : `${outer}${MEMBER_INDENT}`;
  const body = indented(snippet, indent, eol);
  return opensItsLine(content, closeOffset)
    ? insertion(lineStart(content, closeOffset), '', body, '', snippet.token)
    : insertion(closeOffset, eol, body, outer, snippet.token);
}

/** A block opened right after a declaration that has none, at `offset`, holding the member. */
export function openBlockAt(content: string, offset: number, snippet: SpecSnippet): SpecInsertion {
  const eol = lineEnding(content);
  const outer = lineIndent(content, offset);
  return insertion(offset, ` {${eol}`, indented(snippet, `${outer}${MEMBER_INDENT}`, eol), `${outer}}`, snippet.token);
}
