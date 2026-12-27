/**
 * useRefClassifier — one `{{ref}}` → resolved / unresolved reading for
 * every host that paints references: the line input's highlighted
 * spans and the Monaco buffers' inline decorations. Delegates to the
 * live renderer resolver, so the dress follows the variables as they
 * change; memoised by (resolver, collectionId, mockAnswer) so a
 * repaint never builds a new closure.
 *
 * A value of the call a mock answers is no variable: the resolver
 * holds no call, and says so everywhere. In a mock's answer such a
 * reference reads by its name alone — it names a value a call has, or
 * it does not.
 */

import { parseCallMember } from '@openheaders/core/mock';
import { CALL_NAMESPACE, parseReference } from '@openheaders/core/variables';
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

export function useRefClassifier(collectionId: string | undefined, mockAnswer = false): RefClassifier {
  const resolver = useVariableResolver();
  return useCallback(
    (inner: string): RefState => {
      const ofCall = mockAnswer ? classifyCallReference(inner) : null;
      if (ofCall !== null) return ofCall;
      const context = collectionId ? { collectionId } : undefined;
      const { errors } = resolver.resolveTemplate(`{{${inner}}}`, context);
      return errors.length === 0 ? 'resolved' : 'unresolved';
    },
    [resolver, collectionId, mockAnswer],
  );
}
