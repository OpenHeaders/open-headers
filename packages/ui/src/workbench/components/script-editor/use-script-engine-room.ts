/**
 * useScriptEngineRoom — whether a workspace's scripts run, on this
 * host, in the engine's room. The one answer a script buffer's editor
 * goes by: which globals it declares (`../monaco/script-globals`) and
 * whether it underlines what that room has not
 * (`./use-room-absent-name`).
 *
 * Two facts decide it. The host's: its Safe scripts run in the engine's
 * room (the `scriptEngineRoom` capability). And the workspace's: its
 * scripts ride Safe on this device (`useScriptExecutionMode`). A host
 * with no choice of modes reads Safe for every workspace, so there the
 * host's fact is the whole answer; where a workspace may opt into
 * Developer mode, its scripts run elsewhere and its editor reads as it
 * did, and the answer follows the mode as it is switched.
 */

import { getCapability } from '@openheaders/core/capabilities';
import { useScriptExecutionMode } from '../request-editor/use-script-execution-mode';

/** `workspaceId` is the editing scope's workspace; `null` resolves the host's active one. */
export function useScriptEngineRoom(workspaceId: string | null): boolean {
  const { mode } = useScriptExecutionMode(workspaceId);
  return getCapability('scriptEngineRoom')?.() === true && mode === 'safe';
}
