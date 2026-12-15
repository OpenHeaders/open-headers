/**
 * The words a spec's page says what a press writes another of in — an
 * entry of a map, or an item of a list, that stands one under another
 * on the page. An entry is worded by the keyword the document writes
 * its map under: a response's headers, a body's content types. A map
 * with no words here has no such press. The press that stands with
 * the names of entries shown one at a time says a word only under
 * names that stand down a side: a content type's examples. An item of a list of
 * parameters is worded by where a call carries it, where the page
 * lists those of one place apart: a header, a field of a form, or a
 * parameter. What names
 * a reusable part has one wording, in a list and at the foot of a
 * schema written in place; what makes a reusable schema of that one has
 * its own.
 */

import { OPENAPI_FORM_PLACE } from '@openheaders/core/openapi-bodies';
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

/** The maps whose entries' names stand down a side, the press that writes one more under them in the page's one word for it. */
const MORE_KEYS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['examples', 'workbench.editors.spec.visual.add'],
]);

/**
 * What a press that writes one more entry of the map written at a place
 * says, where it stands with the entries' names: under the names of a
 * content type's examples. Null for a map whose press is its mark
 * alone — an operation's responses, after the strip of their statuses.
 */
export function moreEntryText(at: readonly string[], t: Translate): string | null {
  const key = MORE_KEYS.get(at[at.length - 1] ?? '');
  return key !== undefined ? t(key) : null;
}

/** The words for the places whose items a page lists apart; an item of any other is a parameter. */
const ITEM_KEYS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  [HEADER_PLACE, 'workbench.editors.spec.visual.another.header'],
  [OPENAPI_FORM_PLACE, 'workbench.editors.spec.visual.another.field'],
]);

/** What a press that writes another item of a list says, by which of the list's items it stands under. */
export function anotherItemText(carried: string | undefined, t: Translate): string {
  return t(
    (carried !== undefined ? ITEM_KEYS.get(carried) : undefined) ?? 'workbench.editors.spec.visual.another.parameter',
  );
}

/** What a press that names a reusable part says: in a list, and in the place of a schema written there. */
export function existingItemText(t: Translate): string {
  return t('workbench.editors.spec.visual.another.existing');
}

/** What a press that makes a reusable schema of one written in place says. */
export function extractSchemaText(t: Translate): string {
  return t('workbench.editors.spec.visual.schema.extract');
}
