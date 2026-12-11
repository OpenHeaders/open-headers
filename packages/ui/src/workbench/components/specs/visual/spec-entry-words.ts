/**
 * The words a spec's page says what a press writes another of in — an
 * entry of a map that stands one under another on the page — by the
 * keyword the document writes that map under: a response's headers, a
 * body's content types. A map with no words here has no such press.
 */

import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

const ANOTHER_KEYS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['headers', 'workbench.editors.spec.visual.another.header'],
  ['content', 'workbench.editors.spec.visual.another.contentType'],
]);

/** What a press that writes another entry of the map written at a place says; null for a map it has no words for. */
export function anotherEntryText(at: readonly string[], t: Translate): string | null {
  const key = ANOTHER_KEYS.get(at[at.length - 1] ?? '');
  return key !== undefined ? t(key) : null;
}
