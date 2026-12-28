/**
 * The references a mock's text holds (the mocks plan — handed over at
 * Start): the names whose values travel with a mock to the place.
 *
 * The place resolves three texts a call: an answer's header names and
 * values, its body, and an `equals` row's value. Those are the texts
 * read here — never a pattern, a route's path or seed rows, and never a
 * header row turned off, a route or an answer of a kind this build does
 * not know: the place reads none of them. The key a mock asks of its
 * callers is one more reference: its value travels the same way, and
 * the place holds each call's key to it.
 *
 * `{{call.…}}` and `{{dynamic.…}}` are the place's own to make and never
 * travel. A reference that does not parse stays as written at the place
 * and is not listed.
 */

import type { Mock } from '../types/mock';
import { CALL_NAMESPACE, parseReference, type VariableReference } from '../variables/namespaces';
import { TEMPLATE_REGEX } from '../variables/resolver/template';
import { isFixedAnswer, isKnownRoute, isKnownWhenRow } from './unknown';

/** Every text of a mock whose references the place reads: the caller key's, then what it resolves a call. */
export function mockTemplateTexts(mock: Mock): string[] {
  const texts: string[] = [];
  if (mock.callerKey !== undefined) texts.push(mock.callerKey);
  for (const route of mock.routes) {
    if (!isKnownRoute(route) || route.kind !== 'answers') continue;
    for (const answer of route.answers) {
      if (!isFixedAnswer(answer)) continue;
      for (const row of answer.when) {
        if (isKnownWhenRow(row) && row.kind === 'equals') texts.push(row.value);
      }
      for (const header of answer.headers) {
        if (header.enabled !== false) texts.push(header.key, header.value);
      }
      texts.push(answer.body);
    }
  }
  return texts;
}

/**
 * The references whose values are handed over with a mock, each once,
 * in the order the mock writes them. `raw` — the text between the
 * braces — is the name the place looks a value up by.
 */
export function mockReferences(mock: Mock): VariableReference[] {
  const references = new Map<string, VariableReference>();
  for (const text of mockTemplateTexts(mock)) {
    for (const match of text.matchAll(TEMPLATE_REGEX)) {
      const parsed = parseReference(match[1] ?? '');
      if (!parsed.ok) continue;
      const { ref } = parsed;
      if (ref.namespace === CALL_NAMESPACE || ref.namespace === 'dynamic') continue;
      if (!references.has(ref.raw)) references.set(ref.raw, ref);
    }
  }
  return [...references.values()];
}
