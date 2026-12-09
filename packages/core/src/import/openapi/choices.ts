/**
 * The choices that shape a collection generated from an OpenAPI
 * document. The baseline is what the reader does when it is handed
 * none — and so what every collection whose link keeps none was made
 * with.
 */

import type { SpecGenerationChoices } from '../../types/collection';

/** Every choice with a value. */
export type ResolvedSpecGenerationChoices = Required<SpecGenerationChoices>;

export const SPEC_GENERATION_BASELINE: ResolvedSpecGenerationChoices = {
  requestNames: 'summary',
  folders: 'tags',
  optionalParameters: 'off',
  deprecatedOperations: 'included',
  authorization: 'inherited',
};

/** Kept choices read whole: a member a link does not keep is the baseline's. */
export function resolveSpecGenerationChoices(
  choices: SpecGenerationChoices | undefined,
): ResolvedSpecGenerationChoices {
  return {
    requestNames: choices?.requestNames ?? SPEC_GENERATION_BASELINE.requestNames,
    folders: choices?.folders ?? SPEC_GENERATION_BASELINE.folders,
    optionalParameters: choices?.optionalParameters ?? SPEC_GENERATION_BASELINE.optionalParameters,
    deprecatedOperations: choices?.deprecatedOperations ?? SPEC_GENERATION_BASELINE.deprecatedOperations,
    authorization: choices?.authorization ?? SPEC_GENERATION_BASELINE.authorization,
  };
}

/** The choices as a link keeps them: only what differs from the baseline, nothing where nothing does. */
export function keptSpecGenerationChoices(choices: ResolvedSpecGenerationChoices): SpecGenerationChoices | undefined {
  const kept: SpecGenerationChoices = {
    ...(choices.requestNames !== SPEC_GENERATION_BASELINE.requestNames ? { requestNames: choices.requestNames } : {}),
    ...(choices.folders !== SPEC_GENERATION_BASELINE.folders ? { folders: choices.folders } : {}),
    ...(choices.optionalParameters !== SPEC_GENERATION_BASELINE.optionalParameters
      ? { optionalParameters: choices.optionalParameters }
      : {}),
    ...(choices.deprecatedOperations !== SPEC_GENERATION_BASELINE.deprecatedOperations
      ? { deprecatedOperations: choices.deprecatedOperations }
      : {}),
    ...(choices.authorization !== SPEC_GENERATION_BASELINE.authorization
      ? { authorization: choices.authorization }
      : {}),
  };
  return Object.keys(kept).length > 0 ? kept : undefined;
}
