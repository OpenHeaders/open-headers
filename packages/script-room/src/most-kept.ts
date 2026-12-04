/**
 * The most a host keeps of what one run made: how many console lines
 * and test results, and how long each part of one. The room's keeper
 * holds every run to these (`./run-keeper`), and whatever reads a
 * failure's name and sentence holds to the same lengths. The runner
 * inside says no more of a line than this either (`./inside/says`):
 * what is past it would be cut where it arrives.
 *
 * Both sides of the wall bundle this module, so it holds numbers and
 * nothing else.
 */

/** The most assertions and console lines kept of one run; the rest are counted, not kept. */
export const MAX_ASSERTIONS = 1000;
export const MAX_CONSOLE_LINES = 1000;
/** The most arguments one console line keeps, and the longest one. */
export const MAX_CONSOLE_ARGS = 32;
export const MAX_CONSOLE_ARG_LENGTH = 10_000;
export const MAX_NAME_LENGTH = 200;
export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_STACK_LENGTH = 4000;
