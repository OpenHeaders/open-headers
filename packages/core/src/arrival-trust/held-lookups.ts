/**
 * What a held leaf reads of the device: nothing the resolver marks
 * sensitive. A send resolves its templates through two lookups; held,
 * it resolves through these instead — a vault entry of any kind, a
 * variable marked secret, a live value not marked plain and a step's
 * capture come back as a miss, and each reference taken is remembered,
 * so the send can say which of its references went as written for
 * this reason and no other.
 */

import type { ResolvedVariable } from '../types';
import type { VariableNamespace } from '../variables/namespaces';
import type { ScopedResolution } from '../variables/resolver/errors';

/** The two lookups a template resolves through: `{{X}}` and `{{namespace.X}}`. */
export interface TemplateLookups {
  flat: (name: string) => ResolvedVariable | null;
  scoped: (name: string, namespace: VariableNamespace) => ScopedResolution;
}

export interface HeldLookups extends TemplateLookups {
  /** Whether the hold took this reference — asked by the parts a resolution error carries. */
  took(namespace: string | null, name: string): boolean;
}

/** A namespace is never empty, so a flat name and a scoped one never share a key. */
function referenceKey(namespace: string | null, name: string): string {
  return `${namespace ?? ''}:${name}`;
}

export function holdLookups(lookups: TemplateLookups): HeldLookups {
  const taken = new Set<string>();
  return {
    flat: (name) => {
      const resolved = lookups.flat(name);
      if (resolved === null || !resolved.isSensitive) return resolved;
      taken.add(referenceKey(null, name));
      return null;
    },
    scoped: (name, namespace) => {
      const resolution = lookups.scoped(name, namespace);
      if (resolution.resolved === null || !resolution.resolved.isSensitive) return resolution;
      taken.add(referenceKey(namespace, name));
      return { resolved: null };
    },
    took: (namespace, name) => taken.has(referenceKey(namespace, name)),
  };
}
