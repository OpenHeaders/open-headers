/**
 * Daemon boot spine — public surface of the host-neutral back-end core.
 *
 * Hosts (desktop main, standalone daemon shell) import `bootDaemonSpine`
 * and inject their host-specific edges through {@link DaemonSpineConfig};
 * everything below it (bind supervisor, forwarder, activity/observability
 * installers, live runner) is spine-internal wiring.
 */

export type { DaemonAuditForwardingConfig } from './audit-forwarder';
export type { DaemonBindState } from './bind-supervisor';
export { bootDaemonSpine, type DaemonSpineConfig, type DaemonSpineHandle } from './boot-spine';
export { registerPeerRpcPlane } from './compose-peer-rpc';
export { handleDeviceTrustRpc, isDeviceTrustRpc } from './device-trust-rpc';
export { type SeedDeviceTrustPostureOptions, seedDeviceTrustPosture } from './device-trust-seed';
export { type ExecuteRequestRpcResult, handleExecuteRequestRpc } from './execute-request-rpc';
export { detectNodeHostOs } from './host-os';
export { installWorkflowRunPlaces, type WorkflowRunPlaceHost } from './live/workflow-run-places';
export type { DaemonMetrics } from './metrics';
export type {
  DaemonOidcConfig,
  OidcClaimMappingRule,
  OidcClaimMappings,
  OidcDefaultGrant,
} from './oidc/oidc-config';
export { OIDC_DEFAULT_WORKSPACE_SENTINEL } from './oidc/oidc-config';
export { notifyPeerConnected, type PeerUsageObserver, setPeerUsageObserver } from './peer-usage-observer';
export {
  createScriptBroker,
  type RunScriptOptions,
  type SandboxTransport,
  type ScriptBroker,
  type ScriptBrokerDeps,
  type ScriptHostRequestHandler,
} from './script-broker';
export {
  type HostScriptCapabilities,
  type HostScriptCapability,
  type HostScriptRunOptions,
  setHostScriptCapabilities,
} from './script-capability';
export { handleScriptHostRequest } from './script-host-rpc';
export {
  createRoomScriptRuns,
  type RoomAnswerer,
  type RoomRuns,
  type RoomScriptRuns,
  type RoomScriptRunsDeps,
} from './script-room-runs';
export type { SpineStatusReport, SpineStatusReporter, SpineStatusStore } from './status-seam';
export {
  DEFAULT_NODE_SYSTEM_PROXY_SETTINGS,
  type InstallNodeSystemProxyOptions,
  installNodeSystemProxy,
  type NodeSystemProxyStore,
} from './system-proxy-install';
