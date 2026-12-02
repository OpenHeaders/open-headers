/**
 * A page whose identity mirror is a realm of its own: the two wires that
 * let the mirror carry what a back end said the person holds on a
 * workspace.
 *
 * The registry folds a workspace's entry only where it was handed the
 * workspaces and the Org of each. A host hands its store in at its
 * start; a page in a realm apart holds no store, so it hands in the list
 * it shows — the workspace mirror's — and only while that mirror holds a
 * list: a list not read yet is not an empty one. The second wire is the
 * kept word itself, `OH.backendActs`, which the host writes as each back
 * end speaks.
 *
 * A page that shares its host's realm declares nothing and neither wire
 * is laid: the host's own start handed the list in, and the host's own
 * writes fill the mirror.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import { setWorkspaceOrgsProvider } from '@openheaders/core/identity';
import { getHostStorage, OH } from '@openheaders/core/storage';
import { getActiveExtensionWorkspaceSyncMirror } from '@openheaders/ui/context/mirrors/extension-workspace-sync-mirror';

/** True where the page declared a realm of its own (`pageIdentityRealm`). */
export function pageKeepsOwnIdentityRealm(): boolean {
  return hasCapability('pageIdentityRealm');
}

/** Workspace id → Org id of every workspace the page shows, as its workspace mirror stands. */
function shownWorkspaceOrgs(): ReadonlyMap<string, string> {
  return new Map(
    getActiveExtensionWorkspaceSyncMirror()
      .liveWorkspaces()
      .map((workspace) => [workspace.id, workspace.orgId]),
  );
}

function sameOrgs(a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>): boolean {
  if (a.size !== b.size) return false;
  for (const [workspaceId, orgId] of a) {
    if (b.get(workspaceId) !== orgId) return false;
  }
  return true;
}

/**
 * Lay the two wires where the page keeps a realm of its own. `refresh`
 * fills the mirror from storage; it runs when the list is handed in or
 * withdrawn, when a workspace's Org in it differs, and when a back end's
 * kept word changes. The list is handed in at once where the workspace
 * mirror already holds one, so the caller's own first fill folds it. The
 * returned function ends both wires and withdraws the list.
 */
export function followOwnIdentityRealm(refresh: () => void): () => void {
  if (!pageKeepsOwnIdentityRealm()) return () => undefined;

  const workspaces = getActiveExtensionWorkspaceSyncMirror();
  let handedIn: ReadonlyMap<string, string> | null = null;

  /** Bring what was handed in up to the workspace mirror; true when it changed. */
  const handIn = (): boolean => {
    if (workspaces.getMirror() === null) {
      if (handedIn === null) return false;
      handedIn = null;
      setWorkspaceOrgsProvider(null);
      return true;
    }
    const shown = shownWorkspaceOrgs();
    if (handedIn !== null && sameOrgs(handedIn, shown)) return false;
    if (handedIn === null) setWorkspaceOrgsProvider(shownWorkspaceOrgs);
    handedIn = shown;
    return true;
  };

  handIn();
  const stops = [
    workspaces.subscribeMirror(() => {
      if (handIn()) refresh();
    }),
    getHostStorage()?.subscribe(OH.backendActs, refresh),
  ];
  return () => {
    for (const stop of stops) stop?.();
    if (handedIn !== null) setWorkspaceOrgsProvider(null);
    handedIn = null;
  };
}
