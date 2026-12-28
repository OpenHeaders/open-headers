/**
 * `@openheaders/core/backends` — the back-end connection registry
 * (the multi-backend plan). Persisted list under `OH.backends`, mirrored
 * in memory for synchronous reads by connection modules and UI alike.
 */

export { applyBackendActsMessage, clearBackendActs } from './acts';
export type { BackendPlace } from './backend-place';
export { backendAddressText, backendPlace, desktopAppRecord, urlHost } from './backend-place';
export {
  dismissBackendIdentityChange,
  type RecordBackendIdentityChangeInput,
  recordBackendIdentityChange,
  resolvePendingBackendIdentityChange,
} from './identity-changes';
export {
  type BackendMockAddresses,
  backendTakesMocks,
  resetBackendMockAddresses,
  setBackendMocksAddress,
} from './mock-addresses';
export {
  type BackendMockPlaces,
  backendRunsMocks,
  resetBackendMockPlaces,
  setBackendRunsMocks,
} from './mock-places';
export {
  clearBackendOrgConflict,
  pruneBackendOrgConflictsForBackend,
  type RecordBackendOrgConflictInput,
  recordBackendOrgConflict,
} from './org-conflicts';
export { type BackendPublicCopies, setBackendServesPublicCopies } from './public-copies';
export { resetBackendReach, setBackendReach, widestBackendReach } from './reach';
export {
  __clearBackendsForTests,
  type BackendConnectionPatch,
  type CreateBackendInput,
  createBackend,
  getBackend,
  getBackends,
  getPrimaryBackend,
  isDesktopAppBackendUrl,
  isLoopbackBackendUrl,
  refreshBackendsFromHostStorage,
  removeBackend,
  subscribeBackends,
  updateBackend,
  updatePrimaryBackend,
  watchBackendsInHostStorage,
} from './registry';
export { type Host, viewerHostKind } from './viewer-host';
