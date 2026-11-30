/**
 * The call's own namespace: its members, what each reads, and the two
 * ways a name has no value — the call does not carry it (absent, empty
 * text in an answer), or it is no member at all (stays as written).
 */

import { describe, expect, it } from 'vitest';
import { CALL_MEMBER_FORMS, callMemberTakesName, parseCallMember, readCallMember } from '../../src/mock';
import { makeCall } from './fixtures';

const call = makeCall({
  method: 'POST',
  path: '/notes/42',
  pathValues: new Map([['id', '42']]),
  query: [
    { key: 'tag', value: 'home' },
    { key: 'tag', value: 'work' },
    { key: 'filter.name', value: 'milk' },
    { key: 'empty', value: '' },
  ],
  headers: [
    { key: 'X-Plan', value: 'pro' },
    { key: 'Accept', value: 'application/json' },
  ],
  body: '{"title":"Buy milk","done":false,"count":2,"owner":null,"tags":[{"id":"t1"}],"meta":{"by":"John Doe"}}',
});

describe('parseCallMember', () => {
  it('reads the seven members', () => {
    expect(parseCallMember('method')).toEqual({ kind: 'method' });
    expect(parseCallMember('path')).toEqual({ kind: 'path' });
    expect(parseCallMember('body')).toEqual({ kind: 'body' });
    expect(parseCallMember('path.id')).toEqual({ kind: 'path-value', name: 'id' });
    expect(parseCallMember('query.filter.name')).toEqual({ kind: 'query', name: 'filter.name' });
    expect(parseCallMember('headers.x-plan')).toEqual({ kind: 'header', name: 'x-plan' });
    expect(parseCallMember('body.tags[0].id')).toEqual({ kind: 'body-value', jsonPath: '$.tags[0].id' });
    expect(parseCallMember('body[0].id')).toEqual({ kind: 'body-value', jsonPath: '$[0].id' });
  });

  it('reads no member from another name', () => {
    for (const text of [
      '',
      'url',
      'header.x-plan',
      'query',
      'headers',
      'query.',
      'path.',
      'body.',
      'Method',
      'cookies.sid',
    ]) {
      expect(parseCallMember(text)).toBeNull();
    }
  });

  it('reads no member from a body path that does not read', () => {
    for (const text of ['body.tags[*].id', 'body.tags[0', 'body..id', 'body[x].id']) {
      expect(parseCallMember(text)).toBeNull();
    }
  });
});

describe('the forms a member is written in', () => {
  it('lists the seven in the order a picker shows them', () => {
    expect(CALL_MEMBER_FORMS.map((form) => (form.takesName ? `${form.text}.` : form.text))).toEqual([
      'method',
      'path',
      'path.',
      'query.',
      'headers.',
      'body',
      'body.',
    ]);
  });

  it('reads back every form as its own kind once its name is written', () => {
    for (const form of CALL_MEMBER_FORMS) {
      const text = form.takesName ? `${form.text}.id` : form.text;
      expect(parseCallMember(text)?.kind).toBe(form.kind);
      expect(callMemberTakesName(form.kind)).toBe(form.takesName);
    }
  });
});

describe('readCallMember', () => {
  it('reads the method, the path and the whole body', () => {
    expect(readCallMember(call, 'method')).toEqual({ kind: 'value', value: 'POST' });
    expect(readCallMember(call, 'path')).toEqual({ kind: 'value', value: '/notes/42' });
    expect(readCallMember(call, 'body')).toEqual({ kind: 'value', value: call.body });
  });

  it('reads a path value by its name', () => {
    expect(readCallMember(call, 'path.id')).toEqual({ kind: 'value', value: '42' });
    expect(readCallMember(call, 'path.noteId')).toEqual({ kind: 'absent', reason: 'not-in-call' });
    expect(readCallMember(call, 'path.constructor')).toEqual({ kind: 'absent', reason: 'not-in-call' });
  });

  it('reads the first query value by name, case kept, and an empty value as a value', () => {
    expect(readCallMember(call, 'query.tag')).toEqual({ kind: 'value', value: 'home' });
    expect(readCallMember(call, 'query.filter.name')).toEqual({ kind: 'value', value: 'milk' });
    expect(readCallMember(call, 'query.empty')).toEqual({ kind: 'value', value: '' });
    expect(readCallMember(call, 'query.Tag')).toEqual({ kind: 'absent', reason: 'not-in-call' });
  });

  it('reads a header by name, case ignored', () => {
    expect(readCallMember(call, 'headers.x-plan')).toEqual({ kind: 'value', value: 'pro' });
    expect(readCallMember(call, 'headers.ACCEPT')).toEqual({ kind: 'value', value: 'application/json' });
    expect(readCallMember(call, 'headers.authorization')).toEqual({ kind: 'absent', reason: 'not-in-call' });
  });

  it('reads a value inside a JSON body as text', () => {
    expect(readCallMember(call, 'body.title')).toEqual({ kind: 'value', value: 'Buy milk' });
    expect(readCallMember(call, 'body.done')).toEqual({ kind: 'value', value: 'false' });
    expect(readCallMember(call, 'body.count')).toEqual({ kind: 'value', value: '2' });
    expect(readCallMember(call, 'body.owner')).toEqual({ kind: 'value', value: 'null' });
    expect(readCallMember(call, 'body.tags[0].id')).toEqual({ kind: 'value', value: 't1' });
    expect(readCallMember(call, 'body.meta')).toEqual({ kind: 'value', value: '{"by":"John Doe"}' });
    expect(readCallMember(makeCall({ body: '[{"id":"n1"}]' }), 'body[0].id')).toEqual({ kind: 'value', value: 'n1' });
  });

  it('reads a body value the call does not carry as absent, and says why', () => {
    expect(readCallMember(call, 'body.missing')).toEqual({ kind: 'absent', reason: 'not-in-call' });
    expect(readCallMember(call, 'body.title.length')).toEqual({ kind: 'absent', reason: 'not-in-call' });
    expect(readCallMember(makeCall({ body: 'title=Buy+milk' }), 'body.title')).toEqual({
      kind: 'absent',
      reason: 'body-not-json',
    });
    expect(readCallMember(makeCall({ body: '' }), 'body.title')).toEqual({ kind: 'absent', reason: 'body-not-json' });
    expect(readCallMember(makeCall({ body: 'eyJ0aXRsZSI6IngifQ==', bodyEncoding: 'base64' }), 'body.title')).toEqual({
      kind: 'absent',
      reason: 'body-not-text',
    });
  });

  it('reads a name that is no member, and a body path that does not parse, as not a member', () => {
    expect(readCallMember(call, 'url')).toEqual({ kind: 'not-a-member' });
    expect(readCallMember(call, 'cookies.sid')).toEqual({ kind: 'not-a-member' });
    expect(readCallMember(call, 'body.tags[*].id')).toEqual({ kind: 'not-a-member' });
  });
});
