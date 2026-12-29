/**
 * Compiled file descriptors read into the census.
 *
 * Pins the reader against a real server's bytes (the fixtures): the
 * registry a server's descriptors build is the registry the same
 * files' texts build — proto3, proto2 with groups, an edition's
 * features at a field and at the file — so a call is written from
 * either the same. Then what a descriptor says in its own way: a
 * map's entry message, the oneof a proto3 `optional` is compiled
 * into, a group, imports and their kinds, and bytes that are no
 * message at all.
 */

import {
  buildRegistry,
  decodeMessage,
  encodeMessage,
  ProtoCodecError,
  type ProtoMessage,
  type ProtoRegistry,
  type ProtoSourceFile,
  parseProto,
  readFileDescriptor,
} from '@openheaders/core/proto';
import { describe, expect, it } from 'vitest';
import {
  COMMON,
  type DescriptorFixture,
  FILEWIDE,
  LEGACY,
  LIBRARY,
  MODERN,
  SERVER_SET,
  TIMESTAMP,
} from './descriptor-fixtures';

const bytesOf = (hex: string): Uint8Array =>
  Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));

const fromServer = (fixture: DescriptorFixture): ProtoSourceFile => readFileDescriptor(bytesOf(fixture.descriptorHex));

const fromText = (fixture: DescriptorFixture): ProtoSourceFile => ({
  path: fixture.path,
  census: parseProto(fixture.text ?? ''),
});

/** A registry's own declarations, without the offsets only a text has. */
function shapeOf(registry: ProtoRegistry) {
  const own = (fullName: string): boolean => !fullName.startsWith('google.protobuf.');
  return {
    messages: [...registry.messages.values()]
      .filter((message) => own(message.fullName))
      .map((message) => ({ fullName: message.fullName, fields: message.fields, oneofs: message.oneofs })),
    enums: [...registry.enums.values()]
      .filter((entry) => own(entry.fullName))
      .map((entry) => ({ fullName: entry.fullName, values: entry.values.map((value) => [value.name, value.number]) })),
    services: registry.services,
  };
}

function messageOf(file: ProtoSourceFile, name: string): ProtoMessage {
  const message = file.census.messages.find((entry) => entry.name === name);
  if (message === undefined) throw new Error(`no message ${name}`);
  return message;
}

function fieldOf(message: ProtoMessage, name: string) {
  const field = message.fields.find((entry) => entry.name === name);
  if (field === undefined) throw new Error(`no field ${name}`);
  return field;
}

