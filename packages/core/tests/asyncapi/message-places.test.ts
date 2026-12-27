/**
 * Where an AsyncAPI text writes a message, by its rule: a reusable one
 * under its name, a channel's own under a name in a text whose channels
 * list their messages, and the one an operation is of — or each of a
 * list — in a text whose channels write their operations themselves.
 */

import { describe, expect, it } from 'vitest';
import { ASYNCAPI_NEWEST_RULE, asyncApiInMessage, asyncApiRule } from '../../src/asyncapi';
import { numberedSpecVersion } from '../../src/spec-version';

const older = asyncApiRule(numberedSpecVersion('2.6.0'));

describe('the names that lead on from a message', () => {
  it('are none for a reusable message itself, and what stands under it for a place inside', () => {
    for (const rule of [ASYNCAPI_NEWEST_RULE, older]) {
      expect(asyncApiInMessage(rule, ['components', 'messages', 'Note'])).toEqual([]);
      expect(asyncApiInMessage(rule, ['components', 'messages', 'Note', 'payload', 'type'])).toEqual([
        'payload',
        'type',
      ]);
      // The section of reusable messages is under `components` alone, and is no message itself.
      expect(asyncApiInMessage(rule, ['messages', 'Note', 'payload'])).toBeNull();
      expect(asyncApiInMessage(rule, ['components', 'messages'])).toBeNull();
      expect(asyncApiInMessage(rule, ['components', 'schemas', 'Note', 'type'])).toBeNull();
    }
  });

  it('follow a channel’s own message by its name, where the channel lists its messages', () => {
    const rule = ASYNCAPI_NEWEST_RULE;
    expect(asyncApiInMessage(rule, ['channels', 'notes', 'messages', 'created'])).toEqual([]);
    expect(asyncApiInMessage(rule, ['channels', 'notes', 'messages', 'created', 'contentType'])).toEqual([
      'contentType',
    ]);
    expect(asyncApiInMessage(rule, ['components', 'channels', 'spare', 'messages', 'kept', 'headers'])).toEqual([
      'headers',
    ]);
    expect(asyncApiInMessage(rule, ['channels', 'notes', 'messages'])).toBeNull();
    expect(asyncApiInMessage(rule, ['channels', 'notes', 'parameters', 'noteId'])).toBeNull();
    // Such a channel writes no operation, so none writes a message in it.
    expect(asyncApiInMessage(rule, ['channels', 'notes', 'publish', 'message', 'payload'])).toBeNull();
  });

  it('follow the message an operation its channel writes is of, and each of a list of them', () => {
    const publish = ['channels', 'notes/commands', 'publish'];
    expect(asyncApiInMessage(older, [...publish, 'message'])).toEqual([]);
    expect(asyncApiInMessage(older, [...publish, 'message', 'payload', 'properties', 'title'])).toEqual([
      'payload',
      'properties',
      'title',
    ]);
    expect(asyncApiInMessage(older, [...publish, 'message', 'oneOf', '1', 'contentType'])).toEqual(['contentType']);
    expect(asyncApiInMessage(older, [...publish, 'message', 'oneOf', '0'])).toEqual([]);
    expect(
      asyncApiInMessage(older, ['components', 'channels', 'spare', 'subscribe', 'message', 'headers', 'type']),
    ).toEqual(['headers', 'type']);
  });

  it('are none for what holds a list of messages, for an operation, and for any other key of a channel', () => {
    const publish = ['channels', 'notes/commands', 'publish'];
    expect(asyncApiInMessage(older, [...publish, 'message', 'oneOf'])).toBeNull();
    expect(asyncApiInMessage(older, [...publish, 'message', 'oneOf', 'first'])).toBeNull();
    expect(asyncApiInMessage(older, publish)).toBeNull();
    expect(asyncApiInMessage(older, [...publish, 'summary'])).toBeNull();
    expect(asyncApiInMessage(older, ['channels', 'notes/commands', 'bindings', 'message', 'payload'])).toBeNull();
    // A channel that writes its operations itself lists no messages under names.
    expect(asyncApiInMessage(older, ['channels', 'notes/commands', 'messages', 'created', 'payload'])).toBeNull();
    // A payload made of other schemas is a place inside its message, and no list of messages.
    expect(asyncApiInMessage(older, [...publish, 'message', 'payload', 'oneOf', '0'])).toEqual([
      'payload',
      'oneOf',
      '0',
    ]);
  });
});
