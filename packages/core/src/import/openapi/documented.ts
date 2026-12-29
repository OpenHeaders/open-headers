/**
 * Every response an operation documents, as an answer would carry it
 * (the mocks plan — a route from a spec).
 *
 * The collection's reading mints a Response Example for each written
 * example alone (`examples.ts`): a saved response is something a server
 * said. A mock answers every response the document names — with each
 * example it writes; where it writes none, with a body made from its
 * schema (`schema-scaffold.ts`, a JSON body alone); and with no body
 * where the response says none. One content type is read a response, by
 * the order a body is picked in (`body.ts`).
 *
 * A status the document writes as no number (`default`, a range) reads
 * as 0. Headers the document names with no value are counted, not
 * carried. Nothing is said in the import's report: this reading makes
 * no collection.
 */

import { type OpenApiBodyRule, openApiResponseContent } from '../../openapi-bodies';
import { isRecord } from '../data-scan/json';
import { createReport } from '../report';
import { pickMediaType, readContent } from './body';
import { bodyText, collectNamedExamples, responseHeadersOf, unnamedExample } from './examples';
import type { RefResolver } from './ref';
import { synthesizeSchemaScaffold } from './schema-scaffold';
import type { OpenApiDocumentedResponse } from './types';

function isJson(mediaType: string): boolean {
  const lower = mediaType.toLowerCase();
  return lower === 'application/json' || lower.endsWith('+json');
}

/** `produces` is the content types the operation's responses come in, where the document lists them beside it. */
export function readDocumentedResponses(
  responses: Record<string, unknown>,
  resolver: RefResolver,
  rule: OpenApiBodyRule,
  produces: readonly string[],
): OpenApiDocumentedResponse[] {
  const read: OpenApiDocumentedResponse[] = [];
  const unsaid = createReport('openapi', 0);
  for (const [statusKey, rawResponse] of Object.entries(responses)) {
    const resolved = resolver.resolve(rawResponse);
    if (!resolved.ok || !isRecord(resolved.value)) continue;
    const response = resolved.value;
    const choice = pickMediaType(
      readContent(openApiResponseContent(rule, response, produces), statusKey, resolver, unsaid, rule).offered,
    );

    const declared = responseHeadersOf(response.headers, '', resolver, rule).slice(1);
    const valued = declared.filter(({ value }) => value !== '');
    const base = {
      statusKey,
      status: /^\d{3}$/.test(statusKey) ? Number(statusKey) : 0,
      description: typeof response.description === 'string' ? response.description.trim() : '',
      headers: choice === undefined ? valued : [{ key: 'Content-Type', value: choice.mediaType }, ...valued],
      headersWithoutValue: declared.length - valued.length,
    };
    if (choice === undefined) {
      read.push({ ...base, body: '', bodyFrom: 'none' });
      continue;
    }

    const named = collectNamedExamples(choice, resolver, rule);
    if (named.length > 0) {
      for (const { name, value } of named) {
        read.push({ ...base, example: name, body: bodyText(value), bodyFrom: 'written' });
      }
    } else if (choice.entry.example !== undefined) {
      read.push({ ...base, body: bodyText(unnamedExample(choice, rule)), bodyFrom: 'written' });
    } else if (choice.entry.schema === undefined) {
      read.push({ ...base, body: '', bodyFrom: 'none' });
    } else if (isJson(choice.mediaType)) {
      read.push({
        ...base,
        body: bodyText(synthesizeSchemaScaffold(choice.entry.schema, resolver)),
        bodyFrom: 'schema',
      });
    } else {
      read.push({ ...base, body: '', bodyFrom: 'unmade' });
    }
  }
  return read;
}
