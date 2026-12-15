/**
 * What an OpenAPI document writes in place, found by the way the format
 * itself leads there — for what is said of the document as a whole,
 * whichever of it a collection is made from: an example of a content
 * type the import passes over is the document's all the same, and so is
 * the list of parameters of an operation a choice leaves out.
 *
 * The way starts at the document's paths, its webhooks and its reusable
 * parts, and goes down by what each object holds: a path item its
 * parameters and its operations (`openapi-operations`); an operation
 * its parameters, its request body, its responses and its callbacks; a
 * callback a path item under each address; a response its headers and
 * its content; a parameter, a header and a content type the examples
 * each gives by name. An entry written as a reference is another
 * place's to say: it is read where it is written, once — a content type
 * among them, where the document keeps its content types as reusable
 * parts too (`openapi-bodies`).
 *
 * A list of parameters is met where a path item and an operation write
 * one: an operation's with the list of the path item it is of, which a
 * call of it takes too. Its items are as written, a reference among
 * them as it stands.
 *
 * A place is said as a report says one (`report`): names after a dot, a
 * list's item and a content type in brackets.
 */

import { OPENAPI_REUSABLE_CONTENT_SECTION, type OpenApiBodyRule } from '../../openapi-bodies';
import {
  OPENAPI_ADDITIONAL_OPERATIONS,
  type OpenApiOperationRule,
  openApiOperationPlaces,
} from '../../openapi-operations';
import { isRecord } from '../data-scan/json';

/** What the way goes by: how the document's path items write their operations, and what its bodies say. */
export interface OpenApiWrittenRules {
  operations: OpenApiOperationRule;
  bodies: OpenApiBodyRule;
}

export interface OpenApiWrittenExample {
  /** Where the example is written. */
  path: string;
  example: Record<string, unknown>;
}

export interface OpenApiWrittenParameters {
  /** Where the list is written. */
  path: string;
  parameters: readonly unknown[];
  /** The list of the path item an operation's list is of; none for a path item's own. */
  shared: readonly unknown[];
}

type Written = Record<string, unknown>;

/** What the way meets, each said where it is written. */
interface Met {
  example?(path: string, example: Written): void;
  parameters?(path: string, parameters: readonly unknown[], shared: readonly unknown[]): void;
}

/** An object written where it stands; undefined for a reference, and for what is no object. */
function inPlace(value: unknown): Written | undefined {
  return isRecord(value) && typeof value.$ref !== 'string' ? value : undefined;
}

/** The entries of a map that are each written where they stand, by name. */
function entriesOf(map: unknown): [string, Written][] {
  if (!isRecord(map)) return [];
  return Object.entries(map).flatMap(([name, value]): [string, Written][] => {
    const written = inPlace(value);
    return written !== undefined ? [[name, written]] : [];
  });
}

function listOf(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Go the way through a document, saying what is met in the order the way meets it. */
function walk(doc: Written, { operations, bodies }: OpenApiWrittenRules, met: Met): void {
  function examplesOf(holder: Written, path: string): void {
    for (const [name, example] of entriesOf(holder.examples)) met.example?.(`${path}.examples.${name}`, example);
  }

  function contentOf(holder: Written, path: string): void {
    for (const [type, media] of entriesOf(holder.content)) examplesOf(media, `${path}.content['${type}']`);
  }

  /** A parameter or a header: the examples it gives itself, and those of a content type it is offered in. */
  function carried(entry: Written, path: string): void {
    examplesOf(entry, path);
    contentOf(entry, path);
  }

  /** The list of parameters a holder writes, with the list `shared` with it, then each parameter of it. */
  function parametersOf(holder: Written, path: string, shared: readonly unknown[]): void {
    if (!Array.isArray(holder.parameters)) return;
    met.parameters?.(`${path}.parameters`, holder.parameters, shared);
    holder.parameters.forEach((raw: unknown, index) => {
      const parameter = inPlace(raw);
      if (parameter !== undefined) carried(parameter, `${path}.parameters[${index}]`);
    });
  }

  function response(entry: Written, path: string): void {
    for (const [name, header] of entriesOf(entry.headers)) carried(header, `${path}.headers.${name}`);
    contentOf(entry, path);
  }

  function operation(entry: Written, path: string, shared: readonly unknown[]): void {
    parametersOf(entry, path, shared);
    const body = inPlace(entry.requestBody);
    if (body !== undefined) contentOf(body, `${path}.requestBody`);
    for (const [status, said] of entriesOf(entry.responses)) response(said, `${path}.responses['${status}']`);
    for (const [name, callback] of entriesOf(entry.callbacks)) callbackOf(callback, `${path}.callbacks.${name}`);
  }

  function pathItem(item: Written, path: string): void {
    parametersOf(item, path, []);
    const others: Written = isRecord(item[OPENAPI_ADDITIONAL_OPERATIONS]) ? item[OPENAPI_ADDITIONAL_OPERATIONS] : {};
    for (const { names, method } of openApiOperationPlaces(operations, Object.keys(item), Object.keys(others))) {
      const written = inPlace(names.length === 1 ? item[names[0]] : others[method]);
      if (written !== undefined) operation(written, `${path}.${names.join('.')}`, listOf(item.parameters));
    }
  }

  function callbackOf(callback: Written, path: string): void {
    for (const [address, item] of entriesOf(callback)) pathItem(item, `${path}['${address}']`);
  }

  function reusable(kind: string, read: (entry: Written, path: string) => void): void {
    const components: Written = isRecord(doc.components) ? doc.components : {};
    for (const [name, entry] of entriesOf(components[kind])) read(entry, `components.${kind}.${name}`);
  }

  for (const [name, item] of entriesOf(doc.paths)) pathItem(item, `paths.${name}`);
  for (const [name, item] of entriesOf(doc.webhooks)) pathItem(item, `webhooks.${name}`);
  reusable('examples', (example, path) => {
    met.example?.(path, example);
  });
  reusable('parameters', carried);
  reusable('headers', carried);
  reusable('requestBodies', contentOf);
  if (bodies.reusableContent) reusable(OPENAPI_REUSABLE_CONTENT_SECTION, examplesOf);
  reusable('responses', response);
  reusable('callbacks', callbackOf);
  reusable('pathItems', pathItem);
}

/** Every example a document writes in place, in the order the way meets them. */
export function openApiExamplesWritten(doc: Written, rules: OpenApiWrittenRules): OpenApiWrittenExample[] {
  const found: OpenApiWrittenExample[] = [];
  walk(doc, rules, {
    example(path, example) {
      found.push({ path, example });
    },
  });
  return found;
}

/** Every list of parameters a path item and an operation of a document write, in the order the way meets them. */
export function openApiParameterListsWritten(doc: Written, rules: OpenApiWrittenRules): OpenApiWrittenParameters[] {
  const found: OpenApiWrittenParameters[] = [];
  walk(doc, rules, {
    parameters(path, parameters, shared) {
      found.push({ path, parameters, shared });
    },
  });
  return found;
}
