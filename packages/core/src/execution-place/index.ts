/**
 * `@openheaders/core/execution-place` — the one reader that says where a
 * request, a mock or a workflow would run on this device, why, and what
 * to do about it. Pure over the device's facts, so a page, a worker and
 * a main process read a place by the same rule.
 */

export { deriveDesktopCompanionState } from './desktop-companion-state';
export {
  type ExecutionPlaceFacts,
  type ExecutionPlaceRequest,
  type MockStartPlace,
  mockStartPlacesFromFacts,
  type ResolvedExecutionPlace,
  type RunPlaceFacts,
  resolveExecutionPlaceFromFacts,
  resolveWorkflowPlaceFromFacts,
  resolveWorkflowRunPlaceFromFacts,
  type WorkflowPlaceRequest,
  type WorkflowRunPlace,
} from './execution-place-facts';
export {
  ALLOW_SERVER_EXECUTION_SETTING,
  EXECUTION_PLACE_SETTING,
  type PlaceSettings,
  placeSettingsOf,
} from './place-settings';
export {
  type DesktopCompanionState,
  type ExecutionPlaceCta,
  type ExecutionPlaceInput,
  type ExecutionPlaceMarkers,
  type ExecutionPlacePreference,
  type ExecutionPlaceReason,
  type ExecutionPlaceResolution,
  type ExecutionPlaceRole,
  type ExecutionPlaceRosterReason,
  type ExecutionPlaceRosterRow,
  type ExecutionPlaceState,
  type ExecutionRequestKind,
  executionPlaceChoices,
  executionPlaceRosterRoles,
  isSessionKind,
  type MqttTransport,
  mqttTransportOf,
  type PageSessionKnob,
  resolveExecutionPlace,
  resolveExecutionPlaceRoster,
  type WorkspaceServerState,
} from './resolve-execution-place';
export { resolveExecutionPlacePreference } from './resolve-preference';
export {
  resolveWorkflowExecutionPlace,
  resolveWorkflowExecutionPlaceRoster,
  type WorkflowPlaceInput,
  type WorkflowStepNeed,
  workflowStepNeeds,
} from './resolve-workflow-place';
export { workflowRunPlaceFault } from './workflow-run-place-fault';
export { deriveWorkspaceServer, type WorkspaceServer } from './workspace-server';
