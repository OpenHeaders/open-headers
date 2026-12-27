/**
 * useVariableSuggestions — renderer-side assembly of the cross-scope
 * variable-suggestion list for a given input site.
 *
 * Subscribes to the same stores that feed the resolver (env / vault /
 * workspace vars / collections / live vars + cache) and runs
 * `@openheaders/core/variables/buildSuggestions` against a caller-
 * supplied {@link SuggestionContext}. The heavy subscription cost is
 * amortized via React state in the underlying hooks (`useEnvironments`
 * etc.) — each of those keeps a single host-store listener, so
 * mounting ten {@link TemplateInput} instances on one page fires one
 * effective listener per store, not ten.
 *
 * The live rows are {@link useLiveReferences}'s states: every live
 * variable is offered, one with no value saying what it waits for.
 * The mock rows are the caller's: a surface where a request is written
 * hands the mocks' states, any other hands `null` and is offered none.
 *
 * See the variable-autocomplete plan Phase B.
 */

import {
  buildSuggestions,
  type SuggestionContext,
  type SuggestionRegistries,
  type VariableSuggestion,
} from '@openheaders/core/variables';
import { iterateAllCollections } from '@openheaders/ui/shared/variables';
import { useMemo } from 'react';
import { useEnvVarVault } from '../readers/useEnvVarVault';
import { useRequests } from '../readers/useRequests';
import { useRules } from '../readers/useRules';
import { useLiveReferences } from './useLiveReference';

export interface UseVariableSuggestionsApi {
  suggestions: VariableSuggestion[];
  isReady: boolean;
}

export function useVariableSuggestions(
  context: SuggestionContext,
  mockStates: SuggestionRegistries['mockStates'] = null,
): UseVariableSuggestionsApi {
  const {
    environments,
    activeEnvironmentId,
    defaultEnvironmentId,
    workspaceVariables,
    vault,
    isReady: envsReady,
  } = useEnvVarVault();
  const { localCollections, templateCollections } = useRules();
  const { collections: requestCollections } = useRequests();
  const { states: liveStates, isReady: liveReady } = useLiveReferences();

  const registries = useMemo<SuggestionRegistries>(
    () => ({
      vault: vault.secrets,
      environments: environments.map((e) => ({ uid: e.uid, name: e.name, variables: e.variables })),
      activeEnvironmentId,
      defaultEnvironmentId,
      collections: [
        ...iterateAllCollections({
          ruleCollections: localCollections,
          requestCollections,
          templateCollections,
        }),
      ].map((c) => ({ uid: c.uid, variables: c.variables ?? [] })),
      workspaceVariables: workspaceVariables.variables,
      liveStates,
      mockStates,
    }),
    [
      vault,
      environments,
      activeEnvironmentId,
      defaultEnvironmentId,
      localCollections,
      requestCollections,
      templateCollections,
      workspaceVariables,
      liveStates,
      mockStates,
    ],
  );

  // Context is caller-owned — we don't deep-equal it. If the caller
  // passes a fresh object every render, we rebuild the suggestions.
  // Cheap: the build walks small arrays. Callers that care can memoize
  // their context upstream.
  const suggestions = useMemo(() => buildSuggestions(registries, context), [registries, context]);

  return {
    suggestions,
    isReady: envsReady && liveReady,
  };
}
