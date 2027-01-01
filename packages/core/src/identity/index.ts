/**
 * `@openheaders/core/identity` — host-neutral helpers for the synthetic
 * identity bootstrap path (the unified-oracle model §5).
 *
 * Three layers stack here:
 *
 *   1. `derive-uuid` — pure cryptographic primitive: deterministic UUIDv7
 *      from a seed string. Underlies every synthetic row's id.
 *   2. `host-install-id` + `ensure-daemon-config` — persistence of the
 *      single stable seed each host needs (`hostInstallId`). Goes through
 *      the host-neutral `HostStorage` proxy so per-host plumbing
 *      (chrome.storage on the extension SW vs JSON file on desktop main)
 *      is already abstracted.
 *   3. `bootstrap` — pure helper that computes the synthetic identity
 *      row tuple from a `hostInstallId`. The host wires its persistence
 *      (U1.6 / U1.7 — next slices).
 */

export { type BatchVerdict, judgeBatchByItsWrites } from './acts/batch-verdict';
export {
  type ActsFact,
  actsFactOf,
  KNOWN_ACTS,
  serverActsHeld,
  workspaceActsHeld,
  workspaceIdsToJudge,
} from './acts/fact';
export { DAEMON_ADMIN_FUNCTIONAL_ROLE, WORKSPACE_CREATE_FUNCTIONAL_ROLE } from './acts/functional-roles';
export { type KeptActs, keptActsAfter } from './acts/kept';
export {
  type Act,
  isAct,
  isServerAct,
  isWorkspaceAct,
  SERVER_ACTS,
  type ServerAct,
  WORKSPACE_ACTS,
  type WorkspaceAct,
} from './acts/names';
export { actOfGitCall, type GitAct, type GitCall, gitCallsWithARow, isGitCall } from './acts/of-git-call';
export {
  type ActAsked,
  actOfSave,
  actsOfBatch,
  actsOfWrite,
  type BatchJudgement,
  isServerAloneKind,
  kindsWithAWriteRow,
  type PriorOfWrite,
  type SaveJudgement,
  type SetMemberNamed,
  type WriteJudgement,
  type WriteToJudge,
} from './acts/of-write';
export {
  isAssignedByMemberManage,
  isBeyondMemberManage,
  serverActsOfFunctionalRole,
  WORKSPACE_ROLES,
  workspaceActsOfRole,
  workspaceRoleOfActs,
} from './acts/table';
export { actsChangeMessage, wholeActsMessage } from './acts/tell';
export {
  type AuditEntryInput,
  type AuditSink,
  emitAuditEntry,
  type ResolvedAuditEntry,
  resetAuditSink,
  setAuditSink,
} from './audit';
export {
  backendAddressCandidates,
  DEFAULT_BACKEND_PORT,
  isPrivateBackendHost,
  parseBackendAddress,
} from './backend-address';
export { createBridgedBackendProbe } from './backend-probe-bridge';
export {
  type BootstrapSyntheticIdentityInput,
  type BootstrapSyntheticIdentityResult,
  bootstrapSyntheticIdentity,
} from './bootstrap';
export {
  isBrowserSignIn,
  listDaemonAuthTokens,
  type MintDaemonAuthTokenInput,
  type MintDaemonAuthTokenResult,
  type MintDaemonClientSessionInput,
  mintDaemonAuthToken,
  mintDaemonClientSession,
  noteDaemonAuthTokenClient,
  peekDaemonAuthToken,
  revokeDaemonAuthToken,
  type ValidateDaemonAuthTokenFailure,
  type ValidateDaemonAuthTokenOptions,
  type ValidateDaemonAuthTokenResult,
  type ValidateDaemonAuthTokenSuccess,
  validateDaemonAuthToken,
} from './daemon-auth-tokens';
export {
  type ApproveAuthorizationResult,
  type AuthorizationFacts,
  type BeginCodeInput,
  type BeginCodeRefusalReason,
  type BeginCodeResult,
  type BeginDeviceInput,
  type BeginDeviceRefusalReason,
  type BeginDeviceResult,
  createDaemonAuthorizationService,
  type DaemonAuthorizationService,
  type DaemonAuthorizationServiceOptions,
  DEVICE_POLL_INTERVAL_SECONDS,
  type DecisionRefusalReason,
  type DenyAuthorizationResult,
  defaultGenerateUserCode,
  type LookupByUserCodeResult,
  type MintedAuthorization,
  normalizeUserCode,
  type PendingAuthorization,
  type PendingAuthorizationStatus,
  type PollDeviceInput,
  type PollDeviceResult,
  type RedeemCodeInput,
  type RedeemCodeRefusalReason,
  type RedeemCodeResult,
  USER_CODE_ALPHABET,
  USER_CODE_LENGTH,
} from './daemon-authorization';
export {
  DAEMON_AUTHORIZATION_CLIENT_KINDS,
  DAEMON_AUTHORIZATION_CLIENTS,
  DAEMON_CLI_CLIENT_ID,
  DAEMON_DESKTOP_CLIENT_ID,
  DAEMON_DESKTOP_REDIRECT_PATH,
  DAEMON_DEVICE_LABEL_MAX_LENGTH,
  DAEMON_EXTENSION_CLIENT_ID,
  DAEMON_EXTENSION_REDIRECT_PATH,
  type DaemonAuthorizationClient,
  type DaemonAuthorizationClientKind,
  type DaemonAuthorizationGrant,
  daemonAuthorizationClientByKind,
  findDaemonAuthorizationClient,
  GECKO_IDENTITY_REDIRECT_HOSTS,
  isRegisteredRedirect,
} from './daemon-authorization-clients';
export {
  clientFactsFromHello,
  clientFactsFromMcpClientInfo,
  clientFactsFromUserAgent,
  formatCliUserAgent,
} from './daemon-client-facts';
export {
  type ConfirmPairResult,
  createDaemonPairingService,
  type DaemonPairingService,
  type DaemonPairingServiceOptions,
  defaultGenerateCode,
  type PendingPair,
  type PendingPairStatus,
  type StartPairInput,
  type StartPairResult,
} from './daemon-pairing';
export {
  type DaemonPeerDisplayIdentity,
  resolveDaemonPeerDisplayIdentity,
  resolveDaemonPeerIdentitySnapshot,
} from './daemon-peer-snapshot';
export { resolveDaemonUserPerson } from './daemon-user-person';
export {
  type AbsorbPersonalSeatResult,
  absorbPersonalSeat,
  type CreateDaemonUserInput,
  type CreateDaemonUserRefusalReason,
  type CreateDaemonUserResult,
  countDaemonSeatsInUse,
  createDaemonUser,
  type DaemonUserGitAttribution,
  type DeactivateDaemonUserResult,
  daemonUserPrincipalKind,
  deactivateDaemonUser,
  findDaemonUserByEmail,
  isDaemonDirectoryEmpty,
  listDaemonUsers,
  type PersonalSeatRefusalReason,
  type ResolveDaemonPeerUserResult,
  replacePersonalSeatArtifact,
  resolveDaemonPeerUser,
  resolveDaemonUserGitAttribution,
  type SetDaemonUserDaemonAdminResult,
  type SetDaemonUserEmailResult,
  type SetDaemonUserGitEmailResult,
  type SetDaemonUserPasswordResult,
  type SetDaemonUserWorkspaceCreateResult,
  setDaemonUserDaemonAdmin,
  setDaemonUserEmail,
  setDaemonUserGitEmail,
  setDaemonUserPassword,
  setDaemonUserWorkspaceCreate,
} from './daemon-users';
export { deriveSyntheticUuidV7, SYNTHETIC_SEEDS } from './derive-uuid';
export { ensureDaemonConfig } from './ensure-daemon-config';
export {
  type EnsureSyntheticIdentityInput,
  ensureSyntheticIdentity,
} from './ensure-synthetic-identity';
export {
  ensureWorkspaceRoleAssignments,
  withWorkspaceRoleAssignmentsLock,
} from './ensure-workspace-role-assignments';
export { mintHostInstallId } from './host-install-id';
export {
  createFailedLookupBudget,
  type FailedLookupBudget,
  type FailedLookupBudgetOptions,
} from './lookup-budget';
export {
  defaultNewWorkspaceOrgId,
  describeOrg,
  type OrgDescriptor,
  type OrgHostHintKind,
  type OrgScopeKind,
  orgCatalogue,
  orgHostHintKind,
  orgIdentityLabel,
  type ProvidingBackendKind,
  providingBackendKind,
} from './org-catalogue';
export { isLastWorkspaceInOrg, resolveOrgActiveWorkspace } from './org-workspace';
export { createBridgedPairWithCode } from './pair-with-code-bridge';
export { exchangePairingCode } from './pairing-code-exchange';
export { buildPeerSnapshot, indexPeerSnapshotInputs } from './peer-snapshot/build';
export { type PeerSnapshotInputsChange, peerSnapshotInputsChange } from './peer-snapshot/changed';
export type { PeerSnapshotInputName, PeerSnapshotInputs } from './peer-snapshot/inputs';
export { listenToPeerSnapshotInputs, readPeerSnapshotInputs } from './peer-snapshot/sources';
export {
  type ProbeConnectionResult,
  type ProbeFailure,
  type ProbeFailureReason,
  type ProbeOptions,
  type ProbeSocketFactory,
  probeBackendConnection,
} from './probe-connection';
export {
  type ClaimJoinedOrgOptions,
  type ClaimJoinedOrgResult,
  claimJoinedOrg,
  clearIdentitySnapshot,
  getIdentitySnapshot,
  getOrgBackendBindings,
  type InstallIdentitySnapshotInput,
  installIdentitySnapshot,
  isPinnedBackendId,
  type JoinedOrgIdentityChangePolicy,
  MAX_ORG_NAME_LENGTH,
  pruneJoinedOrgsForBackend,
  type RecordJoinedOrgResult,
  type RenameHomeOrgResult,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  renameHomeOrg,
  type SetHomeOrgLogoResult,
  setHomeOrgLogo,
  setPinnedBackendIds,
  subscribeIdentitySnapshot,
} from './registry';
export {
  authorizedOrgIds,
  type Capability,
  type CapabilityContext,
  type CapabilityDecision,
  type CapabilityDenyReason,
  consumedOrgIds,
  hasAct,
  hasActOnServerOf,
  hasCapability,
  type IdentitySnapshot,
  isJudgedOnAWorkspace,
  isOperator,
  isOwnDeviceFor,
  ownWorkspaceRole,
  readableWorkspaceIds,
} from './resolver';
export { createBridgedServerSignIn } from './server-sign-in-bridge';
export {
  type AuthorizationUserAgent,
  createServerSignInClient,
  fetchJsonDocument,
  metaReadPayload,
  readJsonDocument,
  type ServerSignInClientOptions,
  wsUrlToHttpOrigin,
} from './server-sign-in-client';
export {
  notifyWorkspaceVisibilityChanged,
  resolveInternalWorkspaceIds,
  setWorkspaceVisibilityProvider,
  type WorkspaceVisibilityProvider,
} from './visibility-provider';
export {
  clearWorkspaceListDelivered,
  listDeliveredWorkspaceIds,
  markWorkspaceListDelivered,
} from './workspace-list-deliveries';
export { createBridgedWorkspaceMembers } from './workspace-members-bridge';
export { setWorkspaceOrgsProvider, type WorkspaceOrgsProvider } from './workspace-orgs-provider';
export { createBridgedWorkspacePublicShare } from './workspace-public-share-bridge';
export {
  type DesiredIdpGrant,
  type GrantWorkspaceRoleInput,
  type GrantWorkspaceRoleResult,
  grantWorkspaceRole,
  listWorkspaceRolesForPrincipal,
  listWorkspaceRolesForWorkspace,
  type ReconcileIdpWorkspaceRolesResult,
  type RevokeWorkspaceRoleResult,
  reconcileIdpWorkspaceRoles,
  revokeWorkspaceRole,
} from './workspace-role-grants';
