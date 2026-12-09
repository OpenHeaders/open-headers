/**
 * AsyncAPI's schemas — the places of a document where a schema in the
 * format's own dialect lists the properties it requires, and the values
 * it allows.
 *
 * Pins the contract: the place is the keyword `required` of a schema —
 * a reusable one, the payload and the headers a message writes, a
 * message trait's headers, the payload of a channel's own message, and
 * a schema written inside one — and no other keyword, no property that
 * goes by that name, no place that holds no schema; under a schema
 * format it is the wrapped schema's, in the format's own dialect alone.
 * The values a schema allows stand under the keyword `enum`, at the
 * same places and no other.
 * What a schema's type is one of is pinned through the values' door
 * (`spec-value-kinds`).
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import { readAsyncApiDocument } from '@openheaders/ui/workbench/components/specs/asyncapi-reading';
import {
  asyncApiSchemaAllowsAt,
  asyncApiSchemaRequiresAt,
} from '@openheaders/ui/workbench/components/specs/asyncapi-schemas';
import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';

function readingOf(text: string) {
  const doc = parseSpecDocument(text);
  const groups = buildAsyncApiOutline(text);
  const reading = doc === null || groups === null ? null : readAsyncApiDocument(doc, text, groups);
  if (reading === null) throw new Error('the fixture has no reader');
  return reading;
}

const requiresAt = (text: string, ...at: string[]) => asyncApiSchemaRequiresAt(readingOf(text), at);
const allows = (...path: string[]) => asyncApiSchemaAllowsAt(readingOf(NOTE_SCHEMAS), path);

const at = (...path: string[]) => requiresAt(NOTE_SCHEMAS, ...path);
const NOTE = ['components', 'schemas', 'Note'];

describe('where a schema lists the properties it requires', () => {
  it('is the keyword of a reusable schema, and of a schema written inside one', () => {
    expect(at(...NOTE, 'required')).toBe(true);
    expect(at(...NOTE, 'properties', 'either', 'required')).toBe(true);
    expect(at(...NOTE, 'properties', 'either', 'oneOf', '0', 'required')).toBe(true);
    expect(at('components', 'schemas', 'Both', 'allOf', '1', 'required')).toBe(true);
    expect(at('components', 'schemas', 'Names', 'items', 'required')).toBe(true);
  });

  it('is the keyword of the payload and the headers a message writes, a trait’s headers, and a channel’s own message’s', () => {
    expect(at('channels', 'notes', 'messages', 'created', 'payload', 'required')).toBe(true);
    expect(at('channels', 'notes', 'messages', 'created', 'headers', 'required')).toBe(true);
    expect(at('components', 'messages', 'Plain', 'payload', 'required')).toBe(true);
    expect(at('components', 'messages', 'Plain', 'headers', 'required')).toBe(true);
    expect(at('components', 'messageTraits', 'Common', 'headers', 'required')).toBe(true);
    // A trait takes no payload.
    expect(at('components', 'messageTraits', 'Common', 'payload', 'required')).toBe(false);
  });

  it('is no other keyword of a schema, and no property that goes by that name', () => {
    expect(at(...NOTE, 'type')).toBe(false);
    expect(at(...NOTE, 'properties')).toBe(false);
    expect(at(...NOTE, 'enum')).toBe(false);
    expect(at(...NOTE, 'properties', 'required')).toBe(false);
    // Under such a property the keyword is that property's schema's.
    expect(at(...NOTE, 'properties', 'required', 'required')).toBe(true);
  });

  it('is no place that holds no schema', () => {
    expect(at('required')).toBe(false);
    expect(at()).toBe(false);
    expect(at('info', 'required')).toBe(false);
    expect(at('channels', 'notes', 'required')).toBe(false);
    expect(at('channels', 'notes', 'messages', 'created', 'required')).toBe(false);
    expect(at('components', 'messages', 'Wrapped', 'required')).toBe(false);
    expect(at('components', 'schemas', 'required')).toBe(false);
    expect(at(...NOTE, 'summary', 'required')).toBe(false);
  });

  it('is the wrapped schema’s under a schema format of the format’s own, and none in another language', () => {
    const wrapped = ['components', 'messages', 'Wrapped', 'payload'];
    expect(at(...wrapped, 'schema', 'required')).toBe(true);
    // The place that wraps the schema is no schema itself.
    expect(at(...wrapped, 'required')).toBe(false);
    expect(at('components', 'messages', 'Foreign', 'payload', 'schema', 'required')).toBe(false);
    const json = NOTE_SCHEMAS.replace(
      'application/vnd.apache.avro;version=1.9.0',
      'application/schema+json;version=draft-07',
    );
    expect(json).not.toBe(NOTE_SCHEMAS);
    expect(requiresAt(json, 'components', 'messages', 'Foreign', 'payload', 'schema', 'required')).toBe(true);
  });
});

describe('where a schema lists the values it allows', () => {
  it('is the keyword of a schema, and of a schema written inside one', () => {
    expect(allows(...NOTE, 'properties', 'state', 'enum')).toBe(true);
    expect(allows(...NOTE, 'enum')).toBe(true);
    expect(allows(...NOTE, 'properties', 'either', 'oneOf', '0', 'enum')).toBe(true);
    expect(allows('components', 'schemas', 'Names', 'items', 'enum')).toBe(true);
    expect(allows('channels', 'notes', 'messages', 'created', 'payload', 'properties', 'title', 'enum')).toBe(true);
    expect(allows('components', 'messages', 'Wrapped', 'payload', 'schema', 'enum')).toBe(true);
  });

  it('is no other keyword of a schema, and no property that goes by that name', () => {
    expect(allows(...NOTE, 'required')).toBe(false);
    expect(allows(...NOTE, 'properties', 'state', 'examples')).toBe(false);
    expect(allows(...NOTE, 'properties', 'enum')).toBe(false);
    expect(allows(...NOTE, 'properties', 'enum', 'enum')).toBe(true);
  });

  it('is no place that holds no schema, and none in a schema of another language', () => {
    expect(allows('enum')).toBe(false);
    expect(allows()).toBe(false);
    // A server variable and a channel's parameter list their values by the same keyword, and are no schema.
    expect(allows('components', 'serverVariables', 'region', 'enum')).toBe(false);
    expect(allows('servers', 'production', 'variables', 'region', 'enum')).toBe(false);
    expect(allows('channels', 'notes', 'parameters', 'noteId', 'enum')).toBe(false);
    expect(allows('components', 'messages', 'Wrapped', 'payload', 'enum')).toBe(false);
    expect(allows('components', 'messages', 'Foreign', 'payload', 'schema', 'enum')).toBe(false);
  });
});
