/**
 * The workflow route's host seam — what a host that runs a workflow in
 * the realm of its stores contributes to the ONE host-neutral runner and
 * its doors in this directory: where a run's connections open, where a
 * `call` step's exchange goes out, and where a `listen` step's byte
 * stream opens. The route owns everything else — the check before the
 * run, the adapter, the session host, the commit — so the node hosts and
 * the served web tab run a workflow through one code path (the workflow
 * runs plan, Decisions log, S13).
 *
 * A run has ONE place, read once before its first step: a host that
 * reads a workflow's place answers it, and the route hands both
 * transport questions the place's target — the backend the connections
 * open on, or none for the host's own. A host with one place by
 * construction answers no place: a headless server hands its own two
 * transports, the web tab the delegating ones toward its serving daemon.
 */

import type { ExecutionPlaceTarget } from '@openheaders/core/bridge';
import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import type { LiveWorkflow } from '@openheaders/core/types';
import type { MqttByteTransport } from '../mqtt-exec/transport';
import type { RequestTransport } from '../request-exec/transport';
import type { SessionTransportLease } from '../session-route/host';

export interface WorkflowRouteHost {
  /** Where this run's connections open. Absent = the host has one place by construction. */
  runPlaceFor?(workspaceId: string, workflow: LiveWorkflow): Promise<WorkflowRunPlace>;
  /**
   * The transport every `call` step of a run in this workspace sends
   * over, its OAuth renewal included; `target` is the run's place on
   * another backend, absent for the host's own.
   */
  requestTransportFor(workspaceId: string, target?: ExecutionPlaceTarget): RequestTransport;
  /**
   * The byte-stream transport a `listen` step's MQTT session opens over
   * — the same inputs — leased with the stamp of who answered its open,
   * as a request's own Connect leases it.
   */
  mqttTransportFor(workspaceId: string, target?: ExecutionPlaceTarget): SessionTransportLease<MqttByteTransport>;
}
