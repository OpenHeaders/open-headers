/**
 * The shapes a stranger's text is read through, where more than one
 * reader needs them: what a run hands back (`./received-result`) and
 * what a script asks of its host (`./host-calls`) name the same rows,
 * the same message properties, the same numbers.
 *
 * A shape reads SHAPE, not meaning: a text is a text here, and what a
 * host does with it stays the rule of whoever acts on it.
 */

import * as v from 'valibot';
import { plainText } from './stranger-text';

/** The longest "where" a refusal names. */
const MAX_WHERE_LENGTH = 200;

export const TextSchema = v.string();
export const FiniteSchema = v.pipe(v.number(), v.finite());
export const RowsSchema = v.array(v.object({ key: TextSchema, value: TextSchema }));
export const QosSchema = v.picklist([0, 1, 2]);
export const PayloadFormatSchema = v.picklist(['text', 'json', 'base64']);

export const MessagePropertiesSchema = v.object({
  userProperties: v.optional(RowsSchema),
  responseTopic: v.optional(TextSchema),
  correlationData: v.optional(TextSchema),
  messageExpiryInterval: v.optional(FiniteSchema),
  contentType: v.optional(TextSchema),
  payloadFormatIndicator: v.optional(v.boolean()),
});

/** Where a reading stopped before it read a single key. */
export const AT_ITS_TOP = 'at its top';

/**
 * Where a schema stopped reading: its own key names and list positions,
 * never a value of the text. `within` is where the value it read stands
 * in the whole it is a part of.
 */
export function whereItStopped(issue: v.BaseIssue<unknown>, within: ReadonlyArray<string | number> = []): string {
  const steps = (issue.path ?? [])
    .map((step) => step.key)
    .filter((key) => typeof key === 'string' || typeof key === 'number');
  const all = [...within, ...steps];
  return all.length === 0 ? AT_ITS_TOP : `at ${plainText(all.join('.'), MAX_WHERE_LENGTH)}`;
}
