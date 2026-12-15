/**
 * Extension implementation of the `pairWithCode` capability (WS-A2).
 *
 * The in-app pairing gesture: the user types the 6-digit code the daemon
 * displayed, and we exchange it for a long-lived auth token without them
 * leaving the extension to open the server-rendered `/pair/<code>` page
 * and hand-copy the secret.
 *
 * The exchange itself is core's (`exchangePairingCode`), the one every
 * host that pairs by code runs. The extension's `<all_urls>` host
 * permission lets an extension surface dial the server directly with no
 * CORS preflight; this is a one-shot user-initiated request, so running
 * it from the calling surface (rather than relaying through the service
 * worker) is fine — the SW connects reactively once the caller writes
 * the returned token into `backend.authToken`.
 */

import type { PairWithCodeInput, PairWithCodeResult } from '@openheaders/core/capabilities';
import { exchangePairingCode } from '@openheaders/core/identity';
import { nmIdentityRequiredFor } from '@openheaders/ui/workbench/settings/schema/backend';

export async function pairWithCode(input: PairWithCodeInput): Promise<PairWithCodeResult> {
  // Require-NM posture (backend.requireNmIdentity): manual credential
  // gestures are refused for loopback records — only the OS-verified
  // native-messaging handoff may mint desktop credentials. The gating
  // UI never offers the gesture; this refusal backstops any other
  // caller of the capability.
  if (nmIdentityRequiredFor(input.url)) {
    return {
      ok: false,
      reason: 'error',
      message: 'Pairing codes are turned off for the desktop app — only verified pairing can grant it access.',
    };
  }
  return exchangePairingCode(input);
}
