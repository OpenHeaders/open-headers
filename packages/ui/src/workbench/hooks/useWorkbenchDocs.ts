/**
 * The workbench's door to its Docs window: `openDocs` takes only an id
 * this host's pages hold — its own, and the panel's pages it lists
 * where it has them — so a "?" that points nowhere does not compile.
 *
 * An id that arrives from outside the code (a link's address) goes
 * through `useDocsNav().openDocs`, which takes any string.
 */

import type { PanelDocId } from '@openheaders/ui/panel/components/docs/registry';
import { useDocsNav, useOptionalDocsNav } from '@openheaders/ui/shared/docs/use-docs-nav';
import type { WorkbenchDocId } from '../components/docs/registry';

export type WorkbenchHostDocId = WorkbenchDocId | PanelDocId;

export interface WorkbenchDocs {
  openDocs: (docId: WorkbenchHostDocId) => void;
}

export function useWorkbenchDocs(): WorkbenchDocs {
  return useDocsNav();
}

/** `null` where no Docs window is reachable (settings hosted outside
 *  the workbench tree). */
export function useOptionalWorkbenchDocs(): WorkbenchDocs | null {
  return useOptionalDocsNav();
}
