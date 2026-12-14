/**
 * verb-list — a cell's verbs as one line in the person's language: the
 * verbs joined as the language joins a list, the first letter raised.
 */

const formatters = new Map<string, Intl.ListFormat>();

export function verbList(verbs: readonly string[], locale: string): string {
  let formatter = formatters.get(locale);
  if (formatter === undefined) {
    formatter = new Intl.ListFormat(locale, { style: 'short', type: 'unit' });
    formatters.set(locale, formatter);
  }
  const line = formatter.format(verbs);
  return line.charAt(0).toLocaleUpperCase(locale) + line.slice(1);
}
