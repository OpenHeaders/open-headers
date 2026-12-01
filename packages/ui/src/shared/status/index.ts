export type { DesktopCompanionState } from '@openheaders/core/execution-place';
export type { AddonsPillProps } from './AddonsPill';
export { AddonsPill } from './AddonsPill';
export type { DesktopCompanion } from './companion-rows';
export {
  BrowserHelperAliasRow,
  DesktopAppRow,
  DesktopConnectAction,
  DesktopDownloadAction,
  DesktopOpenAppAction,
  deriveDesktopCompanionState,
  desktopCompanionRunsRequests,
  ExtensionInstallAction,
  ExtensionsRow,
  readSyncPeers,
  useDesktopCompanion,
} from './companion-rows';
export { productStatusExtras, productStatusInlineActions } from './product-extras';
export type { StatusGroup, StatusPillDensity, StatusPillProps } from './StatusPill';
export { STATUS_DOCS_SECTION_ID, STATUS_TAG_STYLE, STATUS_TAG_WIDTH, StatusPill, SUBSYSTEM_GROUPS } from './StatusPill';
export type { ReportInput } from './store';
export {
  __resetForTests as __resetStatusForTests,
  clearStatus,
  getStatusSnapshot,
  report,
  subscribe,
} from './store';
export type { StatusEntry, StatusLevel, StatusListener, StatusSnapshot, StatusSubsystem } from './types';
export { SUBSYSTEM_LABELS, worstLevel } from './types';
