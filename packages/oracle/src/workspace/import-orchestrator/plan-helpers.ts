/**
 * Plan-application primitives — the uid-keyed merge of plan entries
 * onto a target array, the best-effort quota estimate, and the
 * path-prefix tree demux.
 */

import type { SpecRules } from '@openheaders/core/types';
import type { ImportPlan, PlanEntry, PlanSpecRules } from '@openheaders/core/workspace-export';

/**
 * Conservative storage quota signal, derived from the tightest host
 * (browser `storage.local`: 5 MB per area absent `unlimitedStorage`;
 * we apply a 10% headroom). Node hosts have no hard quota, but the
 * shared pre-check keeps import behavior uniform. Best-effort — see
 * design §5.3 step 2 (UX improvement, not a guarantee).
 */
export const QUOTA_HEADROOM_BYTES = 5 * 1024 * 1024 - 512 * 1024;

// ── Plan application ──────────────────────────────────────────────

export function applyPlanArray<T extends { uid: string }>(target: T[], plan: PlanEntry<T>[]): T[] {
  const byUid = new Map<string, T>(target.map((e) => [e.uid, e] as const));
  for (const entry of plan) {
    if (entry.action === 'skip') continue;
    if (entry.action === 'update' && entry.targetUid) {
      // Replace existing target entry (same uid retained)
      byUid.set(entry.targetUid, entry.entity);
      continue;
    }
    // create
    byUid.set(entry.entity.uid, entry.entity);
  }
  return Array.from(byUid.values());
}

/**
 * The stored rules file a plan leaves: the record to write, `null` to
 * clear the key (a workspace with none), `undefined` to leave it alone.
 */
export function plannedSpecRules(plan: PlanSpecRules): SpecRules | null | undefined {
  if (plan.action === 'skip') return undefined;
  return plan.text === null ? null : { text: plan.text };
}

// ── Quota pre-check ──────────────────────────────────────────────

export function estimatePlanBytes(plan: ImportPlan): number {
  // Best-effort — JSON-stringify the entities marked create/update.
  const buckets: unknown[] = [
    plan.collections,
    plan.folders,
    plan.rules,
    plan.requests,
    plan.templates,
    plan.environments,
    plan.liveWorkflows,
    plan.liveVariables,
    plan.workspaceVars.variables,
    plan.vault.secrets,
    plan.trustedRoots.roots,
    plannedSpecRules(plan.specRules) ?? null,
  ];
  let total = 0;
  for (const b of buckets) {
    try {
      total += JSON.stringify(b).length;
    } catch {
      // Cyclic / non-JSON-safe — skip.
    }
  }
  return total;
}

export function isInTree(path: string, tree: 'rules' | 'requests' | 'templates'): boolean {
  if (tree === 'requests') return path.startsWith('requests/');
  if (tree === 'templates') return path.startsWith('templates/');
  // rules tree is the catch-all (legacy paths without prefix also count).
  return !path.startsWith('requests/') && !path.startsWith('templates/');
}

/**
 * The request collections a plan makes: those it lands that do not
 * stand in the target — a create, and an update whose target is gone.
 * An entry that lands on a collection that stands makes none.
 */
export function requestCollectionsPlanMakes(plan: ImportPlan, standing: readonly { uid: string }[]): string[] {
  const stands = new Set(standing.map((collection) => collection.uid));
  return plan.collections
    .filter((entry) => entry.action !== 'skip' && isInTree(entry.entity.path, 'requests'))
    .map((entry) => entry.entity.uid)
    .filter((uid) => !stands.has(uid));
}