describe('readFileDescriptor — a real server’s files', () => {
  it.each([
    ['proto3, an import of its own and a well-known one', [LIBRARY, TIMESTAMP, COMMON], [LIBRARY, COMMON]],
    ['proto2 with groups, a map and a oneof', [LEGACY], [LEGACY]],
    ['an edition with features on its fields', [MODERN], [MODERN]],
    ['an edition with features for the whole file', [FILEWIDE], [FILEWIDE]],
  ])('builds the registry the text builds — %s', (_name, served, texts) => {
    const reflected = buildRegistry(served.map(fromServer));
    expect(reflected.issues).toEqual([]);
    expect(shapeOf(reflected)).toEqual(shapeOf(buildRegistry(texts.map(fromText))));
  });

  it('builds the whole set a server answered with no issue', () => {
    const registry = buildRegistry(SERVER_SET.map(fromServer));
    expect(registry.issues).toEqual([]);
    expect(registry.services.map((service) => service.fullName)).toEqual([
      'legacy.v1.Legacy',
      'modern.v1.Modern',
      'openheaders.library.v1.BookService',
      'wide.v1.Wide',
    ]);
  });

  it('reads the file’s own facts, every offset 0', () => {
    const { path, census } = fromServer(LIBRARY);
    expect(path).toBe('library.proto');
    expect(census.syntax).toBe('proto3');
    expect(census.packageName).toBe('openheaders.library.v1');
    expect(census.packageOffset).toBeNull();
    expect(census.imports).toEqual([
      { path: 'google/protobuf/timestamp.proto', modifier: 'none', offset: 0 },
      { path: 'common.proto', modifier: 'none', offset: 0 },
    ]);
    expect(census.enums.map((entry) => entry.fullName)).toEqual(['openheaders.library.v1.Genre']);
    expect(messageOf({ path, census }, 'Book').offset).toBe(0);
  });

  it('folds a map’s entry message back into its field', () => {
    const book = messageOf(fromServer(LIBRARY), 'Book');
    expect(fieldOf(book, 'chapters')).toMatchObject({
      label: 'none',
      mapKeyType: 'string',
      type: '.openheaders.library.v1.Book.Chapter',
    });
    expect(fieldOf(book, 'notes')).toMatchObject({ label: 'none', mapKeyType: 'int32', type: 'string' });
    expect(book.messages.map((nested) => nested.fullName)).toEqual(['openheaders.library.v1.Book.Chapter']);
  });

  it('leaves out the oneof a proto3 optional is compiled into', () => {
    const book = messageOf(fromServer(LIBRARY), 'Book');
    expect(fieldOf(book, 'pages')).toMatchObject({ label: 'optional', oneofName: null, presence: true });
    expect(fieldOf(book, 'image_url')).toMatchObject({ label: 'none', oneofName: 'cover', presence: false });
    expect(book.oneofs).toEqual([{ name: 'cover', offset: 0 }]);
  });

  it('reads a proto2 group as the message it declares and a delimited field of it', () => {
    const file = fromServer(LEGACY);
    const sample = messageOf(file, 'Sample');
    expect(file.census.syntax).toBe('proto2');
    expect(fieldOf(sample, 'id').label).toBe('required');
    expect(fieldOf(sample, 'detail')).toMatchObject({
      label: 'optional',
      type: '.legacy.v1.Sample.Detail',
      delimited: true,
    });
    expect(fieldOf(sample, 'item')).toMatchObject({ label: 'repeated', delimited: true });
    expect(fieldOf(sample, 'a')).toMatchObject({ label: 'none', oneofName: 'pick', presence: true });
    expect(sample.messages.map((nested) => nested.name)).toEqual(['Detail', 'Item']);
  });

  it('follows an edition’s features at a field and at the file', () => {
    const modern = messageOf(fromServer(MODERN), 'Sample');
    expect(fromServer(MODERN).census.syntax).toBe('2023');
    expect(fieldOf(modern, 'id').presence).toBe(true);
    expect(fieldOf(modern, 'count').presence).toBe(false);
    expect(fieldOf(modern, 'must')).toMatchObject({ label: 'none', presence: true });
    expect(fieldOf(modern, 'inner').delimited).toBe(true);
    expect(fieldOf(modern, 'plain').delimited).toBe(false);

    const wide = messageOf(fromServer(FILEWIDE), 'Sample');
    expect(fieldOf(wide, 'id').presence).toBe(false);
    expect(fieldOf(wide, 'kept').presence).toBe(true);
    expect(fieldOf(wide, 'inner').delimited).toBe(true);
    expect(fieldOf(wide, 'plain').delimited).toBe(false);
  });

  it('reads the four call shapes', () => {
    const [service] = fromServer(LIBRARY).census.services;
    expect(service.fullName).toBe('openheaders.library.v1.BookService');
    expect(service.rpcs.map((rpc) => [rpc.name, rpc.streaming, rpc.inputType, rpc.outputType])).toEqual([
      ['GetBook', 'unary', '.openheaders.library.v1.GetBookRequest', '.openheaders.library.v1.Book'],
      ['ListBooks', 'server-streaming', '.openheaders.library.v1.ListBooksRequest', '.openheaders.library.v1.Book'],
      ['UploadBooks', 'client-streaming', '.openheaders.library.v1.Book', '.openheaders.library.v1.GetBookRequest'],
      ['Chat', 'bidi-streaming', '.openheaders.library.v1.Book', '.openheaders.library.v1.Book'],
    ]);
  });

  it('writes a call from the server’s definition as the text’s definition writes it', () => {
    const reflected = buildRegistry([LIBRARY, TIMESTAMP, COMMON].map(fromServer));
    const written = buildRegistry([LIBRARY, COMMON].map(fromText));
    const book = {
      id: 'b-1',
      genre: 'SCIENCE',
      publishedAt: '2026-12-29T17:52:10Z',
      tags: ['field', 'guide'],
      chapters: { one: { title: 'Headers', kind: 'PROSE' } },
      notes: { '7': 'seven' },
      pages: 0,
      imageUrl: 'https://openheaders.io/cover.png',
      price: { currency: 'EUR', units: '1200' },
      isbn: '9780000000002',
      inPrint: true,
    };
    const type = 'openheaders.library.v1.Book';
    const bytes = encodeMessage(reflected, type, book);
    expect(bytes).toEqual(encodeMessage(written, type, book));
    expect(decodeMessage(reflected, type, bytes)).toEqual(book);
  });
});

