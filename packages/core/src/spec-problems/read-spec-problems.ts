/**
 * The problems of a spec's text, read by its format's own parser — the
 * pure core of the editor's parse-on-idle plane.
 *
 * OpenAPI runs the document through `parseOpenApi` in report-only
 * mode: a text that does not read, or reads as something else, is an
 * error; a document that reads lists what it says that it cannot mean
 * — a server's name another server says, a tag's parent that is no tag,
 * an example that says its value two ways the format keeps apart, a
 * whole query string beside another way its operation says its query,
 * a whole body beside another way its operation says its body —
 * and then the spots a generated collection would not keep, as warnings.
 * Protobuf and AsyncAPI run their census
 * parsers: a failure is an error, and an AsyncAPI census's issues
 * (unresolved `$ref`s, unknown channels, malformed entries) are
 * warnings. GraphQL reads the root through the core schema model: a
 * syntax error, malformed introspection JSON and every build problem
 * (a type defined twice, an extension of nothing) is an error.
 *
 * A problem carries its place wherever the parser knows one. Local
 * only: no network, no external linters.
 */

import { type AsyncApiIssue, AsyncApiParseError, parseAsyncApi } from '../asyncapi';
import { readGraphqlSchemaSource } from '../graphql';
import { OpenApiParseError, parseOpenApi, SCHEMA_ONLY_RESPONSES_DROP_PATH } from '../import';
import { ProtoParseError, parseProto } from '../proto';
import type { SpecFormat } from '../types';
import { type SpecProblem, specProblemPlace } from './spec-problem';

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** A parser's failure: where its reader stopped, when it says so. */
function parseFailure(content: string, message: string, offset: number | null): SpecProblem {
  return {
    severity: 'error',
    source: offset === null ? 'document' : 'text',
    message,
    place: offset === null ? null : specProblemPlace(content, offset),
  };
}

function graphqlProblems(content: string): SpecProblem[] {
  const source = readGraphqlSchemaSource(content);
  return source.result.errors.map((problem) => ({
    severity: 'error',
    source: source.readable ? 'document' : 'text',
    message: problem.message,
    // An introspection root's problems are of the response, not of a spot in it.
    place: source.kind === 'sdl' ? specProblemPlace(content, problem.start, problem.end) : null,
  }));
}

const ASYNCAPI_ISSUE_MESSAGES: Record<AsyncApiIssue['kind'], string> = {
  'unresolved-ref': 'reference does not resolve',
  'unknown-channel': 'names no known channel',
  'invalid-node': 'malformed entry',
  'unsupported-version': 'unsupported AsyncAPI version',
};

function asyncApiProblems(content: string): SpecProblem[] {
  try {
    return parseAsyncApi(content).issues.map((issue) => ({
      severity: 'warning',
      source: 'document',
      message: `${issue.scope}: ${ASYNCAPI_ISSUE_MESSAGES[issue.kind]} (${issue.reference})`,
      place: null,
    }));
  } catch (err) {
    if (err instanceof AsyncApiParseError) return [parseFailure(content, err.message, err.offset)];
    return [parseFailure(content, errorMessage(err), null)];
  }
}

function protoProblems(content: string): SpecProblem[] {
  try {
    parseProto(content);
    return [];
  } catch (err) {
    if (err instanceof ProtoParseError) return [parseFailure(content, err.message, err.offset)];
    return [parseFailure(content, errorMessage(err), null)];
  }
}

function openApiProblems(content: string): SpecProblem[] {
  try {
    // Report-only: the parsed output is discarded, so run the fullest
    // parse — with `responseExamples` off, documented responses record
    // a conversion-mode drop that says nothing about the document. The
    // schema-only-responses aggregate is likewise authoring advice
    // (documentation exists, just no concrete example to mint), not a
    // document problem — the blank scaffold must read with no problem.
    const result = parseOpenApi(content, { responseExamples: true });
    const faults = result.faults.map(
      (fault): SpecProblem => ({
        severity: 'warning',
        source: 'document',
        message: `${fault.path}: ${fault.reason}`,
        place: null,
      }),
    );
    const notes = result.report.drops
      .filter((drop) => drop.path !== SCHEMA_ONLY_RESPONSES_DROP_PATH)
      .map(
        (drop): SpecProblem => ({
          severity: 'warning',
          source: 'conversion',
          message: `${drop.path}: ${drop.reason}`,
          place: null,
        }),
      );
    return [...faults, ...notes];
  } catch (err) {
    if (err instanceof OpenApiParseError) return [parseFailure(content, err.message, err.offset)];
    return [parseFailure(content, errorMessage(err), null)];
  }
}

export function readSpecProblems(content: string, format: SpecFormat): SpecProblem[] {
  if (format === 'graphql') return graphqlProblems(content);
  if (format === 'asyncapi') return asyncApiProblems(content);
  if (format === 'protobuf') return protoProblems(content);
  return openApiProblems(content);
}
