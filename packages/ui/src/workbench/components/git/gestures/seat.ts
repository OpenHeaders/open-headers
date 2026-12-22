/**
 * Where a git gesture is pressed: the transport that answers it, the
 * workspace it acts on, and the two re-reads a surface offers after a
 * gesture moved something. The Settings pages and the Administration
 * Git page each hand their own.
 */

import type { WorkspaceTreeTransport } from '../transport';

export interface GitSeat {
  call: WorkspaceTreeTransport;
  workspaceId: string | null;
  /** Re-read the bindings: after a pass that may have rewritten the tree. */
  refresh: () => Promise<void>;
  /** Re-read the git status: after any gesture on the repository. */
  refreshGitStatus: () => Promise<void>;
}
