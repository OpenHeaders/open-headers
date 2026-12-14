/**
 * verb-list — the pane's words as lines in the person's language: a
 * cell's verbs joined as the language joins a list, and any line with
 * its first letter raised.
 */

const formatters = new Map<string, Intl.ListFormat>();

/** A line with its first letter raised, as the language raises it. */
export function raised(line: string, locale: string): string {
  return line.charAt(0).toLocaleUpperCase(locale) + line.slice(1);
}

export function verbList(verbs: readonly string[], locale: string): string {
  let formatter = formatters.get(locale);
  if (formatter === undefined) {
    formatter = new Intl.ListFormat(locale, { style: 'short', type: 'unit' });
    formatters.set(locale, formatter);
  }
  return raised(formatter.format(verbs), locale);
}
