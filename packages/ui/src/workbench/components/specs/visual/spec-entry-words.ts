/**
 * The words a spec's page says what a press writes another of in — an
 * entry of a map, or an item of a list, that stands one under another
 * on the page. An entry is worded by the keyword the document writes
 * its map under: a response's headers, a body's content types. A map
 * with no words here has no such press. An item of a list of
 * parameters is worded by where a call carries it, where the page
 * lists those of one place apart: a header, or a parameter. What names
 * a reusable part in the list has one wording.
 */

import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

const ANOTHER_KEYS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['headers', 'workbench.editors.spec.visual.another.header'],
  ['content', 'workbench.editors.spec.visual.another.contentType'],
]);

/** The place a call carries a parameter in whose items a page lists apart, under the words a response's headers have. */
const HEADER_PLACE = 'header';

/** What a press that writes another entry of the map written at a place says; null for a map it has no words for. */
export function anotherEntryText(at: readonly string[], t: Translate): string | null {
  const key = ANOTHER_KEYS.get(at[at.length - 1] ?? '');
  return key !== undefined ? t(key) : null;
}

/** What a press that writes another item of a list says, by which of the list's items it stands under. */
export function anotherItemText(carried: string | undefined, t: Translate): string {
  return t(
    carried === HEADER_PLACE
      ? 'workbench.editors.spec.visual.another.header'
      : 'workbench.editors.spec.visual.another.parameter',
  );
}

/** What a press that names a reusable part in a list says. */
export function existingItemText(t: Translate): string {
  return t('workbench.editors.spec.visual.another.existing');
}
