/**
 * A workflow's place on a node host that has more than one — the desktop
 * app, whose main process joins servers as a client. The host hands in
 * what only it knows (the surface it is, what its sends honour, how it
 * reads the two Settings rows); this module binds the engine's reader of
 * a run's place to the two seams a person's Send and Connect already
 * ride toward an explicit backend id, and installs the three on the
 * chain runner. The run stays on this host and keeps its cookie jar;
 * only the connections open at the place.
 *
 * A headless server never calls: it holds no client toward another
 * backend and nothing saves a pick there.
 */

import { resolveWorkflowRunPlace, type WorkflowRunPlaceHost } from '@openheaders/oracle/live/workflow-run-place';
import { createNodeRequestRouteHost } from '../execute-request-rpc';
import { createNodeSessionRouteHost } from '../session-route-host';
import { setWorkflowRunPlaces } from './chain-runner';

export type { WorkflowRunPlaceHost };

export function installWorkflowRunPlaces(runner: WorkflowRunPlaceHost): void {
  const requests = createNodeRequestRouteHost();
  const sessions = createNodeSessionRouteHost();
  setWorkflowRunPlaces({
    placeFor: (workspaceId, workflow) => resolveWorkflowRunPlace(runner, workspaceId, workflow),
    requestTransportAt: (backendId, workspaceId) => requests.transportFor(backendId, workspaceId),
    mqttTransportAt: (backendId, workspaceId) => sessions.mqttTransportFor(backendId, workspaceId).transport,
  });
}
