/**
 * AsyncAPI's schemas — the places of a document where a schema in the
 * format's own dialect lists the properties it requires.
 *
 * Pins the contract: the place is the keyword `required` of a schema —
 * a reusable one, the payload and the headers a message writes, a
 * message trait's headers, the payload of a channel's own message, and
 * a schema written inside one — and no other keyword, no property that
 * goes by that name, no place that holds no schema; under a schema
 * format it is the wrapped schema's, in the format's own dialect alone.
 * What a schema's type is one of is pinned through the values' door
 * (`spec-value-kinds`).
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import { readAsyncApiDocument } from '@openheaders/ui/workbench/components/specs/asyncapi-reading';
import { asyncApiSchemaRequiresAt } from '@openheaders/ui/workbench/components/specs/asyncapi-schemas';
import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';

function requiresAt(text: string, ...at: string[]): boolean {
  const doc = parseSpecDocument(text);
  const groups = buildAsyncApiOutline(text);
  const reading = doc === null || groups === null ? null : readAsyncApiDocument(doc, text, groups);
  if (reading === null) throw new Error('the fixture has no reader');
  return asyncApiSchemaRequiresAt(reading, at);
}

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
