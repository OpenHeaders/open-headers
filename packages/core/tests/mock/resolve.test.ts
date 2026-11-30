/**
 * The one resolve pass: a call's own values, a generated value, a handed
 * value by the reference's own text — each substituted once, a name
 * nothing answers left as written.
 */

import { describe, expect, it } from 'vitest';
import { type MockValues, resolveForCall } from '../../src/mock';
import type { DynamicRuntime } from '../../src/variables';
import { makeCall } from './fixtures';

const call = makeCall({
  method: 'POST',
  path: '/notes/42',
  query: [{ key: 'tag', value: 'home' }],
  headers: [{ key: 'X-Plan', value: 'pro' }],
  body: '{"title":"Buy milk","by":"John Doe"}',
});

const values: MockValues = new Map([
  ['host', 'openheaders.io'],
  ['env.host', 'staging.openheaders.io'],
  ['vault.key', 's3cret'],
]);

const dynamic: DynamicRuntime = { now: () => 1_700_000_000_000, random: () => 0, uuid: () => 'uuid-1' };

describe('resolveForCall', () => {
  it("puts the call's own values in", () => {
    expect(resolveForCall('{{call.method}} {{call.path}} #{{call.path.id}}', call, values)).toBe('POST /notes/42 #42');
    expect(resolveForCall('{{call.query.tag}}/{{call.headers.x-plan}}', call, values)).toBe('home/pro');
    expect(resolveForCall('{"title":"{{call.body.title}}"}', call, values)).toBe('{"title":"Buy milk"}');
  });

  it('puts empty text where the call does not carry the member', () => {
    expect(resolveForCall('[{{call.query.page}}]', call, values)).toBe('[]');
    expect(resolveForCall('[{{call.body.title}}]', makeCall({ body: 'title=x' }), values)).toBe('[]');
  });

  it('leaves a call name that is no member as written', () => {
    expect(resolveForCall('{{call.url}} {{call.cookies.sid}}', call, values)).toBe('{{call.url}} {{call.cookies.sid}}');
  });

  it("puts a handed value in by the reference's own text", () => {
    expect(resolveForCall('https://{{host}}/x', call, values)).toBe('https://openheaders.io/x');
    expect(resolveForCall('https://{{env.host}}/x', call, values)).toBe('https://staging.openheaders.io/x');
    expect(resolveForCall('{{ vault.key }}', call, values)).toBe('s3cret');
  });

  it('leaves a name the map does not hold as written, an inherited name too', () => {
    expect(resolveForCall('{{env.missing}} {{other}} {{constructor}}', call, values)).toBe(
      '{{env.missing}} {{other}} {{constructor}}',
    );
    expect(resolveForCall('{{nope.x}} {{}} {{env.}}', call, values)).toBe('{{nope.x}} {{}} {{env.}}');
  });

  it('makes a generated value itself, fresh each time it is written', () => {
    let n = 0;
    const counting: DynamicRuntime = { ...dynamic, uuid: () => `uuid-${++n}` };
    expect(resolveForCall('{{dynamic.uuid}} {{dynamic.uuid}}', call, values, counting)).toBe('uuid-1 uuid-2');
    expect(resolveForCall('{{dynamic.timestamp}}', call, values, dynamic)).toBe('1700000000');
    expect(resolveForCall('{{dynamic.nope}}', call, values, dynamic)).toBe('{{dynamic.nope}}');
  });

  it('never reads a substituted value again', () => {
    const echo = makeCall({ body: '{{vault.key}}', query: [{ key: 'q', value: '{{call.body}}' }] });
    expect(resolveForCall('{{call.body}}', echo, values)).toBe('{{vault.key}}');
    expect(resolveForCall('{{call.query.q}}', echo, values)).toBe('{{call.body}}');
    expect(resolveForCall('{{ref}}', call, new Map([['ref', '{{vault.key}}']]))).toBe('{{vault.key}}');
  });

  it('keeps a value with a dollar sign to the letter', () => {
    expect(resolveForCall('{{price}}', call, new Map([['price', "$& $1 $$ $'"]]))).toBe("$& $1 $$ $'");
  });
});
