/**
 * A schema read whole, as JSON (`spec-json`): every reference to a part
 * of the same text followed and written in the reference's place, and
 * where one stays as written.
 */

import { schemaTypeWord, specJson, wholeSchema } from '@openheaders/ui/workbench/components/specs/spec-json';
import { describe, expect, it } from 'vitest';

const ID = '#/components/schemas/Id';
const NOTE = '#/components/schemas/Note';

const ROOT = {
  components: {
    schemas: {
      Id: { type: 'string', format: 'uuid' },
      Note: {
        type: 'object',
        required: ['id'],
        properties: { id: { $ref: ID }, parent: { $ref: NOTE } },
      },
      Page: {
        type: 'object',
        properties: { items: { type: 'array', items: { $ref: NOTE } }, next: { type: ['string', 'null'] } },
      },
    },
  },
};

const whole = (schema: unknown, from?: readonly string[]) => wholeSchema(ROOT, schema, from);

describe('a schema read whole', () => {
  it('writes every part it names in the name’s place, down through what that part names', () => {
    expect(whole({ $ref: '#/components/schemas/Page' })).toEqual({
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id'],
            properties: { id: { type: 'string', format: 'uuid' }, parent: { $ref: NOTE } },
          },
        },
        next: { type: ['string', 'null'] },
      },
    });
  });

  it('leaves a reference as written where following it comes back to a part already being read', () => {
    // A schema that names itself is read once: the name stands where it would be read again.
    const note = whole({ $ref: NOTE });
    expect(note).toMatchObject({ properties: { parent: { $ref: NOTE } } });
    // A part's own schema says the references that lead to it, so its own name stays a name at once.
    expect(whole(ROOT.components.schemas.Note, [NOTE])).toEqual({
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string', format: 'uuid' }, parent: { $ref: NOTE } },
    });
  });

  it('stands what a schema says beside a reference over what the part says', () => {
    expect(whole({ $ref: ID, description: 'Whose note', format: 'ulid' })).toEqual({
      type: 'string',
      format: 'ulid',
      description: 'Whose note',
    });
  });

  it('leaves as written a reference to another file, and one that leads to nothing', () => {
    expect(whole({ items: { $ref: './people.yaml#/Person' } })).toEqual({ items: { $ref: './people.yaml#/Person' } });
    expect(whole({ $ref: '#/components/schemas/Gone' })).toEqual({ $ref: '#/components/schemas/Gone' });
  });

  it('reads a reference only where a schema stands: data is kept, and a name is a name whatever it spells', () => {
    const data = { example: { $ref: ID }, default: { $ref: ID }, enum: [{ $ref: ID }], const: { $ref: ID } };
    expect(whole(data)).toEqual(data);
    // Under a map of names, a name that spells a keyword is a schema's still, and one that spells `$ref` no reference.
    expect(whole({ properties: { example: { $ref: ID }, $ref: { type: 'boolean' } } })).toEqual({
      properties: { example: { type: 'string', format: 'uuid' }, $ref: { type: 'boolean' } },
    });
  });

  it('stops following once a reading has grown past what a view can hold', () => {
    const wide = whole({ allOf: Array.from({ length: 25_000 }, () => ({ $ref: ID })) });
    const parts = (wide as { allOf: unknown[] }).allOf;
    expect(parts).toHaveLength(25_000);
    expect(parts[0]).toEqual({ type: 'string', format: 'uuid' });
    expect(parts.at(-1)).toEqual({ $ref: ID });
  });
});

describe('what a code view reads of a value', () => {
  it('is its JSON, two spaces a step; nothing for what JSON has no writing of', () => {
    expect(specJson({ type: 'string' })).toBe('{\n  "type": "string"\n}');
    expect(specJson('id,title\n')).toBe('"id,title\\n"');
    expect(specJson(undefined)).toBeUndefined();
  });

  it('says a schema’s type in a word, several where it says a list', () => {
    expect(schemaTypeWord({ type: 'object' })).toBe('object');
    expect(schemaTypeWord({ type: ['string', 'null'] })).toBe('string | null');
    expect(schemaTypeWord({ oneOf: [] })).toBeUndefined();
    expect(schemaTypeWord(undefined)).toBeUndefined();
  });
});
