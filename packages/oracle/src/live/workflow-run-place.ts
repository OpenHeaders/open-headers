/**
 * Where a workflow's run opens its connections on this host — "Run
 * workflow on" answered outside a page, for the runs nobody's editor is
 * open for (a scheduled fire, an agent's call, a press that reaches the
 * engine). It gathers the device's place facts from the readers the
 * engine already keeps warm — the backend records and their wires, the
 * Org bindings, the workspace's Org, the acts the person holds on the
 * workspace — reads the workflow's pick saved on this device, and hands
 * both to core's one reader
 * (`resolveWorkflowRunPlaceFromFacts`).
 *
 * The answer is a run's: the place, ready or not, why, and the target's
 * explicit backend id. Whether the desktop app is installed or could be
 * opened is a page's question — here the app is a place while its wire
 * is up and not connected otherwise.
 *
 * What only the host knows comes in with it: the surface it is, what its
 * sends honour, and the two Settings rows as that host reads them. The
 * run stays on this host, and a place that is not ready is named as
 * such, never replaced.
 */

import { desktopAppRecord, getBackends, type Host } from '@openheaders/core/backends';
import {
  deriveDesktopCompanionState,
  deriveWorkspaceServer,
  type ExecutionPlaceMarkers,
  type PlaceSettings,
  placeSettingsOf,
  resolveExecutionPlacePreference,
  resolveWorkflowRunPlaceFromFacts,
  type WorkflowRunPlace,
  workflowStepNeeds,
} from '@openheaders/core/execution-place';
import { getIdentitySnapshot, getOrgBackendBindings, hasAct, isPinnedBackendId } from '@openheaders/core/identity';
import type { LiveWorkflow } from '@openheaders/core/types';
import { readExecutionPlace } from '@openheaders/core/utils';
import { hostStorage, OH, wsKeys } from '../storage';
import { getBackendSyncStatusSnapshot } from '../sync/client/sync-status-aggregate';
import { snapshotMqttRequestPostStates } from '../sync/service';
import { getWorkspace } from '../workspace/extension-workspace-store';

export interface WorkflowRunPlaceHost {
  host: Host;
  /** What this runner's sends honour. */
  markers: ExecutionPlaceMarkers;
  /** Settings › API Requests, the two rows that govern a place, as this host reads its settings. */
  readSettings(): Promise<PlaceSettings>;
}

/** The two rows off the stored user-settings record — a host that runs no settings store reads them here. */
export async function readStoredPlaceSettings(): Promise<PlaceSettings> {
  return placeSettingsOf(await hostStorage.get(OH.settingsUser));
}

export async function resolveWorkflowRunPlace(
  runner: WorkflowRunPlaceHost,
  workspaceId: string,
  workflow: Pick<LiveWorkflow, 'uid' | 'steps'>,
): Promise<WorkflowRunPlace> {
  const { host, markers } = runner;
  const [settings, places] = await Promise.all([
    runner.readSettings(),
    hostStorage.get(wsKeys(workspaceId).executionPlaces),
  ]);
  const backends = getBackends();
  const slots = getBackendSyncStatusSnapshot();
  const identity = getIdentitySnapshot();
  const needs = workflowStepNeeds(
    workflow,
    (requestUid) =>
      snapshotMqttRequestPostStates(workspaceId).find((state) => state.mqttRequest.uid === requestUid)?.mqttRequest.url,
  );
  return resolveWorkflowRunPlaceFromFacts(
    {
      markers,
      desktopApp: deriveDesktopCompanionState(host, backends, slots, null),
      desktopAppBackendId: desktopAppRecord(host, backends)?.id ?? null,
      server: deriveWorkspaceServer(
        host,
        getWorkspace(workspaceId)?.orgId ?? null,
        identity,
        getOrgBackendBindings(),
        backends,
        slots,
        isPinnedBackendId,
      ),
      serverAllowed: settings.allowServerExecution,
      serverSendOffered: hasAct(identity, 'request:run', { workspaceId }).allow,
    },
    {
      needs,
      preference: resolveExecutionPlacePreference(readExecutionPlace(places, workflow.uid), settings.executionPlace),
    },
  );
}
