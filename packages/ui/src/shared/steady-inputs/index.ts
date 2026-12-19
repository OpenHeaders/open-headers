/**
 * Steady inputs — what stands between a render and whatever is built
 * from what it hands down.
 *
 * Two rules. An ACTION crosses through a door
 * (`use-steady-actions.ts`): the members stand still and call the
 * newest function. DATA keeps its identity while its content is equal
 * (`use-same-while-equal.ts` for a value derived at a render,
 * `held-while-equal.ts` for one set as state). What is built behind
 * them is built again when what it shows changed, and at no other
 * render.
 */

export { heldWhileEqual } from './held-while-equal';
export { sameSet } from './same-set';
export { useSameWhileEqual } from './use-same-while-equal';
export { type Actions, useSteadyActions } from './use-steady-actions';
