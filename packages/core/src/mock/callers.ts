/**
 * Who a mock lets call it, as the mock itself says it (the mocks plan —
 * ruling 6): the pages it names and the key it asks of a caller. What a
 * place allows without being named is the place's own rule and is not
 * here.
 *
 * A page is named by its origin as a browser sends it: a scheme and a
 * host, a port where it is not the scheme's own, lower case. A page
 * that belongs to no site — a sandboxed frame, a file — sends a blank
 * origin, the same from every site, and is never named.
 *
 * A caller's key travels in one header. The mock holds one reference to
 * a vault secret, never its value: the value is handed over at Start
 * under the reference's own text, as every value a mock names is.
 */

import * as v from 'valibot';
import { MockCallerKeySchema, MockOriginSchema } from '../schemas/mock';
import type { Mock } from '../types/mock';
import { parseReference } from '../variables/namespaces';

/** The header a caller sends a mock's key in. */
export const MOCK_CALLER_KEY_HEADER = 'x-api-key';

/** A page's origin as a mock names it, from what a person wrote; `null` where the text names no page. */
export function mockOriginOf(text: string): string | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.host === '') return null;
  const origin = `${url.protocol}//${url.host}`.toLowerCase();
  return v.is(MockOriginSchema, origin) ? origin : null;
}

function referenceOf(callerKey: string): { namespace: string | null; name: string; raw: string } | null {
  const parsed = parseReference(callerKey.replace(/^\{\{|\}\}$/g, ''));
  return parsed.ok ? parsed.ref : null;
}

/**
 * The name a mock's key is handed over under — its reference's own
 * text. `null` where the mock asks no key, and where its reference does
 * not read: then no value answers to it and no caller passes.
 */
export function callerKeyName(mock: Pick<Mock, 'callerKey'>): string | null {
  return mock.callerKey === undefined ? null : (referenceOf(mock.callerKey)?.raw ?? null);
}

/** The reference a mock holds for a key kept in the vault secret `name`. */
export function callerKeyForSecret(name: string): string {
  return `{{vault.${name}}}`;
}

/** The vault secret a caller key's reference names; `null` where it names none. */
export function callerKeySecret(callerKey: string): string | null {
  const reference = referenceOf(callerKey);
  return reference?.namespace === 'vault' ? reference.name : null;
}

/** Whether a text reads as a caller key's reference — shared with the editor, so its row and its save agree with the schema. */
export function isMockCallerKey(value: string): boolean {
  return v.is(MockCallerKeySchema, value);
}
