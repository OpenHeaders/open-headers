/**
 * OpenAPI's places — what stands at a place of an OpenAPI document, by
 * the way the format itself leads there. What a schema says is
 * `openapi-schemas`'; which entries are parts with a row of their own
 * is the reader's (`openapi-reading`).
 *
 * The way is the format's own, walked from the document's root by what
 * each object holds: a path or a webhook its operations — each under
 * its verb, or under its method among the path item's other methods —
 * and its parameters; an operation its parameters, its request body, its
 * responses and its callbacks; a callback a path item under each
 * address; a parameter and a header a schema, or a body under a content
 * type, and the examples each gives by name — and, where one says its
 * type of itself, the schema of its items; a request body and a
 * response a body under each content type, a response its headers and
 * its links too, and the schema it says of itself where it says one; a
 * content type its named examples and the schemas it
 * says its body by — the whole body's, and each item's of a body that
 * is a sequence (`@openheaders/core/openapi-bodies`). A reusable part
 * of each kind stands where a text keeps the kind (`openapi-parts`):
 * under its section of `components`, a content type kept as one among
 * them, or under the kind's own section of the root of a text that
 * keeps its parts there; a security scheme stands there alone, and
 * holds none of these.
 * Inside a schema, a schema stands where the dialect writes one
 * (`schema-places`). A place reached any other way holds none of these
 * — what an example says is data, whatever its keys say.
 *
 * A place is a place of the text as written: a part named by a
 * reference is that part's to say, at its own place.
 *
 * The way is every version's at once: a place is asked of what a text
 * holds, and which operations a text holds, which schemas a content
 * type of it says, where it keeps its reusable parts and whether it
 * keeps content types among them, is its reader's to say by the
 * version it declares.
 */

import {
  OPENAPI_NEWEST_BODY_RULE,
  OPENAPI_REUSABLE_CONTENT_SECTION,
  openApiBodySchemaKeywords,
} from '@openheaders/core/openapi-bodies';
import { OPENAPI_NEWEST_OPERATION_RULE, openApiOperationStep } from '@openheaders/core/openapi-operations';
import { openApiPartsAt } from './openapi-parts';
import { leadsToSchema } from './schema-places';

/** What an object of the document is, by the way that leads to it. */
export type OpenApiHeld =
  | 'pathItem'
  | 'operation'
  | 'parameter'
  | 'header'
  | 'requestBody'
  | 'response'
  | 'mediaType'
  | 'callback'
  | 'schema'
  | 'example'
  | 'link'
  | 'securityScheme';

/** A step of the way: how many names it takes, and what stands at its end. */
interface Step {
  takes: number;
  held: OpenApiHeld;
}

/** The reusable parts the way goes through, by their kind. */
const REUSABLE: Readonly<Record<string, OpenApiHeld>> = {
  schemas: 'schema',
  parameters: 'parameter',
  headers: 'header',
  responses: 'response',
  requestBodies: 'requestBody',
  callbacks: 'callback',
  pathItems: 'pathItem',
  examples: 'example',
  links: 'link',
  securitySchemes: 'securityScheme',
  [OPENAPI_REUSABLE_CONTENT_SECTION]: 'mediaType',
};

/** The keywords a content type of any version's text says a schema under. */
const BODY_SCHEMAS = openApiBodySchemaKeywords(OPENAPI_NEWEST_BODY_RULE);

/** An entry of a map the object holds under a keyword: the keyword, then the entry's name. */
function entry(names: readonly string[], keyword: string, held: OpenApiHeld): Step | null {
  return names[0] === keyword && names[1] !== undefined ? { takes: 2, held } : null;
}

/** What the document holds at its start: a path, a webhook, a reusable part. */
function start(at: readonly string[]): Step | null {
  const [section, name] = at;
  if ((section === 'paths' || section === 'webhooks') && name !== undefined) return { takes: 2, held: 'pathItem' };
  const parts = openApiPartsAt(at);
  if (parts === null || at[parts.names] === undefined) return null;
  return Object.hasOwn(REUSABLE, parts.kind) ? { takes: parts.names + 1, held: REUSABLE[parts.kind] } : null;
}

/** What stands under an object by the names that follow it; null where the way goes no further. */
function next(held: OpenApiHeld, names: readonly string[]): Step | null {
  const [first] = names;
  switch (held) {
    case 'pathItem': {
      const operation = openApiOperationStep(OPENAPI_NEWEST_OPERATION_RULE, names);
      return (
        entry(names, 'parameters', 'parameter') ??
        (operation !== null ? { takes: operation.names.length, held: 'operation' } : null)
      );
    }
    case 'operation':
      return (
        entry(names, 'parameters', 'parameter') ??
        entry(names, 'responses', 'response') ??
        entry(names, 'callbacks', 'callback') ??
        (first === 'requestBody' ? { takes: 1, held: 'requestBody' } : null)
      );
    case 'callback':
      return first !== undefined ? { takes: 1, held: 'pathItem' } : null;
    case 'parameter':
    case 'header':
      return first === 'schema' || first === 'items'
        ? { takes: 1, held: 'schema' }
        : (entry(names, 'content', 'mediaType') ?? entry(names, 'examples', 'example'));
    case 'requestBody':
      return entry(names, 'content', 'mediaType');
    case 'response':
      return first === 'schema'
        ? { takes: 1, held: 'schema' }
        : (entry(names, 'headers', 'header') ?? entry(names, 'content', 'mediaType') ?? entry(names, 'links', 'link'));
    case 'mediaType':
      return first !== undefined && BODY_SCHEMAS.includes(first)
        ? { takes: 1, held: 'schema' }
        : entry(names, 'examples', 'example');
    case 'schema':
    case 'example':
    case 'link':
    case 'securityScheme':
      return null;
  }
}

/** The way as far as it goes toward a place: the names it takes, what its last step ends on, and the names taken before that step. */
function wayTo(at: readonly string[]): { taken: number; held: OpenApiHeld | null; before: number } {
  let taken = 0;
  let before = 0;
  let held: OpenApiHeld | null = null;
  for (let step = start(at); step !== null; step = next(step.held, at.slice(taken))) {
    before = taken;
    taken += step.takes;
    held = step.held;
  }
  return { taken, held, before };
}

/**
 * What stands at a place: the object the way ends on where every name
 * of the place is one of the way's, and a schema where the names past
 * one lead to a schema written inside it. Null for a place on no way,
 * and for one that is a keyword or a value of an object and no object
 * itself.
 */
export function openApiHeldAt(at: readonly string[]): OpenApiHeld | null {
  const { taken, held } = wayTo(at);
  if (taken === at.length) return held;
  return held === 'schema' && leadsToSchema(at.slice(taken)) ? 'schema' : null;
}

/**
 * The path item an operation is written under: the names down to it,
 * where `at` is where an operation is written; null for any other
 * place.
 */
export function openApiOperationHolder(at: readonly string[]): readonly string[] | null {
  const { taken, held, before } = wayTo(at);
  return taken === at.length && held === 'operation' ? at.slice(0, before) : null;
}

/**
 * What every entry of the map written at a place is, whatever name it
 * goes by: a response under an operation's `responses`, a body under a
 * `content`. Null for a place that is no map of such entries.
 */
export function openApiHeldUnder(at: readonly string[]): OpenApiHeld | null {
  // The way asks an entry for a name and reads none of it.
  return openApiHeldAt([...at, '']);
}
