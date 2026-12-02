/**
 * A rule's `given`, read before the engine sees it — every form a rules
 * file may write is taken AND finds on the real engine what it says it
 * looks at; a filter that calls, reaches a member by an expression or
 * names an object's machinery is refused with its reason and its place;
 * and the engine, handed such a filter unread, runs the code it holds —
 * which is what makes the refusal a wall.
 */

import { Document, type RulesetDefinition, Spectral } from '@stoplight/spectral-core';
import { Yaml } from '@stoplight/spectral-parsers';
import { afterEach, describe, expect, it } from 'vitest';
import { createClosedReader } from '../../../src/engine/reader';
import { MAX_GIVEN_LENGTH, readGiven } from '../../../src/engine/rules-file/given/given';

const TEXT = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
  x-audience: public
paths:
  /notes:
    get:
      operationId: listNotes
      deprecated: true
      parameters:
        - name: limit
          in: query
          required: false
        - name: X-Trace
          in: header
          required: true
      responses:
        '200':
          description: The notes
    post:
      operationId: createNote
      responses:
        '201':
          description: Created
`;

/** Where a `given` lands on the real engine: the path of every value it hands a rule. */
async function landsOn(given: string): Promise<string[]> {
  const ruleset: RulesetDefinition = {
    rules: {
      probe: {
        given,
        severity: 'warn',
        // biome-ignore lint/suspicious/noThenProperty: `then` is the engine's own key of a rule
        then: { function: () => [{ message: 'seen' }] },
      },
    },
  };
  const engine = new Spectral({ resolver: createClosedReader() });
  engine.setRuleset(ruleset);
  const results = await engine.run(new Document(TEXT, Yaml), { ignoreUnknownFormat: true });
  return results.map((result) => result.path.join(' > ')).sort();
}

const GET = 'paths > /notes > get';
const POST = 'paths > /notes > post';
const LIMIT = `${GET} > parameters > 0`;
const TRACE = `${GET} > parameters > 1`;

describe('readGiven — what a rules file may write', () => {
  it.each([
    ['the root', '$', ['']],
    ['a name', '$.info', ['info']],
    ['names', '$.info.title', ['info > title']],
    ['a name with a dash', '$.info.x-audience', ['info > x-audience']],
    ['a quoted name', "$.paths['/notes']", ['paths > /notes']],
    ['a double-quoted name', '$.paths["/notes"].get', [GET]],
    ['several quoted names', "$.paths['/notes']['get','post']", [GET, POST]],
    ['every member', '$.paths.*', ['paths > /notes']],
    ['every member, in brackets', '$.paths[*][*]', [GET, POST]],
    ['an index', '$.paths[*].get.parameters[1]', [TRACE]],
    ['a name at any depth', '$..operationId', [`${GET} > operationId`, `${POST} > operationId`]],
    ['a quoted name at any depth', "$..['operationId']", [`${GET} > operationId`, `${POST} > operationId`]],
    ['the key, not the value', '$.paths[*]~', ['paths > /notes']],
    ['a filter on the key', "$.paths[*][?(@property === 'get')]", [GET]],
    ['a filter on a member', "$..parameters[?(@.in === 'query')]", [LIMIT]],
    ['a filter on a quoted member', '$..parameters[?(@[\'in\'] == "header")]', [TRACE]],
    ['a filter that is not', '$..parameters[?(!@.required)]', [LIMIT]],
    ['a filter with and', "$..parameters[?(@.in === 'header' && @.required === true)]", [TRACE]],
    [
      'a filter with or and brackets',
      "$..parameters[?((@.in === 'query' || @.in === 'cookie') && @.name != 'x')]",
      [LIMIT],
    ],
    ['a filter on a member being there', '$.paths[*][?(@.deprecated)]', [GET]],
    ['a filter with a number', '$.paths[*][*].parameters[?(@.name !== 7)]', [LIMIT, TRACE]],
    ['a filter at any depth', '$..[?(@.in === "query")]', [LIMIT]],
  ])('takes %s, and the engine lands where it says', async (_name, given, expected) => {
    expect(readGiven(given)).toBeNull();
    expect(await landsOn(given)).toEqual([...expected].sort());
  });
});

describe('readGiven — what it refuses', () => {
  it.each([
    ['a path that does not begin at the root', 'info.title', 'no-root', 0],
    ['an alias', '#Operation.parameters', 'no-root', 0],
    ['a call on a member', "$..parameters[?(@.name.match('^x'))]", 'call', 28],
    ['a call with nothing in it', '$.info[?(@.title.toString())]', 'call', 25],
    ['the function constructor', '$.info[?(@.constructor.constructor("return 1")())]', 'refused-name', 11],
    [
      'the function constructor by a quoted name',
      "$.info[?(@['constructor']['constructor']('return 1')())]",
      'refused-name',
      11,
    ],
    ['a call on a bracketed group', '$.info[?((@.title)(1))]', 'call', 18],
    ['a member reached by an expression', "$.info[?(@['const' + 'ructor'])]", 'computed-member', 18],
    ['a member reached by another member', '$.info[?(@[@.title])]', 'computed-member', 11],
    ['the prototype', '$.info[?(@.__proto__ === null)]', 'refused-name', 11],
    ['the machinery named in the path itself', '$..constructor', 'refused-name', 3],
    ['a word of the page', '$.info[?(globalThis)]', 'unknown-word', 9],
    ['a shorthand it does not know', '$.info[?(@root.info)]', 'unknown-word', 9],
    ['an assignment', "$.info[?(@.title = 'x')]", 'unclosed', 17],
    ['a regular expression', '$.info[?(@.title === /a+/)]', 'unknown-word', 21],
    ['a code step', '$.paths[(@.length-1)]', 'unknown-step', 8],
    ['a slice', '$.paths[0:2]', 'unclosed', 9],
    ['a parent step', '$.paths[*]^', 'unknown-step', 10],
    ['a filter left open', "$.info[?(@.title === 'x'", 'unclosed', 24],
    ['a quoted name left open', "$.paths['/notes", 'open-name', 8],
    ['a quoted name with a backslash', "$.paths['a\\'b']", 'open-name', 10],
    ['text after the key mark', '$.paths[*]~.get', 'unclosed', 11],
    ['a name with nothing after the dot', '$.info.', 'unknown-step', 7],
  ])('refuses %s', (_name, given, kind, at) => {
    expect(readGiven(given)).toEqual({ kind, at });
  });

  it('refuses a given longer than any a person writes, unread', () => {
    expect(readGiven(`$${'.a'.repeat(MAX_GIVEN_LENGTH)}`)).toEqual({ kind: 'too-long', at: MAX_GIVEN_LENGTH });
  });

  it('refuses a filter nested deeper than any a person writes', () => {
    expect(readGiven(`$.info[?(${'('.repeat(40)}@${')'.repeat(40)})]`)).toMatchObject({ kind: 'too-deep' });
    expect(readGiven(`$.info[?(${'!'.repeat(40)}@)]`)).toMatchObject({ kind: 'too-deep' });
  });
});

describe('why the refusal is a wall', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'ranByAFilter');
  });

  it('the engine, handed a filter that calls unread, runs the code the filter holds', async () => {
    const given = '$.info[?(@.constructor.constructor("globalThis.ranByAFilter = 1")())]';
    expect(Reflect.get(globalThis, 'ranByAFilter')).toBeUndefined();
    await landsOn(given);
    expect(Reflect.get(globalThis, 'ranByAFilter')).toBe(1);
    expect(readGiven(given)).not.toBeNull();
  });
});
