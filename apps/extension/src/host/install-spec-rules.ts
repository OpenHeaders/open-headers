/**
 * Boot-time wiring: how this page stands to a spec's rules. Where the
 * manifest serves the rules' room as a sandboxed page (Chrome and Edge)
 * the page installs the rules' runner over a hidden frame of that room;
 * where it serves none (Firefox and Safari) the page declares that the
 * rules run elsewhere, and the strip under a spec's text says so.
 *
 * The frame is mounted by the first text to check, never at boot.
 */

import { registerCapability } from '@openheaders/core/capabilities';
import { createRulesFrameClient } from '@openheaders/oracle-host-browser/spec-rules/rules-frame-client';
import { installSpecRulesHost } from '@openheaders/spec-rules/host';
import { manifestNamesRulesRoom, RULES_ROOM_PAGE } from '@/spec-rules/rules-room-page';
import { getBrowserAPI } from '@/types/browser';

/** How long a text's run may go unanswered before the rules are given up
 *  on it. Measured in the built extension: a text of 5000 operations
 *  (2.9 MB) is answered in 2.5 s, the first text of a room in 0.2 s. */
export const RULES_GIVE_UP_AFTER_MS = 10_000;

/** How long the room's frame stays with no text to check. */
export const RULES_ROOM_IDLE_CLOSE_MS = 120_000;

const { runtime } = getBrowserAPI();

if (manifestNamesRulesRoom(runtime.getManifest())) {
  installSpecRulesHost(
    createRulesFrameClient({
      source: { src: runtime.getURL(RULES_ROOM_PAGE) },
      giveUpAfterMs: RULES_GIVE_UP_AFTER_MS,
      idleCloseMs: RULES_ROOM_IDLE_CLOSE_MS,
    }),
  );
} else {
  registerCapability('specRulesElsewhere', () => true);
}
