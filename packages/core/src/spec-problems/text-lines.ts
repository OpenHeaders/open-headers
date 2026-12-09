/**
 * The lines of a text, for a place that is said as a line counted from
 * 0 — a rule's finding, a rules file's refusal. A place's line is a
 * stranger's word: a reader holds it to the lines the text has before
 * asking where one starts or ends.
 */

/** Where each line of `text` starts. */
export function lineStarts(text: string): number[] {
  const starts = [0];
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) starts.push(at + 1);
  return starts;
}

/** Where a line of `text` ends: before its line break, or at the text's end for the last one. */
export function lineEnd(text: string, starts: readonly number[], line: number): number {
  return line + 1 < starts.length ? starts[line + 1] - 1 : text.length;
}
