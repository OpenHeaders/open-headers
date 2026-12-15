/**
 * `DaemonClientFacts` — what a client last said of itself while
 * presenting a `DaemonAuthToken`: the kind of client, its version, the
 * browser and operating system it runs on, the machine's name. Display
 * only — the admin's device list draws them. Never an identity proof,
 * and nothing gates on them: a client says them, the token proves it.
 */

import * as v from 'valibot';

import { BROWSER_KINDS, PLATFORM_KINDS } from '../utils/host-detect';

/**
 * The HELLO roles, plus `agent` — a client that is none of ours and
 * names itself over the MCP surface.
 */
export const DAEMON_CLIENT_KINDS = ['extension', 'desktop', 'web', 'cli', 'daemon', 'agent'] as const;

export const DaemonClientFactsSchema = v.object({
  kind: v.picklist(DAEMON_CLIENT_KINDS),
  /** An agent's own name for itself; absent on our own clients, which `kind` names. */
  name: v.optional(v.string()),
  version: v.optional(v.string()),
  browser: v.optional(v.picklist(BROWSER_KINDS)),
  /** The operating system's family — no version. */
  platform: v.optional(v.picklist(PLATFORM_KINDS)),
  /** The machine's own name, where the client has one to say. */
  deviceName: v.optional(v.string()),
  /** ms-since-epoch of the request that said them. */
  saidAt: v.pipe(v.number(), v.integer()),
});
