/**
 * Boot-time wiring: the workbench page's workflow run host
 * (`workflow-page-run.ts`) — a workflow that holds a session runs IN this
 * page, beside the session it opens (the workflow runs plan, Laws — "The
 * run lives with its session"). A session a run opens is the host-neutral
 * MQTT adapter, its templates resolved from the scopes the workbench
 * shell publishes.
 *
 * Import AFTER `install-grpc-invoke-host` — this module re-installs the
 * bridge with the decorated instance. It registers `workflowPageRun` (the
 * shell publishes the scopes), `workflowSessionSteps` (every Refresh and
 * the Run view follow) and `workflowRunStop` (a Run reads Stop while a
 * run by hand goes), and ends a run's sessions as the page goes.
 *
 * A `listen` that runs its request's scripts runs them on this page's
 * sandbox under the run's tier; where the page has no sandbox (Firefox)
 * the run is refused before its first step. Every session of a run opens
 * at the run's one place: here over the page's own WebSocket, or over the
 * delegated socket of the backend the run names (the desktop app, the
 * workspace's server), an mqtt(s):// dial included.
 */

import { getHostBridge, setHostBridge } from '@openheaders/core/bridge';
import { registerCapability } from '@openheaders/core/capabilities';
import { createMqttRunSessionHost } from '@openheaders/oracle/live/mqtt-exec/run-session';
import { readLeafHeld } from '@openheaders/oracle/live/request-exec/leaf-hold';
import { delegatedMqttTransportLease, ownTransportLease } from '@openheaders/oracle/live/session-route/host';
import { createBrowserMqttTransport } from '@openheaders/oracle-host-browser/live/browser-mqtt-transport';
import { getWorkflowRunScope } from '@openheaders/ui/workbench/components/live/workflow-run-scope';
import { pageDelegatedSocketWireFor } from '@/host/delegated-socket-wire';
import { getPageRunScriptHost, setPageScriptScope } from '@/host/page-script-host';
import { injectedSessionHalves } from '@/host/page-session-halves';
import { createWorkflowRunBridge } from '@/host/workflow-page-run';

const baseBridge = getHostBridge();
if (baseBridge === null) {
  throw new Error('install-workflow-run-host: no host bridge installed — import after install-grpc-invoke-host.');
}

// Stateless — one stream per session.
const browserMqttTransport = createBrowserMqttTransport();
// The run's tier on the page's one script runtime; null on Firefox.
const runScriptHost = getPageRunScriptHost();

const { bridge, endOpenSessions } = createWorkflowRunBridge({
  base: baseBridge,
  getScope: getWorkflowRunScope,
  sessionsFor: (scope, environmentId, target) => {
    // A run whose place is another backend: that backend opens every stream, the session stays here.
    const mqtt =
      target === null
        ? ownTransportLease(browserMqttTransport)
        : delegatedMqttTransportLease(pageDelegatedSocketWireFor(target.backendId), scope.workspaceId);
    return createMqttRunSessionHost({
      // This realm pins none of the engine's workspaces: its scopes are handed in.
      workspaceId: null,
      environmentId,
      transport: mqtt.transport,
      executedOn: () => mqtt.executedOn(),
      findRequest: (uid) => scope.mqttRequests.find((request) => request.uid === uid) ?? null,
      sessionScope: async (request, stepCaptures) => {
        // The device's word on the leaf is this host's to read; the session's scope is built under it.
        const session = await scope.mqttSession(request, readLeafHeld, { environmentId, stepCaptures });
        // A hook's `oh.require` and credential refs answer against this session's scope, as a Connect's do.
        setPageScriptScope(session.scripts);
        return injectedSessionHalves(session);
      },
      resolveScriptHost: async () => runScriptHost,
    });
  },
  runsScripts: runScriptHost !== null,
  leafHeld: readLeafHeld,
});

setHostBridge(bridge);

// A session never outlives its run, and the run goes with this page.
window.addEventListener('pagehide', endOpenSessions);

registerCapability('workflowPageRun', () => true);
registerCapability('workflowSessionSteps', () => true);

// A run a person started is stopped from this page: the worker stops one
// it runs, this page one it holds.
registerCapability('workflowRunStop', () => true);
