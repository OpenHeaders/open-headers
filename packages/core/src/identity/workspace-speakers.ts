/**
 * Which back end speaks for a workspace (the Permissions plan, section
 * 2: one record a workspace, and one voice for it) — workspace → its Org
 * → the back end bound to that Org.
 *
 * Stated once: the fold of what each back end said and the reconcile of
 * the host's own grants both ask here, so "a back end speaks for it" and
 * "the host speaks for it" can never part.
 */

/**
 * Each workspace a back end speaks for → that back end. A workspace
 * whose Org no back end is bound to is absent: there the host speaks.
 */
export function speakersOfWorkspaces(
  orgOfWorkspace: ReadonlyMap<string, string>,
  backendOfOrg: ReadonlyMap<string, string>,
): ReadonlyMap<string, string> {
  const speakers = new Map<string, string>();
  for (const [workspaceId, orgId] of orgOfWorkspace) {
    const backendId = backendOfOrg.get(orgId);
    if (backendId !== undefined) speakers.set(workspaceId, backendId);
  }
  return speakers;
}
