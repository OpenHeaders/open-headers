/**
 * The references a mock's text holds (the mocks plan — handed over at
 * Start): the names whose values travel with a mock to the place.
 *
 * The place resolves three texts a call: an answer's header names and
 * values, its body, and an `equals` row's value. Those are the texts
 * read here — never a pattern, a route's path or seed rows, and never a
 * header row turned off, a route or an answer of a kind this build does
 * not know: the place reads none of them.
 *
 * `{{call.…}}` and `{{dynamic.…}}` are the place's own to make and never
 * travel. Neither does `{{mock.…}}`: an answer names no mock — the
 * values are handed at Start, before the mock's own address is known —
 * so it stays as written at the place. A reference that does not parse
 * stays as written too and is not listed.
 */

import type { Mock } from '../types/mock';
import { CALL_NAMESPACE, MOCK_NAMESPACE, parseReference, type VariableReference } from '../variables/namespaces';
import { TEMPLATE_REGEX } from '../variables/resolver/template';
import { isFixedAnswer, isKnownRoute, isKnownWhenRow } from './unknown';

/** Every text of a mock the place resolves a call. */
export function mockTemplateTexts(mock: Mock): string[] {
  const texts: string[] = [];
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
      if (ref.namespace === CALL_NAMESPACE || ref.namespace === 'dynamic' || ref.namespace === MOCK_NAMESPACE) continue;
      if (!references.has(ref.raw)) references.set(ref.raw, ref);
    }
  }
  return [...references.values()];
}
