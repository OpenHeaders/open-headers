/**
 * Web host script runtime — the served tab's composition root (the
 * Execution Place plan, Phase W: the tab is a context, so its scripts
 * run HERE). Registers ONE capability, Safe mode, into the host-neutral
 * registry every send and session host resolves through
 * (`@openheaders/oracle/live/script-host/capability`): the same oracle
 * broker the node hosts run, over the shared sandbox iframe transport
 * (`@openheaders/oracle-host-browser`) mounting the self-contained
 * sandbox document the build bundled (`virtual:openheaders-script-
 * sandbox`, core's shape) as the frame's `srcdoc` — a unique opaque
 * origin, `'unsafe-eval'` for the user scripts it compiles, no network
 * of its own and none needed, so an offline tab runs its scripts as an
 * online one does — with the `oh.*` servicing every
 * mirror-backed host shares (`host-rpc.ts`) over the tab's seam: the
 * vault-ref OAuth refresh leg rides the tab's delegating HTTP leg
 * toward the serving daemon, and an ad-hoc `oh.sendRequest` draft
 * goes through the tab's own Send route — the shared request route
 * over the tab's seam, built as the door a script asks through — so
 * it delegates the socket exactly as a workbench Send does and cannot
 * recurse (the draft carries no scripts). It rides the route's run and
 * not the channel's answer: a send that failed unexpectedly reaches the
 * servicing as the accident it was, never as a refusal's words.
 *
 * A browser tab never runs Developer mode: there is no full-Node
 * runtime to register and no chooser for it. The anonymous public
 * viewer (session-less, wire-less, read-only) registers nothing.
 * Import order: after `install-capabilities` — the boot's install
 * modules load at import time; the iframe mounts lazily on the first
 * script run, never at boot.
 */

import scriptSandboxDocument from 'virtual:openheaders-script-sandbox';
import type { RequestTransport } from '@openheaders/oracle/live/request-exec/transport';
import { runExecuteRequest } from '@openheaders/oracle/live/request-route/route';
import { createScriptBroker } from '@openheaders/oracle/live/script-host/broker';
import { setHostScriptCapabilities } from '@openheaders/oracle/live/script-host/capability';
import { createScriptHostRequestHandler } from '@openheaders/oracle/live/script-host/host-rpc';
import { peekActiveWorkspaceId } from '@openheaders/oracle/workspace/extension-workspace-store';
import { createIframeSandboxTransport } from '@openheaders/oracle-host-browser/live/iframe-sandbox-transport';
import { isPublicView } from './public-view';
import { webRequestRouteHost, webRequestRouteHostAs } from './tab-requests-rpc';

/** The refresh leg keyed by the workspace active at the moment the
 *  script runs — the delegating transport the tab's sends ride. */
const tabRefreshTransport: RequestTransport = {
  send: async (request) => {
    const workspaceId = peekActiveWorkspaceId();
    if (workspaceId === null) throw new Error('No active workspace');
    return webRequestRouteHost.transportFor(undefined, workspaceId).send(request);
  },
};

if (!isPublicView()) {
  const scriptSendRouteHost = webRequestRouteHostAs('script');
  const broker = createScriptBroker({
    createTransport: createIframeSandboxTransport({ srcdoc: scriptSandboxDocument }),
    handleHostRequest: createScriptHostRequestHandler({
      refreshTransport: tabRefreshTransport,
      sendRequest: (draft) => runExecuteRequest({ draft }, scriptSendRouteHost),
    }),
  });
  setHostScriptCapabilities({
    safe: {
      mode: 'safe',
      runScript: (opts) => broker.runScript(opts),
      endSession: (sessionId) => broker.endSession(sessionId),
    },
  });
}
