/**
 * useRefClassifier — one `{{ref}}` → resolved / unresolved / no-value
 * reading for every host that paints references: the line input's highlighted
 * spans and the Monaco buffers' inline decorations. Delegates to the
 * live renderer resolver, so the dress follows the variables as they
 * change; memoised by (resolver, collectionId, mockAnswer, request) so
 * a repaint never builds a new closure.
 *
 * A live variable that exists and holds no value yet reads `no-value`,
 * apart from a miss: the resolver is told which those are. In a
 * request's field a step's capture reads so too — a run of its workflow
 * fills it; anywhere else it is a miss.
 *
 * A value of the call a mock answers is no variable: the resolver
 * holds no call, and says so everywhere. In a mock's answer such a
 * reference reads by its name alone — it names a value a call has, or
 * it does not.
 */

import { parseCallMember } from '@openheaders/core/mock';
import { CALL_NAMESPACE, hasNoValueYet, parseReference, readingOf, waitsForRun } from '@openheaders/core/variables';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { useCallback } from 'react';
import type { RefState } from './highlight';

export type RefClassifier = (inner: string) => RefState;

/** How a reference to the call reads in a mock's answer, or `null` for any other reference. */
export function classifyCallReference(inner: string): RefState | null {
  const parsed = parseReference(inner);
  if (!parsed.ok || parsed.ref.namespace !== CALL_NAMESPACE) return null;
  return parseCallMember(parsed.ref.name) === null ? 'unresolved' : 'resolved';
}

export function useRefClassifier(collectionId: string | undefined, mockAnswer = false, request = false): RefClassifier {
  const resolver = useVariableResolver();
  return useCallback(
    (inner: string): RefState => {
      const ofCall = mockAnswer ? classifyCallReference(inner) : null;
      if (ofCall !== null) return ofCall;
      const context = collectionId ? { collectionId } : undefined;
      return readingOf(resolver.resolveTemplate(`{{${inner}}}`, context).errors, request ? waitsForRun : hasNoValueYet);
    },
    [resolver, collectionId, mockAnswer, request],
  );
}
