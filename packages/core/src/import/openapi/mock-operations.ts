/**
 * An OpenAPI document's operations as a mock plans routes from them
 * (the mocks plan — a route from a spec): one parse, every operation
 * the collection's reading walks, each with every response it documents
 * (`documented.ts`). What the document cannot be read as throws as the
 * parse does.
 *
 * An answer is called by its status and what the document says of it,
 * and by its example's name where the response writes several.
 */

import type { SpecOperation } from '../../mock/spec-routes';
import { parseOpenApi } from './parse';
import type { OpenApiDocumentedResponse } from './types';

const SAID_LENGTH = 80;

function answerName({ statusKey, description, example }: OpenApiDocumentedResponse): string {
  const [line = ''] = description.split('\n');
  const said = line.trim().slice(0, SAID_LENGTH).trim();
  const called = said === '' ? statusKey : `${statusKey} ${said}`;
  return example === undefined ? called : `${called} · ${example}`;
}

export function openApiSpecOperations(content: string): SpecOperation[] {
  const { requests } = parseOpenApi(content, { documentedResponses: true });
  return requests.flatMap(({ request, documented }) =>
    documented === undefined
      ? []
      : [
          {
            method: request.method,
            path: documented.path,
            responses: documented.responses.map((response) => ({
              name: answerName(response),
              status: response.status,
              headers: response.headers,
              headersWithoutValue: response.headersWithoutValue,
              body: response.body,
              bodyFrom: response.bodyFrom,
            })),
          },
        ],
  );
}
