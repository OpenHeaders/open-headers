/**
 * AsyncAPI census types — the parsed shape of an AsyncAPI document.
 *
 * The census is the spec plane's structural read of an event-driven API
 * description: servers, channels with their messages, operations, and
 * the reusable component messages/schemas. Every named node carries the
 * character offset of its declaration (and where the AST gives one, the
 * end of its span) so outline surfaces can navigate the editor to it —
 * the OpenAPI/Protobuf outline offset contract.
 *
 * A text is read by the rule of the version it declares (`rule`): a
 * 2.x text's server says its `url` where a 3.x one says its `host`,
 * and its operations are the ones its channels write themselves
 * (`channel-operations`). Structural problems inside a parseable
 * document are REPORTED on `issues`, never thrown — only a document
 * that is not an AsyncAPI mapping at all fails the parse.
 */

/** Operation direction, from the application's counterpart (the
 *  client) perspective: `send` publishes to the channel, `receive`
 *  consumes from it. 2.x `publish` reads as send, `subscribe` as
 *  receive. */
export type AsyncApiOperationAction = 'send' | 'receive';

export interface AsyncApiServer {
  /** Map key under `servers`. */
  name: string;
  /** 3.0 `host`; 2.x `url` verbatim. Null when absent. */
  host: string | null;
  /** Wire protocol as written (`ws`, `wss`, `mqtt`, `kafka`, …). */
  protocol: string | null;
  offset: number;
  end: number | null;
}

export interface AsyncApiMessage {
  /** The declaring map key (channel-local message names stay local —
   *  the vendor outline shape); the `$ref` target's last segment when
   *  no key names the entry (2.x `oneOf` lists). */
  name: string;
  /**
   * The message's `payload` schema as plain data — kept so
   * example-payload synthesis (the ratified JSON-Schema subset:
   * objects / arrays / scalars / enum / const / default / examples)
   * reads it without re-parsing. A payload that IS a `$ref` resolves
   * one level at census time; refs nested deeper stay verbatim and
   * resolve against the component schema bodies. Null when the
   * message declares none.
   */
  payload: unknown;
  offset: number;
  end: number | null;
}

export interface AsyncApiSchema {
  name: string;
  /** The schema as plain data — nested payload `$ref`s resolve
   *  against these bodies at synthesis time. */
  body: unknown;
  offset: number;
  end: number | null;
}

/**
 * The sections of `components` the census reads for their names alone —
 * every kind of reusable part but a message and a schema, which it
 * reads whole. In the order their groups are listed. A text keeps the
 * ones its version has a section for (`AsyncApiRule.namedKinds`).
 */
export const ASYNCAPI_NAMED_COMPONENT_KINDS = [
  'securitySchemes',
  'servers',
  'serverVariables',
  'channels',
  'operations',
  'replies',
  'replyAddresses',
  'parameters',
  'correlationIds',
  'operationTraits',
  'messageTraits',
  'tags',
  'externalDocs',
  'serverBindings',
  'channelBindings',
  'operationBindings',
  'messageBindings',
] as const;

export type AsyncApiNamedComponentKind = (typeof ASYNCAPI_NAMED_COMPONENT_KINDS)[number];

export interface AsyncApiNamedComponent {
  /** Map key under its section of `components`. */
  name: string;
  offset: number;
  end: number | null;
}

export interface AsyncApiComponentSection {
  kind: AsyncApiNamedComponentKind;
  parts: AsyncApiNamedComponent[];
}

export interface AsyncApiChannel {
  /** Channel id — the map key under `channels`. */
  name: string;
  /** 3.0 `address`; for 2.x documents the channel key IS the address. */
  address: string | null;
  /** The channel's messages — inline definitions censused in place,
   *  `$ref`s to component messages resolved. */
  messages: AsyncApiMessage[];
  offset: number;
  end: number | null;
}

export interface AsyncApiOperation {
  /** Operation id — the map key under `operations` (3.0), or the 2.x
   *  `operationId` when declared (`<action>:<channel>` otherwise). */
  name: string;
  action: AsyncApiOperationAction;
  /** Resolved channel id; null when the reference did not resolve
   *  (reported as an issue). */
  channelName: string | null;
  summary: string | null;
  offset: number;
  end: number | null;
}

/** A tag the document lists as its own: an entry of a list, known by the name it says. */
export interface AsyncApiTag {
  /** The name the tag says, read through a reference where it is written as one; null where it says none. */
  name: string | null;
  offset: number;
  end: number | null;
}

export type AsyncApiIssueKind = 'unresolved-ref' | 'unknown-channel' | 'invalid-node' | 'unsupported-version';

export interface AsyncApiIssue {
  kind: AsyncApiIssueKind;
  /** What went wrong with — a `$ref` as written, a version string, or
   *  the offending value. */
  reference: string;
  /** Where — the declaring section path, e.g. `operations.sendPing`. */
  scope: string;
}

/** Structural census of one AsyncAPI document. */
export interface AsyncApiCensus {
  /** The `asyncapi` version declaration verbatim, e.g. `3.0.0`. */
  version: string;
  /** `info.title`, null when absent. */
  title: string | null;
  servers: AsyncApiServer[];
  channels: AsyncApiChannel[];
  operations: AsyncApiOperation[];
  /** Reusable messages under `components.messages`. */
  componentMessages: AsyncApiMessage[];
  /** Reusable schemas under `components.schemas`. */
  componentSchemas: AsyncApiSchema[];
  /** Every other section of `components` that holds a part, in the
   *  kinds' own order. */
  componentSections: AsyncApiComponentSection[];
  /** The document's own tags, in the order their list writes them. */
  tags: AsyncApiTag[];
  /** Where each section the text writes is declared, by its path from
   *  the document's root: `servers`, `channels`, `operations`,
   *  `components`, `components.<kind>` for a kind of reusable part, and
   *  `tags` for the list of the document's own tags, wherever a text of
   *  its version keeps it. */
  sectionOffsets: Record<string, number>;
  issues: AsyncApiIssue[];
}

/** The document is not an AsyncAPI mapping at all — invalid YAML/JSON,
 *  a non-mapping root, or no `asyncapi` version declaration. Position
 *  formatted into the message where the AST carries one. */
export class AsyncApiParseError extends Error {
  /** Where reading stopped, as a character offset, when the text is not
   *  valid YAML or JSON; null when the text reads but is not an AsyncAPI
   *  document. */
  readonly offset: number | null;

  constructor(message: string, offset: number | null) {
    super(message);
    this.name = 'AsyncApiParseError';
    this.offset = offset;
  }
}