// ── Descriptors made by hand: what no fixture holds ──────────────────

function varint(value: number): number[] {
  const out: number[] = [];
  let rest = BigInt.asUintN(64, BigInt(value));
  do {
    const low = Number(rest & 0x7fn);
    rest >>= 7n;
    out.push(rest > 0n ? low | 0x80 : low);
  } while (rest > 0n);
  return out;
}
const number = (field: number, value: number): number[] => [...varint(field << 3), ...varint(value)];
const nested = (field: number, bytes: number[]): number[] => [
  ...varint((field << 3) | 2),
  ...varint(bytes.length),
  ...bytes,
];
const text = (field: number, value: string): number[] => nested(field, [...new TextEncoder().encode(value)]);
const read = (...parts: number[][]): ProtoSourceFile => readFileDescriptor(Uint8Array.from(parts.flat()));

describe('readFileDescriptor — a descriptor’s own ways', () => {
  it('reads a file that declares no version as proto2, and no package as none', () => {
    const { census } = read(
      text(1, 'bare.proto'),
      nested(4, [
        ...text(1, 'Thing'),
        ...nested(2, [...text(1, 'id'), ...number(3, 1), ...number(4, 1), ...number(5, 9)]),
      ]),
    );
    expect(census.syntax).toBe('proto2');
    expect(census.packageName).toBeNull();
    expect(census.messages[0].fullName).toBe('Thing');
    expect(census.messages[0].fields[0]).toMatchObject({
      name: 'id',
      type: 'string',
      label: 'optional',
      presence: true,
    });
  });

  it('reads public and weak imports, their indexes packed or one by one', () => {
    const dependencies = [text(3, 'a.proto'), text(3, 'b.proto'), text(3, 'c.proto')];
    const kinds = (file: ProtoSourceFile) => file.census.imports.map((entry) => entry.modifier);
    expect(kinds(read(...dependencies, number(10, 1), number(11, 2)))).toEqual(['none', 'public', 'weak']);
    expect(kinds(read(...dependencies, nested(10, [0, 2])))).toEqual(['public', 'none', 'public']);
  });

  it('reads a negative enum number', () => {
    const { census } = read(
      text(2, 'openheaders.v1'),
      nested(5, [...text(1, 'Sign'), ...nested(2, [...text(1, 'MINUS'), ...number(2, -1)])]),
    );
    expect(census.enums[0]).toMatchObject({ fullName: 'openheaders.v1.Sign', values: [{ name: 'MINUS', number: -1 }] });
  });

  it('treats an edition it has no year for as an edition', () => {
    const field = [...text(1, 'id'), ...number(3, 1), ...number(4, 1), ...number(5, 9)];
    const implicit = nested(8, nested(50, number(1, 2)));
    const { census } = read(
      text(12, 'editions'),
      number(14, 99_999),
      nested(4, [...text(1, 'Thing'), ...nested(2, field)]),
      implicit,
    );
    expect(census.syntax).toBe('editions');
    expect(census.messages[0].fields[0].presence).toBe(false);
  });

  it('throws on bytes that are not a message', () => {
    expect(() => readFileDescriptor(Uint8Array.from([0x0a, 0x7f, 0x01]))).toThrow(ProtoCodecError);
    expect(() => readFileDescriptor(Uint8Array.from([0x0e, 0x00]))).toThrow(ProtoCodecError);
  });
});
