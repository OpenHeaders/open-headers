/**
 * `@openheaders/core/live` — platform-agnostic building blocks for
 * Live Variables + Live Workflows.
 *
 * Everything here is pure: no `fetch`, no DOM, no extension APIs.
 * The extension + future desktop each build thin adapters on top.
 */

export type { TemplatePairRow } from './auth-scan';
export { collectAuthTemplateStrings, collectPairTemplateStrings } from './auth-scan';
export type {
  ChainExecutionContext,
  ChainRunFailure,
  ChainRunOutcome,
  ChainRunStopped,
  ChainRunSuccess,
  FetchAdapter,
  RunChainArgs,
  StepSend,
  StoppableRunChainArgs,
  TemplateResolver,
} from './chain-runner';
export { effectiveDependsOn, retryDelayMs, runChain, StepExecutionError } from './chain-runner';
export type { CircuitSnapshot, CircuitState } from './circuit-breaker';
export {
  BACKOFF_MULTIPLIER,
  BASE_TIMEOUT_MS,
  CONSECUTIVE_OPENINGS_DECAY_MS,
  canAttempt,
  computeBackoffMs,
  computePreBreakerDelayMs,
  FAILURE_THRESHOLD,
  HALF_OPEN_MAX_ATTEMPTS,
  initialCircuitSnapshot,
  MAX_TIMEOUT_MS,
  markManualBypass,
  onCircuitFailure,
  onCircuitSuccess,
  PRE_BREAKER_BASE_MS,
  PRE_BREAKER_JITTER_MS,
  resetCircuit,
  TIMEOUT_JITTER,
  transitionOpenToHalfOpen,
} from './circuit-breaker';
export type { CriteriaVerdict, ResolvedTemplate } from './criteria';
export { judgeCriteria, resolveCriteria } from './criteria';
export type { CycleEdge, CycleReport, RequestTemplateProvider as CycleRequestTemplateProvider } from './cycle-detect';
export { detectCycles } from './cycle-detect';
export type {
  DraftCallStep,
  DraftCapture,
  DraftKnownStep,
  DraftSessionStep,
  DraftStep,
  DraftWorkflow,
  LvCreateOp,
  LvReconcilePlan,
  LvUpdateOp,
} from './editor-draft';
export {
  draftFromWorkflow,
  newDraftCapture,
  pickPrimaryLv,
  planLiveVariableReconcile,
  stripDraftSteps,
  toDraftCapture,
} from './editor-draft';
export type {
  ExclusivityReason,
  ExecutionPolicy,
  ExecutionPolicyInput,
  ExecutionPolicyResult,
  RefreshableOAuthFlow,
} from './execution-policy';
export { deriveExecutionPolicy } from './execution-policy';
export type {
  ExtractorFailureKind,
  ExtractorResult,
  ExtractorSubject,
  StepResponse,
  StepResponseHeader,
} from './extractor';
export { applyExtractor } from './extractor';
export { evaluateClause, evaluateGate, matchStatus } from './gate-evaluator';
export type { GraphqlTemplateGroups, GraphqlTemplateSource } from './graphql-request-scan';
export { collectGraphqlRequestTemplateStrings, collectGraphqlTemplateGroups } from './graphql-request-scan';
export type { GrpcTemplateGroups, GrpcTemplateSource } from './grpc-request-scan';
export { collectGrpcRequestTemplateStrings, collectGrpcTemplateGroups } from './grpc-request-scan';
export { HeldTemplateError } from './held-template';
export type { MqttTemplateGroups, MqttTemplateSource } from './mqtt-request-scan';
export { collectMqttRequestTemplateStrings, collectMqttTemplateGroups } from './mqtt-request-scan';
export type {
  ElectOfflineFallbackInput,
  FallbackElectionVerdict,
  FallbackNotElectedReason,
  LocalSecretAvailability,
  RequiredFallbackSecrets,
} from './offline-fallback-election';
export {
  electOfflineFallbackRunner,
  isFallbackEligible,
  requiredFallbackSecrets,
} from './offline-fallback-election';
export type { PriorityValue } from './priority-evaluator';
export { comparePriority, PRIORITY_LAST, priorityValue } from './priority-evaluator';
export type { LiveReferenceIdleCause, LiveReferenceInput, LiveReferenceState } from './reference-state';
export {
  liveNameOfReference,
  liveNamesWithoutValue,
  liveReferenceState,
  liveReferenceStates,
  liveRegistryOf,
} from './reference-state';
export type { CacheSummary } from './refresh-cadence';
export {
  computeDeferredFireAt,
  computeNextFireAt,
  DEFAULT_PEER_DEFER_LEAD_MS,
  DEFAULT_REFRESH_LEAD_MS,
  deriveExpiresAt,
  FRESHNESS_PROPAGATION_BUDGET_MS,
  isFreshnessBudgetSound,
  isWithinDeferHatchWindow,
  MAX_BACKOFF_SECONDS,
  MIN_ALARM_DELAY_MS,
} from './refresh-cadence';
export { classifyRefreshHealth } from './refresh-health';
export type { RequestTemplateGroups, RequestTemplateSource } from './request-scan';
export {
  collectRequestTemplateGroups,
  collectRequestTemplateStrings,
  requestExecutableFingerprint,
} from './request-scan';
export type {
  AttemptRetryCause,
  RunTrigger,
  SessionClose,
  StepAwaiting,
  StepFailurePhase,
  StepHoldCause,
  StepProduct,
  StepSettlement,
  WindowEntry,
  WorkflowRunEvent,
  WorkflowRunFact,
} from './run-events';
export { HELD_STEP_PHASE, refusedRunEvents, runFactOf, runRefusalEvents } from './run-events';
export type { RunProductHold } from './run-products';
export { createRunProductHold } from './run-products';
export type { WorkflowRunRecord, WorkflowRunStepRow, WorkflowRunTotals, WorkflowRunVerdict } from './run-record';
export { applyRunFact, runTotals, runVerdict } from './run-record';
export type { RunRefusal } from './run-requirements';
export { stepsThisRunCannotRun } from './run-requirements';
export type { ServerAnswer } from './server-wait';
export {
  keptServerWaitUntil,
  serverWaitLeft,
  serverWaitMs,
  serverWaitRefusal,
  serverWaitUntil,
} from './server-wait';
export type {
  RunExecutedOn,
  RunSession,
  SessionHost,
  SessionMessage,
  SessionOpenFacts,
  SessionOpening,
  SessionOpenResult,
  SessionSendResult,
} from './session-port';
export { subjectOfMessage } from './session-port';
export type { MqttRequestLookup } from './session-request-validation';
export { validateSessionRequests } from './session-request-validation';
export { formatWait, SESSION_CLOSE_DEADLINE_MS } from './session-step-runner';
export { validateSessionSteps } from './session-step-validation';
export { RUN_WINDOW_MAX_BYTES, RUN_WINDOW_MAX_MESSAGES } from './session-window';
export {
  capturingStepsOf,
  isCallStep,
  isChainWorkflow,
  isExpectStep,
  isKnownStep,
  isListenStep,
  isSendStep,
  isSessionStep,
} from './step-actions';
export type { RequestInfoProvider, StepRequestInfo, StructuralError, StructuralIssue } from './step-validation';
export {
  computeTransitiveAncestors,
  validateStepReferences,
  validateStepRequestsExist,
  validateWorkflowShape,
} from './step-validation';
export type { StepRef, TemplateScanResult } from './template-scan';
export { rewriteStepReferences, scanTemplateReferences, scanTemplateReferencesMany } from './template-scan';
export {
  callStepsOf,
  isRunnableWorkflow,
  isUnknownStep,
  UNKNOWN_STEP_PHASE,
  unknownStepMessage,
  unknownStepsOf,
  WORKFLOW_NEEDS_UPDATE_MESSAGE,
} from './unknown-step';
export type { VariableFingerprint, VariableScopeSnapshot } from './variable-scan';
export { workflowVariableFingerprint } from './variable-scan';
export { isLiveVariableDraft, isLiveVariableEffective, liveVariablesToPublishOnRun } from './variable-state';
export type { WebSocketTemplateGroups, WebSocketTemplateSource } from './websocket-request-scan';
export { collectWebSocketRequestTemplateStrings, collectWebSocketTemplateGroups } from './websocket-request-scan';
export { workflowDefinitionFingerprint } from './workflow-scan';
export {
  isWorkflowComplete,
  isWorkflowDraft,
  isWorkflowEffective,
  isWorkflowSchedulePaused,
  withoutSchedulePause,
  workflowHoldsSession,
  workflowNeedsUpdate,
  workflowStepsResolvable,
} from './workflow-state';
