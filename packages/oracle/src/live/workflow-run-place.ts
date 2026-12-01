/**
 * Where a workflow's run opens its connections on this host — "Run
 * workflow on" answered outside a page, for the runs nobody's editor is
 * open for (a scheduled fire, an agent's call, a press that reaches the
 * engine). It gathers the device's place facts from the readers the
 * engine already keeps warm — the backend records and their wires, the
 * Org bindings, the workspace's Org — reads the workflow's pick saved on
 * this device, and hands both to core's one reader
 * (`resolveWorkflowPlaceFromFacts`): the resolution, the target's
 * explicit backend id, the roster.
 *
 * What only the host knows comes in with it: the surface it is, what its
 * sends honour (no page registers a marker for a runner), the two
 * Settings rows as that host reads them, and the presence probe where
 * the host has one. The run stays on this host; the answer names the
 * place every step's connection opens at, and a place that is not ready
 * is named as such, never replaced.
 */

import { desktopAppRecord, getBackends, type Host } from '@openheaders/core/backends';
import type { NmHostPresenceVerdict } from '@openheaders/core/capabilities';
import {
  deriveDesktopCompanionState,
  deriveWorkspaceServer,
  type ExecutionPlaceMarkers,
  type ExecutionPlacePreference,
  type ResolvedExecutionPlace,
  resolveExecutionPlacePreference,
  resolveWorkflowPlaceFromFacts,
  workflowStepNeeds,
} from '@openheaders/core/execution-place';
import { getIdentitySnapshot, getOrgBackendBindings, isPinnedBackendId } from '@openheaders/core/identity';
import type { LiveWorkflow } from '@openheaders/core/types';
import { readExecutionPlace } from '@openheaders/core/utils';
import { hostStorage, wsKeys } from '../storage';
import { getBackendSyncStatusSnapshot } from '../sync/client/sync-status-aggregate';
import { snapshotMqttRequestPostStates } from '../sync/service';
import { getWorkspace } from '../workspace/extension-workspace-store';

/** Settings › API Requests, the two rows that govern a place on this device. */
export interface WorkflowRunPlaceSettings {
  /** What a workflow with no pick of its own follows. */
  executionPlace: ExecutionPlacePreference;
  /** This device's consent for a server place; false keeps every step off any server. */
  allowServerExecution: boolean;
}

export interface WorkflowRunPlaceHost {
  host: Host;
  /** What this runner's sends honour. */
  markers: ExecutionPlaceMarkers;
  readSettings(): Promise<WorkflowRunPlaceSettings>;
  /**
   * "Was the desktop app ever installed here" — asked only while no
   * record of it answers. The plane that probes is the plane that
   * launches, so a host that hands this in can open the app it finds.
   */
  desktopPresence?: () => Promise<NmHostPresenceVerdict>;
}

const NOT_PRESENT: NmHostPresenceVerdict = { present: false, anchored: false };

export async function resolveWorkflowRunPlace(
  runner: WorkflowRunPlaceHost,
  workspaceId: string,
  workflow: Pick<LiveWorkflow, 'uid' | 'steps'>,
): Promise<ResolvedExecutionPlace> {
  const { host, markers, desktopPresence } = runner;
  const [settings, places] = await Promise.all([
    runner.readSettings(),
    hostStorage.get(wsKeys(workspaceId).executionPlaces),
  ]);
  const backends = getBackends();
  const slots = getBackendSyncStatusSnapshot();
  const desktopApp = desktopAppRecord(host, backends);
  const presence = desktopApp === undefined ? ((await desktopPresence?.()) ?? NOT_PRESENT) : null;
  const needs = workflowStepNeeds(
    workflow,
    (requestUid) =>
      snapshotMqttRequestPostStates(workspaceId).find((state) => state.mqttRequest.uid === requestUid)?.mqttRequest.url,
  );
  return resolveWorkflowPlaceFromFacts(
    {
      markers,
      desktopApp: deriveDesktopCompanionState(host, backends, slots, presence === null ? null : presence.present),
      desktopAppLaunchable: desktopPresence !== undefined && (presence === null || presence.anchored),
      desktopAppBackendId: desktopApp?.id ?? null,
      server: deriveWorkspaceServer(
        host,
        getWorkspace(workspaceId)?.orgId ?? null,
        getIdentitySnapshot(),
        getOrgBackendBindings(),
        backends,
        slots,
        isPinnedBackendId,
      ),
      serverAllowed: settings.allowServerExecution,
    },
    {
      needs,
      preference: resolveExecutionPlacePreference(readExecutionPlace(places, workflow.uid), settings.executionPlace),
    },
  );
}
