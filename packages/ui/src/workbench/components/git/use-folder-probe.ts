/**
 * useFolderProbe — what the host that owns the disk says of the typed
 * path before the press (`oh.workspaceTree.probe`): the folder a bind
 * would create, as that host resolves it, or why the folder is not one
 * the caller may bind there. The host is asked once the typing has
 * stood still, and only the path now typed is answered for. Both are
 * null while the path is blank, the folder stands and may be bound, the
 * host does not say, or its answer is not in.
 */

import type { WorkspaceTreeFolderRefusalWire } from '@openheaders/core/bridge';
import { useEffect, useState } from 'react';
import type { WorkspaceTreeTransport } from './transport';

/** How long the typed path stands still before the host is asked. */
export const FOLDER_PROBE_SETTLE_MS = 300;

export interface FolderProbe {
  /** The folder a bind of the typed path would create. */
  willCreate: string | null;
  /** Why the typed path is not the caller's to bind on this host. */
  refused: WorkspaceTreeFolderRefusalWire | null;
}

const NOTHING_SAID: FolderProbe = { willCreate: null, refused: null };

export function useFolderProbe(call: WorkspaceTreeTransport, typedPath: string): FolderProbe {
  const rootDir = typedPath.trim();
  const [answer, setAnswer] = useState<{ rootDir: string; probe: FolderProbe } | null>(null);

  useEffect(() => {
    if (rootDir === '') return;
    let asked = true;
    const timer = setTimeout(() => {
      call('oh.workspaceTree.probe', { rootDir }).then(
        (probe) => {
          if (!asked) return;
          setAnswer({
            rootDir,
            probe: probe.present
              ? NOTHING_SAID
              : { willCreate: probe.missingFolder ?? null, refused: probe.refused ?? null },
          });
        },
        // A host that does not answer says nothing of the folder.
        () => undefined,
      );
    }, FOLDER_PROBE_SETTLE_MS);
    return () => {
      asked = false;
      clearTimeout(timer);
    };
  }, [call, rootDir]);

  return answer !== null && answer.rootDir === rootDir ? answer.probe : NOTHING_SAID;
}
