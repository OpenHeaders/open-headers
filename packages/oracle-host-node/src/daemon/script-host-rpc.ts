/**
 * `oh.*` host-RPC servicing — the node hosts' composition of the
 * host-neutral handler (`@openheaders/oracle/live/script-host/host-rpc`),
 * shared by the desktop main process and the standalone daemon: the
 * vault-ref OAuth refresh leg rides the node request transport (the
 * same seam every send rides, so the proxy and trust planes cover it)
 * and an ad-hoc `oh.sendRequest` draft goes through this host's own
 * workbench-Send route, sharing its transport, dispatcher cache and
 * cookie jars — as a send a SCRIPT asked for: whatever room the asking
 * script runs in, a script its send would run rides Safe. The send
 * stays on the asking run's ground: its frame names the workspace the
 * run stands in, never left to whichever one this host has active, and
 * its door names the person the run was started for and whether they
 * sit on another device. The draft rides
 * the route's run and not the channel's answer, so a send that failed
 * unexpectedly reaches the servicing as the accident it was, never as
 * a refusal's words.
 */

import { createScriptHostRequestHandler } from '@openheaders/oracle/live/script-host/host-rpc';
import { createNodeRequestTransport } from '../live/node-request-transport';
import { runExecuteRequestThroughDoor } from './execute-request-rpc';

export const handleScriptHostRequest = createScriptHostRequestHandler({
  refreshTransport: createNodeRequestTransport(),
  sendRequest: (draft, ground) =>
    runExecuteRequestThroughDoor(ground === null ? { draft } : { draft, workspaceId: ground.workspaceId }, {
      asker: 'script',
      actsFor: ground?.actsFor ?? null,
      ...(ground?.offDevice === true ? { offDevice: true } : {}),
    }),
});
