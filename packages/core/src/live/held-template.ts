/**
 * A template outside a request — a criterion's value, an `expect`'s
 * address — that names what this device holds back (trust at arrival). A
 * workflow lives in no collection, so it is held with its workspace: a
 * host's resolver resolves it through the held lookups and throws this
 * where they took a reference. The step fails by it in the held phase,
 * before anything is sent or judged by a value this device did not read.
 */

import { heldTemplateLine } from '../arrival-trust';
import { HELD_STEP_PHASE, type StepFailurePhase } from './run-events';

export class HeldTemplateError extends Error {
  /** `secrets`: how many references of the template the hold took. */
  constructor(secrets: number) {
    super(heldTemplateLine(secrets));
    this.name = 'HeldTemplateError';
  }
}

/** The phase a template's failure fails its step in: the hold's where the hold took a reference, the step's own for any other. */
export function templateFailurePhase<P extends StepFailurePhase>(error: unknown, own: P): P | typeof HELD_STEP_PHASE {
  return error instanceof HeldTemplateError ? HELD_STEP_PHASE : own;
}
