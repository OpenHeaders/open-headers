/**
 * A text of several lines held in a field of ONE — pure.
 *
 * The paste row is one line by design, and a text it could not use
 * stays in it to be looked at and mended. A one-line field cannot hold
 * a line break: left to itself it drops each one and joins the lines,
 * so the text read after an edit is no longer the text that was pasted.
 *
 * So the field shows a mark where a line breaks, and the text keeps the
 * break. The two are the same length, character for character, which is
 * what lets an edit made in the field be carried into the text exactly:
 * what the edit left alone before and after it is kept from the text —
 * breaks included — and only what it changed is taken from the field.
 */

/** What the field shows in place of a line break. */
export const LINE_BREAK_MARK = '↵';

const ANY_LINE_BREAK = /\r\n|\r|\n/g;

/** The text with each of its line breaks as one `\n`, whichever way it
 *  was written — the form every other function here expects. */
export function withPlainLineBreaks(text: string): string {
  return text.replace(ANY_LINE_BREAK, '\n');
}

/** The text as a one-line field shows it. */
export function showOnOneLine(text: string): string {
  return text.replaceAll('\n', LINE_BREAK_MARK);
}

/**
 * The text after an edit that left the field showing `shown`. A mark
 * the edit never touched is still a line break; a mark that was typed
 * is the character it is.
 */
export function editOnOneLine(text: string, shown: string): string {
  const before = showOnOneLine(text);
  const shared = Math.min(before.length, shown.length);
  let head = 0;
  while (head < shared && before[head] === shown[head]) head++;
  let tail = 0;
  while (tail < shared - head && before[before.length - 1 - tail] === shown[shown.length - 1 - tail]) tail++;
  return text.slice(0, head) + shown.slice(head, shown.length - tail) + text.slice(text.length - tail);
}
