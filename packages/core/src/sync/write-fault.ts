/**
 * What makes a write one no engine takes. A write is judged, applied
 * and followed by its side effects by the scope and the workspace it
 * names, so both are held to what they can be before either is read:
 * where a batch enters an engine, whoever sends it, and ahead of a
 * hub's gate on a peer's frame.
 */

import type { MutationEnvelope } from './envelope';
import { isWriteInItsScope } from './global-scope';
import { extensionWorkspaceSlotFault } from './mutators';

/** The fault of `write`, in words; `null` where it has none. */
export function faultOfWrite(write: Pick<MutationEnvelope, 'workspaceId' | 'body'>): string | null {
  if (!isWriteInItsScope(write)) return 'a write whose envelope names a scope its kind does not live in';
  return extensionWorkspaceSlotFault(write.body);
}
