/**
 * asyncApiRule — how an AsyncAPI text writes its parts, by the version
 * it declares; and the operations a channel of a 2.x text writes
 * itself: where, under which name, with which messages, and which one
 * a channel still has room for.
 */

import { describe, expect, it } from 'vitest';
import {
  ASYNCAPI_NEWEST_RULE,
  ASYNCAPI_RULES,
  asyncApiChannelOperation,
  asyncApiChannelOperationKeys,
  asyncApiChannelOperationName,
  asyncApiChannelOperationRoom,
  asyncApiChannelOperations,
  asyncApiOperationMessageName,
  asyncApiOperationMessageSteps,
  asyncApiRule,
  parseAsyncApi,
} from '../../src/asyncapi';
import { numberedSpecVersion } from '../../src/spec-version';

const ruleOf = (declaration: string) => asyncApiRule(numberedSpecVersion(declaration));

describe('the rule an AsyncAPI text is read by', () => {
  it('is the newest for a 3.x text, for a newer one, and for a text that declares no version', () => {
    expect(ruleOf('3.0.0')).toBe(ASYNCAPI_NEWEST_RULE);
    expect(ruleOf('3.1.0')).toBe(ASYNCAPI_NEWEST_RULE);
    expect(ruleOf('4.0.0')).toBe(ASYNCAPI_NEWEST_RULE);
    expect(asyncApiRule(null)).toBe(ASYNCAPI_NEWEST_RULE);
    expect(ASYNCAPI_NEWEST_RULE).toMatchObject({
      inChannels: false,
      serverHost: 'host',
      serverPath: 'pathname',
      byName: false,
      parameterSchema: null,
      schemaFormatOf: null,
      ownFacts: ['info'],
    });
  });

  it('is one older rule for every 2.x text', () => {
    const older = ruleOf('2.6.0');
    expect(older).not.toBe(ASYNCAPI_NEWEST_RULE);
    expect(ruleOf('2.0.0')).toBe(older);
    expect(ruleOf('2.4.0')).toBe(older);
    expect(ASYNCAPI_RULES).toEqual([ASYNCAPI_NEWEST_RULE, older]);
    expect(older).toMatchObject({
      inChannels: true,
      serverHost: 'url',
      serverPath: null,
      byName: true,
      parameterSchema: 'schema',
      schemaFormatOf: 'payload',
      ownFacts: [],
    });
  });

  it('keeps the kinds of reusable part its version has a section for', () => {
    expect(ASYNCAPI_NEWEST_RULE.namedKinds).toHaveLength(17);
    expect(ruleOf('2.6.0').namedKinds).toEqual([
      'securitySchemes',
      'servers',
      'serverVariables',
      'channels',
      'parameters',
      'correlationIds',
      'operationTraits',
      'messageTraits',
      'serverBindings',
      'channelBindings',
      'operationBindings',
      'messageBindings',
    ]);
  });
});

describe('the operations a channel writes itself', () => {
  const older = ruleOf('2.6.0');

  it('are the ones under the words for a direction, in the order the channel writes them', () => {
    expect(asyncApiChannelOperations(older, ['description', 'subscribe', 'parameters', 'publish'])).toEqual([
      { key: 'subscribe', action: 'receive' },
      { key: 'publish', action: 'send' },
    ]);
    expect(asyncApiChannelOperation(older, 'publish')).toEqual({ key: 'publish', action: 'send' });
    expect(asyncApiChannelOperation(older, 'bindings')).toBeNull();
    expect(asyncApiChannelOperationKeys(older)).toEqual(['publish', 'subscribe']);
  });

  it('are none in a text that writes its operations in a section of their own', () => {
    expect(asyncApiChannelOperations(ASYNCAPI_NEWEST_RULE, ['publish', 'subscribe'])).toEqual([]);
    expect(asyncApiChannelOperation(ASYNCAPI_NEWEST_RULE, 'publish')).toBeNull();
    expect(asyncApiChannelOperationKeys(ASYNCAPI_NEWEST_RULE)).toEqual([]);
  });

  it('leave room for the word a channel does not write yet, the one for what a client sends first', () => {
    expect(asyncApiChannelOperationRoom(older, ['description'])).toEqual({ key: 'publish', action: 'send' });
    expect(asyncApiChannelOperationRoom(older, ['publish', 'bindings'])).toEqual({
      key: 'subscribe',
      action: 'receive',
    });
    expect(asyncApiChannelOperationRoom(older, ['subscribe'])).toEqual({ key: 'publish', action: 'send' });
    expect(asyncApiChannelOperationRoom(older, ['subscribe', 'publish'])).toBeNull();
    expect(asyncApiChannelOperationRoom(ASYNCAPI_NEWEST_RULE, ['description'])).toBeNull();
  });

  it('go by the id they say, and by their word and their channel where they say none', () => {
    expect(asyncApiChannelOperationName('publish', 'notes/commands', 'sendCreateNote')).toBe('sendCreateNote');
    expect(asyncApiChannelOperationName('subscribe', 'notes/events', null)).toBe('subscribe:notes/events');
  });

  it('write one message, or each of a list', () => {
    expect(asyncApiOperationMessageSteps(null)).toEqual([['message']]);
    expect(asyncApiOperationMessageSteps(2)).toEqual([
      ['message', 'oneOf', '0'],
      ['message', 'oneOf', '1'],
    ]);
    expect(asyncApiOperationMessageSteps(0)).toEqual([]);
  });

  it('name a message by what it says or names, and by its channel where it does neither', () => {
    expect(asyncApiOperationMessageName('notes/events', 'NoteEvent', 0, 1)).toBe('NoteEvent');
    expect(asyncApiOperationMessageName('notes/events', null, 0, 1)).toBe('notes/events.message');
    expect(asyncApiOperationMessageName('notes/events', null, 1, 2)).toBe('notes/events.message[1]');
  });
});

describe('a 2.x text in the census', () => {
  const text = `asyncapi: 2.6.0
info:
  title: Notes
  version: 1.0.0
servers:
  main:
    url: mqtt.openheaders.io:1883
    protocol: mqtt
channels:
  notes/events:
    subscribe:
      operationId: onNote
      message:
        name: noteEvent
        payload:
          type: object
    publish:
      message:
        $ref: '#/components/messages/Ask'
components:
  messages:
    Ask:
      payload:
        type: object
  securitySchemes:
    user:
      type: userPassword
  replies:
    stray:
      address:
        location: $message.header#/replyTo
`;

  it('lists a channel’s operations in the order the channel writes them', () => {
    const census = parseAsyncApi(text);
    expect(census.operations.map((operation) => [operation.name, operation.action, operation.channelName])).toEqual([
      ['onNote', 'receive', 'notes/events'],
      ['publish:notes/events', 'send', 'notes/events'],
    ]);
    expect(census.channels[0].messages.map((message) => message.name)).toEqual(['noteEvent', 'Ask']);
    expect(census.servers[0].host).toBe('mqtt.openheaders.io:1883');
  });

  it('lists the kinds of reusable part a 2.x text keeps, and no other', () => {
    const census = parseAsyncApi(text);
    expect(census.componentSections.map((section) => section.kind)).toEqual(['securitySchemes']);
    const newer = parseAsyncApi(text.replace('asyncapi: 2.6.0', 'asyncapi: 3.0.0'));
    expect(newer.componentSections.map((section) => section.kind)).toEqual(['securitySchemes', 'replies']);
  });
});
