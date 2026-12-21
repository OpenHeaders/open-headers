/**
 * Request lifecycle primitive — public surface for `@openheaders/core/request-lifecycle`.
 *
 * Engine modules import the types + invariant predicates from here. UI
 * modules import the wire-shaped `RequestLifecycleUpdate` to reduce
 * against. See `./types` for the eight invariants this primitive
 * embodies and the request-lifecycle design for the architecture.
 */

export type { RequestCorrelator, RequestLifecycleListener, Unsubscribe } from './correlator';
export { deriveHopNetworkStartMs } from './derived-timing';
export type { EditedRequest, RequestToEditAnswer, SendEditedAnswer } from './edited-request';
export { judgeEditedRequest, readEditedRequest } from './edited-request';
export { editedRequestTexts, fillEditedRequestTexts } from './edited-request-texts';
export type {
  InvariantAssertion,
  InvariantEntry,
  InvariantId,
  InvariantPending,
} from './invariant-registry';
export { REQUEST_LIFECYCLE_INVARIANTS } from './invariant-registry';
export {
  isPhaseAdvance,
  isRedirectReset,
  isTerminalPhase,
  lifecycleKey,
  patchRefines,
  refinesField,
  urlChain,
} from './invariants';
export {
  SECRET_VALUE_PLACEHOLDER,
  scrubLifecycleUpdate,
  scrubRuleSnapshot,
  scrubSecretText,
} from './secret-scrub';
export type {
  SendAgainAnswer,
  SendAgainCacheMode,
  SendAgainHostRefusal,
  SendAgainRefusal,
  SendAgainRequest,
  SendAgainVerdict,
} from './send-again';
export {
  isLeftToTheBrowser,
  judgeSendAgain,
  MAX_HELD_BODY_BYTES,
  requestHeadersWrittenBy,
  sendAgainBodyBytes,
  withHeldBody,
} from './send-again';
export type { SentBodyAnswer, SentBodyRefusal, SentBodyStanding } from './sent-body';
export {
  declaredSentBodyBytes,
  declaredUnansweredBodyBytes,
  sentBodyStanding,
  unansweredBodyStanding,
} from './sent-body';
export { appendStreamMessage, appendStreamMessageCapture } from './stream-messages';
export type {
  StreamSendAnswer,
  StreamSendEvent,
  StreamSendHostRefusal,
  StreamSendKind,
  StreamSendMessage,
  StreamSendRefusal,
} from './stream-send';
export { judgeStreamSend, readStreamSendMessage, streamSendAddress, streamSendKind } from './stream-send';
export type {
  InspectorOverrideBody,
  InspectorRequestSnapshot,
  InspectorResponseSnapshot,
  RedirectHop,
  RequestError,
  RequestLifecycle,
  RequestLifecycleJsonSafeProof,
  RequestLifecyclePatch,
  RequestLifecycleUpdate,
  RequestOverride,
  RequestPhase,
  ResponseOverride,
  SseStreamMessage,
  StreamMessage,
  StreamMessageCapture,
  WsStreamMessage,
} from './types';
export { MATERIAL_DEBUG_PAUSE_MS, MAX_STREAM_MESSAGES_PER_REQUEST } from './types';
export type {
  LifecycleClearSessionMessage,
  LifecycleConsumerMessage,
  LifecycleRequestBodyMessage,
  LifecycleSource,
  LifecycleSubscribeMessage,
  LifecycleWireMessage,
  QualifiedLifecyclePortTarget,
} from './wire';
export {
  LIFECYCLE_PORT_PREFIX,
  lifecyclePortName,
  parseLifecyclePortName,
  parseQualifiedLifecyclePortName,
  parseReplayLifecyclePortName,
  qualifiedLifecyclePortName,
  REPLAY_LIFECYCLE_PORT_PREFIX,
  replayLifecyclePortName,
} from './wire';
export { fitLifecycleWireMessage } from './wire-fit';
export { wireOnlyHeaderNames } from './wire-only-headers';
