/**
 * A run's resolver for a template that sits outside a request (the
 * workflow runs plan, The model): an `expect`'s address, a criterion's
 * value. One resolver per run, built at the first template it is asked
 * for, over the scopes a workflow has — the vault, the run's
 * environment, the workspace's variables, live values, and the run's
 * captures, kept by reference so a capture made later is read.
 *
 * A workflow lives in no collection, so no collection scope answers
 * here. No secret-manager entry is resolved, so nothing prompts.
 *
 * A reference no scope answers fails the step: a value compared as
 * written would be a verdict on the wrong thing.
 *
 * The answer says whether a value the scopes mark sensitive went into
 * it, so a failed criterion names its template and never the value.
 *
 * Trust at arrival: a workflow is held with its workspace — the word is
 * read once, as the resolver is built (`leaf-hold.ts`). Held, a template
 * resolves through the held lookups, and one that names what they took
 * fails the step by the hold's own line, its value never read.
 */

import { holdLookups, type TemplateLookups } from '@openheaders/core/arrival-trust';
import { HeldTemplateError, type TemplateResolver } from '@openheaders/core/live';
import { type ResolutionError, resolveTemplate, tookSensitiveValue } from '@openheaders/core/variables';
import { readLeafHeld } from './leaf-hold';
import { buildResolver } from './resolver-scope';
import { lookupsOf } from './script-scope';
import { type TookReference, unresolvedReferenceLines } from './unresolved-references';

interface ChainTemplateScope {
  lookups: TemplateLookups;
  /** Whether the hold took the reference an error names; never, where the workspace is not held. */
  took: TookReference;
}

const TOOK_NOTHING: TookReference = () => false;

export function createChainTemplateResolver(): TemplateResolver {
  let built: Promise<ChainTemplateScope> | null = null;
  return async (template, stepCaptures, context) => {
    built ??= buildScope(context.workspaceId, context.environmentId, stepCaptures);
    const { lookups, took } = await built;
    const resolved = resolveTemplate(
      template,
      lookups.flat,
      lookups.scoped,
      // The hint names the run's environment, not the workbench's active one.
      { activeEnvironmentId: context.environmentId, defaultEnvironmentId: null },
    );
    if (resolved.errors.length === 0) {
      return { value: resolved.result, sensitive: tookSensitiveValue(resolved.variables) };
    }
    const taken = resolved.errors.filter(took).length;
    if (taken > 0) throw new HeldTemplateError(taken);
    throw new Error(unresolvedReferenceLines(resolved.errors).join(' '));
  };
}

async function buildScope(
  workspaceId: string,
  environmentId: string | null,
  stepCaptures: ReadonlyMap<string, ReadonlyMap<string, string>>,
): Promise<ChainTemplateScope> {
  const held = await readLeafHeld(workspaceId, undefined);
  const { resolver } = await buildResolver(workspaceId, stepCaptures, undefined, environmentId, held);
  const lookups = lookupsOf(resolver, { environmentId });
  if (!held) return { lookups, took: TOOK_NOTHING };
  const hold = holdLookups(lookups);
  return { lookups: hold, took: (error: ResolutionError) => hold.took(error.namespace, error.variableName) };
}
