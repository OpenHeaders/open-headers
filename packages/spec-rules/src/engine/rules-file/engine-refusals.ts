/**
 * What the engine's own check of a ruleset says when it refuses one,
 * read as refusals of the rules file: each of its errors with the place
 * it names, on that place's line. A grade that is none, an option a
 * function does not take, a rule with no `given` — the engine knows
 * these, and says them in its own sentence.
 */

import { RulesetValidationError } from '@stoplight/spectral-core';
import type { RulesFileRefusal } from '../../rules-file-refusal';
import type { RulesFilePath } from './refusal';

/** The errors a thrown value holds: its own list when it gathers several, else itself. */
function errorsOf(thrown: unknown): unknown[] {
  if (typeof thrown === 'object' && thrown !== null && 'errors' in thrown && Array.isArray(thrown.errors)) {
    return thrown.errors.flatMap(errorsOf);
  }
  return [thrown];
}

export function engineRefusals(thrown: unknown, lineOf: (path: RulesFilePath) => number | null): RulesFileRefusal[] {
  return errorsOf(thrown).map((error) => {
    if (error instanceof RulesetValidationError) {
      return { reason: 'engine', about: error.message, line: lineOf(error.path) };
    }
    return { reason: 'engine', about: error instanceof Error ? error.message : String(error), line: null };
  });
}
