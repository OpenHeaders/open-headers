/**
 * Node-host live-workflow chain runner — the host-neutral runner
 * (`@openheaders/oracle/live/workflow-route/run`) over this host's two
 * transports.
 *
 * Boundaries:
 *   - The scheduler (`./live-refresh-scheduler`) owns WHEN to fire.
 *   - The workflow route owns the run: the check before the first step,
 *     the resolve→execute core, and the commit of the outcome to the
 *     live cache. The served web tab runs the same code over its
 *     delegating transports.
 *   - This module owns what is the node host's alone: the Node request
 *     transport every `call` step sends over, and the Node byte
 *     transport a `listen` step's MQTT session opens over.
 *
 * A node host that reads a workflow's place installs it here once
 * (`./workflow-run-places`, the desktop app): a run then asks its place
 * before its first step, and a place on another backend hands every step
 * that backend's transports. A host that installs none — a headless
 * server — has one place and runs every step over its own.
 *
 * Every run feeds its step events to the host's surfaces — a cadence
 * fire, an agent's call, a person's press alike (the workflow runs plan,
 * The Run view).
 */

import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import type { LiveWorkflow } from '@openheaders/core/types';
import type { MqttByteTransport } from '@openheaders/oracle/live/mqtt-exec/transport';
import type { RequestTransport } from '@openheaders/oracle/live/request-exec/transport';
import { ownTransportLease, type SessionTransportLease } from '@openheaders/oracle/live/session-route/host';
import type { WorkflowRouteHost } from '@openheaders/oracle/live/workflow-route/host';
import {
  runRegisteredWorkflowRefresh as runRegisteredWorkflowRefreshOver,
  runStoppableWorkflowRefresh as runStoppableWorkflowRefreshOver,
  runWorkflowRefresh as runWorkflowRefreshOver,
  type WorkflowRefreshArgs,
  type WorkflowRefreshResult,
  type WorkflowRefreshStopped,
} from '@openheaders/oracle/live/workflow-route/run';
import { createNodeMqttTransport } from '../../live/node-mqtt-transport';
import { createNodeRequestTransport } from '../../live/node-request-transport';

export type { WorkflowRefreshArgs, WorkflowRefreshResult };

/** One Node transport for the whole process — stateless, so a singleton
 *  avoids rebuilding the `fetch` wrapper on every step fetch. */
const nodeTransport = createNodeRequestTransport();
/** Stateless too — it opens one socket per session. */
const nodeMqttTransport = createNodeMqttTransport();

/** A workflow's place as this host reads it, and the transports toward a place on another backend. */
export interface WorkflowRunPlaces {
  placeFor(workspaceId: string, workflow: LiveWorkflow): Promise<WorkflowRunPlace>;
  requestTransportAt(backendId: string, workspaceId: string): RequestTransport;
  mqttTransportAt(backendId: string, workspaceId: string): SessionTransportLease<MqttByteTransport>;
}

const ownWorkflowRouteHost: WorkflowRouteHost = {
  requestTransportFor: () => nodeTransport,
  mqttTransportFor: () => ownTransportLease(nodeMqttTransport),
};

let workflowRouteHost = ownWorkflowRouteHost;

/** Install (or clear, with `null`) how this host reads a workflow's place; a host with one place never calls. */
export function setWorkflowRunPlaces(places: WorkflowRunPlaces | null): void {
  workflowRouteHost =
    places === null
      ? ownWorkflowRouteHost
      : {
          runPlaceFor: (workspaceId, workflow) => places.placeFor(workspaceId, workflow),
          requestTransportFor: (workspaceId, target) =>
            target === undefined ? nodeTransport : places.requestTransportAt(target.backendId, workspaceId),
          mqttTransportFor: (workspaceId, target) =>
            target === undefined
              ? ownTransportLease(nodeMqttTransport)
              : places.mqttTransportAt(target.backendId, workspaceId),
        };
}

/** Where a run of this workflow opens its connections, as this host reads it; `undefined` on a host with one place. */
export async function workflowRunPlaceFor(
  workspaceId: string,
  workflow: LiveWorkflow,
): Promise<WorkflowRunPlace | undefined> {
  return workflowRouteHost.runPlaceFor?.(workspaceId, workflow);
}

/** Run a workflow once at its place and commit the outcome to the live cache. */
export function runWorkflowRefresh(args: WorkflowRefreshArgs): Promise<WorkflowRefreshResult> {
  return runWorkflowRefreshOver(args, workflowRouteHost);
}

/** The same run for a person's press: `stop` ends it, and a stopped run commits nothing. */
export function runStoppableWorkflowRefresh(
  args: WorkflowRefreshArgs,
  stop: AbortSignal,
): Promise<WorkflowRefreshResult | WorkflowRefreshStopped> {
  return runStoppableWorkflowRefreshOver(args, workflowRouteHost, stop);
}

/** The same run for a schedule's fire and an agent's call: a person stops it by its id from the page that sees it. */
export function runRegisteredWorkflowRefresh(
  args: WorkflowRefreshArgs,
): Promise<WorkflowRefreshResult | WorkflowRefreshStopped> {
  return runRegisteredWorkflowRefreshOver(args, workflowRouteHost);
}
