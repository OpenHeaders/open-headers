/**
 * A definition read into its registry, from either of its two sources.
 *
 * Pins the one reader every consumer asks: a spec's texts and the files
 * a real server answered (the descriptor fixtures) give the same
 * registry, so a method list and a call read alike whichever source a
 * request stands on; a file that does not read is named and left out
 * while the rest still builds; and nothing throws.
 */

import { encodeMessage, type ProtoRegistry, readProtoDefinition } from '@openheaders/core/proto';
import { encodeBase64Bytes } from '@openheaders/core/utils';
import { describe, expect, it } from 'vitest';
import { COMMON, type DescriptorFixture, LIBRARY, SERVER_SET, TIMESTAMP } from './descriptor-fixtures';

const bytesOf = (hex: string): Uint8Array =>
  Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));

const served = (fixture: DescriptorFixture) => ({
  name: fixture.path,
  descriptorBase64: encodeBase64Bytes(bytesOf(fixture.descriptorHex)),
});

const text = (fixture: DescriptorFixture) => ({ fileName: fixture.path, content: fixture.text ?? '' });

/** A registry's own services and message names — what a method list and a call read. */
function shapeOf(registry: ProtoRegistry) {
  return {
    services: registry.services,
    messages: [...registry.messages.keys()].filter((name) => !name.startsWith('google.protobuf.')).sort(),
  };
}

describe('readProtoDefinition', () => {
  it('reads a spec’s texts and a server’s files into the same registry', () => {
    const fromTexts = readProtoDefinition({ kind: 'texts', files: [text(LIBRARY), text(COMMON)] });
    const fromServer = readProtoDefinition({
      kind: 'descriptors',
      files: [served(LIBRARY), served(TIMESTAMP), served(COMMON)],
    });

    expect(fromTexts.failures).toEqual([]);
    expect(fromServer.failures).toEqual([]);
    expect(fromServer.registry.issues).toEqual([]);
    expect(shapeOf(fromServer.registry)).toEqual(shapeOf(fromTexts.registry));
  });

  it('writes a call the same from either source', () => {
    const fromTexts = readProtoDefinition({ kind: 'texts', files: [text(LIBRARY), text(COMMON)] }).registry;
    const fromServer = readProtoDefinition({
      kind: 'descriptors',
      files: [served(LIBRARY), served(TIMESTAMP), served(COMMON)],
    }).registry;
    const rpc = fromServer.services[0]?.rpcs[0];
    if (rpc === undefined || rpc.inputType === null) throw new Error('the library holds no method');

    expect([...encodeMessage(fromServer, rpc.inputType, {})]).toEqual([...encodeMessage(fromTexts, rpc.inputType, {})]);
  });

  it('reads the whole set a server answered', () => {
    const { registry, failures } = readProtoDefinition({ kind: 'descriptors', files: SERVER_SET.map(served) });

    expect(failures).toEqual([]);
    expect(registry.issues).toEqual([]);
    expect(registry.services).toHaveLength(4);
  });

  it('names a text that does not parse and builds the rest', () => {
    const { registry, failures } = readProtoDefinition({
      kind: 'texts',
      files: [text(COMMON), { fileName: 'broken.proto', content: 'message {' }],
    });

    expect(failures).toHaveLength(1);
    expect(failures[0]?.path).toBe('broken.proto');
    expect(failures[0]?.message).not.toBe('');
    expect(shapeOf(registry).messages).toEqual(
      shapeOf(readProtoDefinition({ kind: 'texts', files: [text(COMMON)] }).registry).messages,
    );
  });

  it('names a server’s file that is not base64, and one whose bytes are no message, by the name it came under', () => {
    const { registry, failures } = readProtoDefinition({
      kind: 'descriptors',
      files: [
        served(COMMON),
        { name: 'not-base64.proto', descriptorBase64: '***' },
        { name: 'no-message.proto', descriptorBase64: encodeBase64Bytes(Uint8Array.from([0x0a, 0x7f, 0x01])) },
      ],
    });

    expect(failures.map((failure) => failure.path)).toEqual(['not-base64.proto', 'no-message.proto']);
    expect(shapeOf(registry).messages.length).toBeGreaterThan(0);
  });

  it('reads no file at all as an empty registry', () => {
    const { registry, failures } = readProtoDefinition({ kind: 'descriptors', files: [] });

    expect(failures).toEqual([]);
    expect(registry.services).toEqual([]);
  });
});
