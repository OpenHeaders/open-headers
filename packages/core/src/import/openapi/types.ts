import type { SpecGenerationChoices } from '../../types/collection';
import type { AuthConfig } from '../../types/request';
import type { CapturedRequest, CapturedResponse } from '../../types/response-example';
import type { CurlRequest } from '../curl';
import type { ImportReport } from '../report';

// ── Types we read (subset of OpenAPI 3.x and 2.0) ──────────────────
//
// Any node in an OpenAPI document may be a `$ref`, so these shapes
// describe nodes AFTER resolution (`ref.ts`); readers still guard
// every field — a document that validates nowhere else must still
// produce a report, never a throw past the entry gate.

export interface OpenApiServerVariable {
  default?: string;
  enum?: unknown[];
  description?: string;
  [k: string]: unknown;
}

export interface OpenApiServer {
  url?: string;
  description?: string;
  variables?: Record<string, OpenApiServerVariable>;
  [k: string]: unknown;
}

export interface OpenApiParameter {
  name?: string;
  in?: string;
  description?: string;
  required?: boolean;
  style?: string;
  explode?: boolean;
  example?: unknown;
  examples?: Record<string, unknown>;
  schema?: unknown;
  content?: Record<string, unknown>;
  [k: string]: unknown;
}

export interface OpenApiOperation {
  operationId?: string;
  summary?: string;
  description?: string;
  deprecated?: boolean;
  tags?: unknown[];
  parameters?: unknown[];
  requestBody?: unknown;
  responses?: Record<string, unknown>;
  security?: unknown[];
  servers?: unknown[];
  callbacks?: Record<string, unknown>;
  /** A 2.0 operation's own lists: the content types its bodies are sent in and its responses come in, and its schemes. */
  consumes?: unknown;
  produces?: unknown;
  schemes?: unknown;
  [k: string]: unknown;
}

// ── Output ─────────────────────────────────────────────────────────

/** Mirrors `PostmanParsedRequest` — same `CurlRequest` write path downstream. */
export interface OpenApiParsedRequest {
  folderPath: string[];
  request: CurlRequest;
  /**
   * Concrete response examples converted to Response Example payloads
   * — emitted only under `OpenApiParseOptions.responseExamples`, and
   * only when the operation documents any. OpenAPI carries no capture
   * moment, so entries never carry `capturedAt`; the caller supplies
   * its import timestamp at mint time (core parsers are clock-free).
   */
  examples?: OpenApiParsedExample[];
  /**
   * Every response the operation documents, under its path as the
   * document templates it — emitted only under
   * `OpenApiParseOptions.documentedResponses`.
   */
  documented?: OpenApiDocumentedOperation;
}

/**
 * One documented response as an importable Response Example: the
 * request shape the operation imported as (auth excluded per the
 * ResponseExample schema) plus the response block built from the
 * documented status, headers, and example body.
 */
export interface OpenApiParsedExample {
  name: string;
  request: CapturedRequest;
  response: CapturedResponse;
}

/**
 * One response an operation documents, as an answer would carry it
 * (`documented.ts`): an entry an example where the response writes
 * several, else one a response.
 */
export interface OpenApiDocumentedResponse {
  /** The status the response is written under, as written: a number, `default`, a range. */
  statusKey: string;
  /** The status as a number; 0 where the key is none. */
  status: number;
  /** What the document says of the response; empty where it says nothing. */
  description: string;
  /** The example's name, where the response writes named ones. */
  example?: string;
  /** `Content-Type` of the content type read, then the headers the document writes with a value. */
  headers: Array<{ key: string; value: string }>;
  /** Headers the document names with no value. */
  headersWithoutValue: number;
  body: string;
  /** Where the body comes from: an example the document writes, its schema, nothing, or a schema no body is made from. */
  bodyFrom: 'written' | 'schema' | 'none' | 'unmade';
}

/** An operation's path as the document templates it (`/orders/{id}`), and every response it documents. */
export interface OpenApiDocumentedOperation {
  path: string;
  responses: OpenApiDocumentedResponse[];
}

export interface OpenApiParsedFolder {
  path: string[];
  description?: string;
}

/**
 * Normalized collection variable. OpenAPI has no secret/default split;
 * the type is pinned to `'default'` here (matching the Postman
 * importer) — callers promoting to secret do so via UI.
 */
export interface OpenApiCollectionVariable {
  name: string;
  value: string;
  type: 'default';
  description?: string;
}

export interface OpenApiParseOptions {
  /**
   * Emit documented responses as `examples` on each parsed request.
   * Off by default: consumers that cannot mint Response Examples yet
   * keep the honest aggregate drop note instead of silently
   * discarding emitted examples (the Postman precedent).
   */
  responseExamples?: boolean;
  /**
   * Emit every response each operation documents as `documented` on its
   * parsed request: what a mock answers with, where `examples` is what
   * a server was seen to say.
   */
  documentedResponses?: boolean;
  /**
   * How the collection is shaped — request names, folders, optional
   * parameters, deprecated operations, authorization. An absent member
   * reads as the baseline (`SPEC_GENERATION_BASELINE`).
   */
  choices?: SpecGenerationChoices;
}

/**
 * Spec-entity format value for a parsed document — the `Spec.format`
 * vocabulary subset an OpenAPI source can carry. 3.0.x maps to
 * `openapi-3.0`, and so does 2.0, which the vocabulary has no value of
 * its own for; every later 3.x minor reads as `openapi-3.1`. The
 * version a text is written in is its own to say (`spec-version`).
 */
export type OpenApiSpecFormat = 'openapi-3.0' | 'openapi-3.1';

/**
 * A spot where the document says what it cannot mean: where it is
 * written, and what is wrong there. The document still reads, and what
 * is wrong is not followed.
 */
export interface OpenApiDocumentFault {
  path: string;
  reason: string;
}

/** One OpenAPI document — maps onto one destination collection. */
export interface OpenApiParseResult {
  collectionName: string;
  collectionDescription: string;
  /** Format vocabulary value derived from the version the document declares. */
  specFormat: OpenApiSpecFormat;
  collectionVariables: OpenApiCollectionVariable[];
  /** Document-level `security` mapped onto the collection's ancestor
   *  auth slot — requests without their own security import as
   *  `inherit` and resolve it at send time. Absent when the document
   *  declares none. */
  collectionAuth?: AuthConfig;
  folders: OpenApiParsedFolder[];
  requests: OpenApiParsedRequest[];
  report: ImportReport;
  /**
   * What the document says that it cannot mean, in its own order: a
   * server's name an earlier server says too, a tag's parent that is no
   * tag, or leads back to it, two keywords an example says together
   * that the format has it say apart, a parameter that is the whole
   * query string beside another way an operation says its query.
   */
  faults: OpenApiDocumentFault[];
}

export class OpenApiParseError extends Error {
  /** Where reading stopped, as a character offset, when the text is not
   *  valid JSON or YAML; null when the text reads but is not an OpenAPI
   *  document of a version read. */
  readonly offset: number | null;

  constructor(message: string, offset: number | null = null) {
    super(message);
    this.name = 'OpenApiParseError';
    this.offset = offset;
  }
}
