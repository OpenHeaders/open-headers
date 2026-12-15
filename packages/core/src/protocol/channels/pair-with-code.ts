/**
 * The pairing code bridge RPC — a surface's `pairWithCode` capability
 * is a thin shim over it where the surface itself may not dial a
 * server, and the host's long-lived process answers: the desktop's MAIN
 * process, under the sign-in grant's posture (the renderer is a file
 * origin every server refuses). The extension's pages dial the server
 * themselves and never send it.
 */

import type { PairWithCodeInput, PairWithCodeResult } from '../../capabilities/registry';

export interface PairWithCodeRpc {
  /** One code exchanged at the server `url` names, answered as the exchange's own result union. */
  'oh.pairWithCode': { req: PairWithCodeInput; res: PairWithCodeResult };
}
