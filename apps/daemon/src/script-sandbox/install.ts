/**
 * A server's script room — composition root.
 *
 * A server registers NO script room, on every distribution. The room a
 * server run from Node had — a fork under Node's permission switch —
 * kept a script off the disk and off new processes and off nothing
 * else: Node itself, the network the server sits in and the server's
 * own process stayed within its reach, and a weaker room must not ship
 * under the Safe label. So a send, a suite and a workflow step on a
 * server run without their scripts and the host says so, as the
 * single-file build and the Docker image always have.
 *
 * The fork (`fork-transport.ts`) and its runner bundle stay in the
 * tree, wired to nothing. The room that takes their place registers
 * here, and this function's answer is what the server disposes at
 * shutdown.
 */

import { hostLogger as logger } from '@openheaders/core/logger';

const SCOPE = 'script-runtime';

export interface ScriptRuntimeHandle {
  dispose(): void;
}

export function installScriptRuntime(): ScriptRuntimeHandle | null {
  logger.info(SCOPE, 'no script room on a server — scripts stay off');
  return null;
}
