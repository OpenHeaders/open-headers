/**
 * Whether this build authors a workflow's session steps (the workflow
 * runs plan, Decisions log, S16): the main target's `define` stamps the
 * build's `OH_WORKFLOW_SESSION_AUTHORING` into
 * `__WORKFLOW_SESSION_AUTHORING__`, and the spine hands it to the agent's
 * save tool. On unless the build sets the variable to 0; off on an
 * unbundled run. The renderer reads its own copy of the same build's
 * variable.
 */

/** Stamped at build time; absent when unbundled. */
declare const __WORKFLOW_SESSION_AUTHORING__: boolean | undefined;

export const WORKFLOW_SESSION_AUTHORING: boolean =
  typeof __WORKFLOW_SESSION_AUTHORING__ === 'boolean' && __WORKFLOW_SESSION_AUTHORING__;
