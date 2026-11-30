/**
 * The one resolve pass (the mocks plan — handed over at Start).
 *
 * A mock's text reaches the place unresolved, with a map of the values
 * its references resolve to. The place substitutes once a call:
 *
 *   {{call.<member>}}   the call's own value (`./call.ts`); a member
 *                       this call does not carry is empty text
 *   {{dynamic.<name>}}  a generated value, fresh each time it is written
 *   any other name      the handed value, by the reference's own text —
 *                       `host`, `env.host`, `vault.key`
 *
 * A name nothing answers stays as written. A substituted value is never
 * read again: a call whose body carries `{{vault.key}}` gets those
 * letters back, never the secret.
 */

import { type DynamicRuntime, resolveDynamicValue } from '../variables/dynamic';
import { CALL_NAMESPACE, parseReference } from '../variables/namespaces';
import { TEMPLATE_REGEX } from '../variables/resolver/template';
import { type MockCall, readCallMember } from './call';

/** The values handed over with a mock, by a reference's own text. */
export type MockValues = ReadonlyMap<string, string>;

/** Resolve a mock's text for one call. */
export function resolveForCall(text: string, call: MockCall, values: MockValues, dynamic?: DynamicRuntime): string {
  return text.replace(TEMPLATE_REGEX, (token: string, inner: string) => {
    const parsed = parseReference(inner);
    if (!parsed.ok) return token;
    const { ref } = parsed;
    if (ref.namespace === CALL_NAMESPACE) {
      const reading = readCallMember(call, ref.name);
      if (reading.kind === 'value') return reading.value;
      return reading.kind === 'absent' ? '' : token;
    }
    if (ref.namespace === 'dynamic') return resolveDynamicValue(ref.name, dynamic) ?? token;
    return values.get(ref.raw) ?? token;
  });
}
