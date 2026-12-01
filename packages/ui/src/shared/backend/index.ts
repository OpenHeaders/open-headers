export type { BackendPlace } from '@openheaders/core/backends';
export { backendAddressText, backendPlace, desktopAppRecord, urlHost } from '@openheaders/core/backends';
export type {
  AddressCheck,
  AddressCheckInput,
  LiveConnectionRefusal,
  ServerSignInMethod,
} from './address-check';
export { checkBackendAddress, liveConnectionRefusal } from './address-check';
export {
  ensureBackendsHydrated,
  primaryBackendUrl,
  useBackends,
  usePrimaryBackend,
  usePrimaryBackendUrl,
} from './backend-registry';
export type { GateMode, MetaJsonFetch, OidcMeta, SetupMeta } from './gate-mode';
export {
  gateModeOf,
  OIDC_META_PATH,
  PASSWORD_META_PATH,
  parseOidcMeta,
  parsePasswordMeta,
  parseSetupMeta,
  resolveGateMode,
  SETUP_META_PATH,
} from './gate-mode';
export type { OrgSyncAnnotation, OrgSyncAnnotationKind } from './org-sync-annotation';
export {
  deriveOrgSyncAnnotation,
  orgStateText,
  orgSyncAnnotationText,
  orphanedOrgAnnotation,
  useOrgSyncAnnotations,
} from './org-sync-annotation';
export type {
  ProbeConnectionResult,
  ProbeFailure,
  ProbeFailureReason,
  ProbeOptions,
} from './probe-connection';
export { probeBackendConnection } from './probe-connection';
export type { PublishTarget } from './publish-targets';
export { derivePublishTargets, usePublishTargets } from './publish-targets';
