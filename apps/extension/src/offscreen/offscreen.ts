/**
 * Offscreen document — where the service worker's sends run their
 * scripts, and their certificate-exception retries.
 *
 * The SW can mount no frame and start no worker that compiles the
 * engine a script runs in, so the rooms of a send's scripts are held
 * here: this document mounts the sandbox page (declared in
 * `manifest.sandbox.pages`, a unique opaque origin) as a hidden frame,
 * and every run gets a worker of its own inside it
 * (`@openheaders/script-room`). Which thread a run gets, and the end
 * that stands behind every run's deadline, are decided on this side of
 * the frame; the frame does as it is told.
 *
 * Nothing of a workspace is here. Each `oh.*` call of a run is asked of
 * the SW, which answers behind its ledger; a call it could not answer
 * is no answer at all, and the script reads the room's one sentence. A
 * fault on the host's side of a room's wall is told to the SW, for its
 * log.
 *
 * Lifecycle: created on demand by `offscreen-host.ts` in the SW and
 * closed after an idle timer, which ends every worker with it.
 *
 * Message tags on the `chrome.runtime` boundary (`@/shared/script-rooms-wire`):
 *   • `{ target: 'offscreen', type: 'script.run', ... }` —
 *     SW asks us to run a script.
 *   • `{ target: 'offscreen', type: 'wire.fetch', ... }` —
 *     SW asks us to run a wire fetch in this document context (the
 *     certificate-exception retry — see shared/wire-fetch).
 *   • `{ target: 'background', type: 'script.host-request', ... }` —
 *     a run asked for an `oh.*` operation the SW answers.
 *   • `{ target: 'background', type: 'script.fault', ... }` —
 *     a fault on the host's side of a room's wall, for the SW's log.
 *
 * The `target` field is the discriminator so the SW's general message
 * handler can ignore our traffic (and vice versa).
 */

import type { HttpScriptExecution, ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import { roomFrameLink } from '@openheaders/oracle-host-browser/live/room-frame-link';
import { frameThreads, runsAtOnce } from '@openheaders/script-room/browser/frame-threads';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { threadedRuns } from '@openheaders/script-room/threaded-runs';
import { isAnsweredCall, type RoomCallMessage, type RoomFaultMessage } from '@/shared/script-rooms-wire';
import { executeWirePlan } from '@/shared/wire-fetch/execute-plan';
import type { WirePlan } from '@/shared/wire-fetch/plan';
import { SCRIPT_SANDBOX_PAGE } from './script-sandbox-page';

/** One `oh.*` call of a run, asked of the SW. A call it gave no answer throws, and none of its words cross. */
async function askWorker(request: ScriptHostRequest): Promise<ScriptHostResponse> {
  const call: RoomCallMessage = { target: 'background', type: 'script.host-request', request };
  const answer: unknown = await chrome.runtime.sendMessage(call);
  if (!isAnsweredCall(answer)) throw new Error('the service worker gave the call no answer');
  return answer.response;
}

function tellWorkerOfFault(detail: string): void {
  const fault: RoomFaultMessage = { target: 'background', type: 'script.fault', detail };
  // Nothing answers it, and a worker that is not there has no log to tell.
  chrome.runtime.sendMessage(fault).catch(() => {});
}

const runs = threadedRuns(
  { answer: askWorker, limits: ROOM_LIMITS, noteFault: tellWorkerOfFault },
  frameThreads(roomFrameLink({ src: chrome.runtime.getURL(SCRIPT_SANDBOX_PAGE) })),
  runsAtOnce(),
);

// SW → offscreen messages.
chrome.runtime.onMessage.addListener(
  (message: unknown, _sender: chrome.runtime.MessageSender, sendResponse: (response?: unknown) => void) => {
    const msg = message as {
      target?: string;
      type?: string;
      request?: HttpScriptExecution;
      plan?: WirePlan;
    } | null;
    if (!msg || msg.target !== 'offscreen') return;

    if (msg.type === 'script.run' && msg.request) {
      // A room rejects no run: whatever happened in one is a result.
      void runs.oneShot(msg.request).then(sendResponse);
      return true; // async reply
    }

    if (msg.type === 'wire.fetch' && msg.plan) {
      // Certificate-retry wire fetch — runs in THIS document context
      // (not the sandbox iframe) because the whole point is the page
      // context: Chromium honors user-accepted certificate exceptions
      // for document-associated requests only, never for SW fetches.
      // See shared/wire-fetch/execute-plan.ts.
      void executeWirePlan(msg.plan).then(sendResponse);
      return true; // async reply
    }

    return undefined;
  },
);
