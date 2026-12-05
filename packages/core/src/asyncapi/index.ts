/**
 * AsyncAPI plane — the hand-rolled census parser behind the spec
 * plane's event-driven documents (the WebSocket client's spec source;
 * protocol-neutral so successor epics inherit it). Import via
 * `@openheaders/core/asyncapi`.
 */

export { asyncApiMajorVersion, parseAsyncApi } from './parse';
export { type SynthesizedPayload, synthesizeExamplePayload } from './synthesize';
export {
  type AsyncApiCensus,
  type AsyncApiChannel,
  type AsyncApiIssue,
  type AsyncApiIssueKind,
  type AsyncApiMessage,
  type AsyncApiOperation,
  type AsyncApiOperationAction,
  AsyncApiParseError,
  type AsyncApiSchema,
  type AsyncApiServer,
} from './types';
