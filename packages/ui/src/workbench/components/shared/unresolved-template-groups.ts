/**
 * Per-group `{{ref}}` resolvability — the session-kind editors' and the
 * GraphQL editor's twin of the HTTP editor's `useSectionUnresolved`,
 * over the template groups a core scan hands back
 * (`collectMqttTemplateGroups` and its siblings) instead of a hand-
 * written per-tab walk: the core scan IS the executor's field list, so
 * the editor's dots and lifecycle flag can never flag a field the wire
 * never resolves, nor miss one it does. The editor maps the entity
 * field groups onto its own tabs.
 *
 * A reference that waits for a run is no miss — a live variable that
 * holds no value yet, a step's capture read outside a run: it marks no
 * group, and the editor says it by its lifecycle flag alone
 * (`hasNoValueRefs`), where no reference of it misses. `noValueInRun`
 * says the flag is a step's capture's alone, so the footer can say what
 * fills it.
 *
 * One resolver pass per group, memoized on the groups' identity; the
 * caller derives the groups from the same save projection its dirty
 * fingerprint reads, so a keystroke re-walks once.
 */

import { hasNoValueYet, resolveTemplate, waitsForRun } from '@openheaders/core/variables';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { useMemo } from 'react';

export interface UnresolvedTemplateGroups<G extends string> {
  /** The groups with at least one `{{ref}}` that fails to resolve in the active scope. */
  unresolvedGroups: ReadonlySet<G>;
  /** The OR aggregate — the editor shell's lifecycle flag. */
  hasUnresolvedRefs: boolean;
  /** No reference misses, and one waits for a run: a live variable with no value yet, a step's capture. */
  hasNoValueRefs: boolean;
  /** `hasNoValueRefs`, and every reference that waits is a step's capture. */
  noValueInRun: boolean;
}

export function useUnresolvedTemplateGroups<G extends string>(
  groups: Readonly<Record<G, readonly string[]>>,
  collectionId: string | undefined,
): UnresolvedTemplateGroups<G> {
  const resolver = useVariableResolver();
  return useMemo(() => {
    const context = collectionId ? { collectionId } : undefined;
    const flat = (name: string) => resolver.resolve(name, context);
    const scoped = (name: string, ns: Parameters<typeof resolver.resolveScopedWithDiagnostics>[1]) =>
      resolver.resolveScopedWithDiagnostics(name, ns, context);
    const unresolvedGroups = new Set<G>();
    let waits = false;
    let liveWaits = false;
    for (const group in groups) {
      for (const s of groups[group]) {
        if (!s) continue;
        const { errors } = resolveTemplate(s, flat, scoped);
        if (errors.some((error) => !waitsForRun(error))) {
          unresolvedGroups.add(group);
          break;
        }
        if (errors.length > 0) waits = true;
        if (errors.some(hasNoValueYet)) liveWaits = true;
      }
    }
    const hasUnresolvedRefs = unresolvedGroups.size > 0;
    const hasNoValueRefs = !hasUnresolvedRefs && waits;
    return { unresolvedGroups, hasUnresolvedRefs, hasNoValueRefs, noValueInRun: hasNoValueRefs && !liveWaits };
  }, [groups, collectionId, resolver]);
}
