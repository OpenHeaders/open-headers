/**
 * useSpecRulesMutator — write-only API for the workspace's rules file.
 *
 * Thin React adapter over `spec-rules-write-client.ts`. Singleton
 * entity — the helpers take no entity id. `saveText` is the editor's
 * Save, a first one and every later one alike: the text is written
 * whole, and a text past the longest a workspace holds is answered
 * `too-long` with nothing written. `remove` leaves the workspace with
 * no rules file; an emptied text is never one.
 */

import {
  applySpecRulesRemove,
  applySpecRulesSet,
  type SpecRulesResult,
  type SpecRulesSetResult,
} from '@openheaders/ui/shared/sync/spec-rules-write-client';
import { useMemo } from 'react';
import { useGuardedMutation } from './use-guarded-mutation';

export type { SpecRulesResult, SpecRulesSetResult };

export interface UseSpecRulesMutatorOptions {
  workspaceId: string | null;
  surfaceId: string;
}

export interface UseSpecRulesMutatorApi {
  saveText(text: string): Promise<SpecRulesSetResult>;
  remove(): Promise<SpecRulesResult>;
}

export function useSpecRulesMutator(opts: UseSpecRulesMutatorOptions): UseSpecRulesMutatorApi {
  const { workspaceId, surfaceId } = opts;

  const saveText = useGuardedMutation(workspaceId, surfaceId, (writeOpts, text: string) =>
    applySpecRulesSet({ text }, writeOpts),
  );

  const remove = useGuardedMutation(workspaceId, surfaceId, (writeOpts) => applySpecRulesRemove(writeOpts));

  return useMemo(() => ({ saveText, remove }), [saveText, remove]);
}
