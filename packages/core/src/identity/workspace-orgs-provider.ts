/**
 * Workspace-Orgs provider — the identity layer's window onto which
 * workspaces the host holds and the Org of each, so the registry can
 * fold a workspace's entry of acts (the Permissions plan, section 2: one
 * record a workspace) without core depending on the workspace store.
 *
 * The visibility provider's idiom: the host installs one function at
 * boot, after its workspace store is hydrated, that answers from the
 * live store — the stored list lags the store's own notice. A context
 * that installs nothing (a page's realm) folds no entry.
 */

export type WorkspaceOrgsProvider = () => ReadonlyMap<string, string>;

let provider: WorkspaceOrgsProvider | null = null;

/** Install (or clear) the host's workspace-Orgs provider. */
export function setWorkspaceOrgsProvider(fn: WorkspaceOrgsProvider | null): void {
  provider = fn;
}

/** Workspace id → Org id for every workspace the host holds, as it stands; `null` where no host handed one in. */
export function readWorkspaceOrgs(): ReadonlyMap<string, string> | null {
  return provider ? provider() : null;
}
