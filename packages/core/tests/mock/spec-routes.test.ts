import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  matchRoute,
  neverGivenAnswerUids,
  planSpecRoutes,
  routePathOfTemplate,
  type SpecOperation,
  type SpecResponse,
  selectAnswer,
} from '../../src/mock';
import { MockRouteSchema } from '../../src/schemas/mock';
import { makeAnswer, makeCall, makeListRoute, makeRoute } from './fixtures';

function makeResponse(overrides: Partial<SpecResponse> = {}): SpecResponse {
  return {
    name: '200 OK',
    status: 200,
    headers: [{ key: 'Content-Type', value: 'application/json' }],
    headersWithoutValue: 0,
    body: '{"id":42,"status":"open"}',
    bodyFrom: 'written',
    ...overrides,
  };
}

function makeOperation(overrides: Partial<SpecOperation> = {}): SpecOperation {
  return { method: 'get', path: '/orders/{id}', responses: [makeResponse()], ...overrides };
}

/** Uids in the order they are asked for: `uid00001`, `uid00002`, … */
function minter(): () => string {
  let n = 0;
  return () => {
    n += 1;
    return `uid${String(n).padStart(5, '0')}`;
  };
}

describe('routePathOfTemplate', () => {
  it('writes each templated value as a path value and keeps what follows it in its segment', () => {
    expect(routePathOfTemplate('/orders/{id}')).toBe('/orders/:id');
    expect(routePathOfTemplate('/orders/{order-id}/lines/{line_id}')).toBe('/orders/:order-id/lines/:line_id');
    expect(routePathOfTemplate('/files/{name}.json')).toBe('/files/:name.json');
    expect(routePathOfTemplate('/orders/{id}:cancel')).toBe('/orders/:id:cancel');
  });

  it('keeps a path of literals, the root, and reads one trailing slash as none', () => {
    expect(routePathOfTemplate('/orders')).toBe('/orders');
    expect(routePathOfTemplate('/')).toBe('/');
    expect(routePathOfTemplate('/orders/')).toBe('/orders');
    expect(routePathOfTemplate('/files:batchGet')).toBe('/files:batchGet');
  });

  it('writes a literal decoded, as a route holds it against a call', () => {
    expect(routePathOfTemplate('/caf%C3%A9/{id}')).toBe('/café/:id');
  });

  it('names no path where a route so written would not take the calls', () => {
    // Two values in one segment; a value whose name a route cannot write; a name a route would read on past.
    expect(routePathOfTemplate('/report/{from}-{to}')).toBeNull();
    expect(routePathOfTemplate('/orders/{order.id}')).toBeNull();
    expect(routePathOfTemplate('/files/{name}json')).toBeNull();
    // A literal a route reads as a value; a blank segment; a path with no leading slash; a literal that holds a slash.
    expect(routePathOfTemplate('/orders/:id')).toBeNull();
    expect(routePathOfTemplate('/orders//lines')).toBeNull();
    expect(routePathOfTemplate('orders')).toBeNull();
    expect(routePathOfTemplate('/a%2Fb')).toBeNull();
  });
});

describe('planSpecRoutes', () => {
  it('makes an operation a route of its method and path, with every response an answer', () => {
    const [plan] = planSpecRoutes(
      [],
      [
        makeOperation({
          responses: [
            makeResponse(),
            makeResponse({ name: '404 Not found', status: 404, body: '{"error":"not found"}' }),
          ],
        }),
      ],
      minter(),
    );
    expect(plan).toEqual({
      method: 'GET',
      path: '/orders/:id',
      standing: 'new',
      route: {
        uid: 'uid00005',
        kind: 'answers',
        method: 'GET',
        path: '/orders/:id',
        answers: [
          {
            uid: 'uid00001',
            name: '200 OK',
            when: [],
            status: 200,
            headers: [{ uid: 'uid00002', key: 'Content-Type', value: 'application/json' }],
            body: '{"id":42,"status":"open"}',
          },
          {
            uid: 'uid00003',
            name: '404 Not found',
            when: [],
            status: 404,
            headers: [{ uid: 'uid00004', key: 'Content-Type', value: 'application/json' }],
            body: '{"error":"not found"}',
          },
        ],
      },
      answers: [
        { uid: 'uid00001', status: 200, name: '200 OK', bodyFrom: 'written' },
        { uid: 'uid00003', status: 404, name: '404 Not found', bodyFrom: 'written' },
      ],
      headersLeftOut: 0,
      responsesLeftOut: 0,
      behindList: false,
    });
    expect(plan.standing === 'new' && v.is(MockRouteSchema, plan.route)).toBe(true);
  });

  it('leads with the lowest success, so the mock gives it, and keeps the rest in the document’s order', () => {
    const [plan] = planSpecRoutes(
      [],
      [
        makeOperation({
          responses: [
            makeResponse({ name: '404 Not found', status: 404 }),
            makeResponse({ name: '201 Created', status: 201 }),
            makeResponse({ name: '200 OK · first', status: 200 }),
            makeResponse({ name: '500 Failed', status: 500 }),
            makeResponse({ name: '200 OK · second', status: 200 }),
          ],
        }),
      ],
      minter(),
    );
    if (plan.standing !== 'new') throw new Error('expected a new route');
    expect(plan.answers.map((answer) => answer.name)).toEqual([
      '200 OK · first',
      '200 OK · second',
      '404 Not found',
      '201 Created',
      '500 Failed',
    ]);
    // A call gets the first; every other is there and never given until it is moved or given a "When".
    const call = makeCall({ path: '/orders/42' });
    expect(selectAnswer(plan.route.answers, call)?.name).toBe('200 OK · first');
    expect(neverGivenAnswerUids(plan.route.answers).size).toBe(4);
  });

  it('keeps the document’s order where no response is a success', () => {
    const [plan] = planSpecRoutes(
      [],
      [
        makeOperation({
          responses: [
            makeResponse({ name: '404 Not found', status: 404 }),
            makeResponse({ name: '302 Found', status: 302 }),
          ],
        }),
      ],
      minter(),
    );
    expect(plan.standing === 'new' && plan.answers.map((answer) => answer.status)).toEqual([404, 302]);
  });

  it('carries where each body comes from, and a response with no body as an empty answer', () => {
    const [plan] = planSpecRoutes(
      [],
      [
        makeOperation({
          method: 'delete',
          responses: [
            makeResponse({ name: '204 Deleted', status: 204, headers: [], body: '', bodyFrom: 'none' }),
            makeResponse({ name: '200 OK', status: 200, body: '{"id":0}', bodyFrom: 'schema' }),
          ],
        }),
      ],
      minter(),
    );
    if (plan.standing !== 'new') throw new Error('expected a new route');
    expect(plan.method).toBe('DELETE');
    expect(plan.answers.map(({ status, bodyFrom }) => [status, bodyFrom])).toEqual([
      [200, 'schema'],
      [204, 'none'],
    ]);
    expect(plan.route.answers[1]).toMatchObject({ status: 204, headers: [], body: '' });
  });

  it('leaves out the headers an answer does not repeat and the ones the document names with no value, counted', () => {
    const [plan] = planSpecRoutes(
      [],
      [
        makeOperation({
          responses: [
            makeResponse({
              headers: [
                { key: 'Content-Type', value: 'application/json' },
                { key: 'Set-Cookie', value: 'session=1' },
                { key: 'Access-Control-Allow-Origin', value: '*' },
                { key: 'X-Rate-Limit', value: '60' },
              ],
              headersWithoutValue: 2,
            }),
          ],
        }),
      ],
      minter(),
    );
    if (plan.standing !== 'new') throw new Error('expected a new route');
    expect(plan.route.answers[0]).toMatchObject({
      headers: [
        { key: 'Content-Type', value: 'application/json' },
        { key: 'X-Rate-Limit', value: '60' },
      ],
    });
    expect(plan.headersLeftOut).toBe(4);
  });

  it('counts the responses written under no status number and makes no answer of them', () => {
    const [plan] = planSpecRoutes(
      [],
      [
        makeOperation({
          responses: [
            makeResponse(),
            makeResponse({ name: 'default', status: 0 }),
            makeResponse({ name: '4XX', status: 0 }),
          ],
        }),
      ],
      minter(),
    );
    expect(plan).toMatchObject({ standing: 'new', responsesLeftOut: 2 });
    expect(plan.standing === 'new' && plan.answers).toHaveLength(1);
  });

  it('leaves out an operation whose responses name no status, and one that documents none', () => {
    const plans = planSpecRoutes(
      [],
      [
        makeOperation({ path: '/health', responses: [makeResponse({ name: 'default', status: 0 })] }),
        makeOperation({ path: '/ping', responses: [] }),
        makeOperation({ path: '/early', responses: [makeResponse({ name: '103 Early hints', status: 103 })] }),
      ],
      minter(),
    );
    expect(plans).toEqual([
      { method: 'GET', path: '/health', standing: 'left-out', reason: 'status' },
      { method: 'GET', path: '/ping', standing: 'left-out', reason: 'status' },
      { method: 'GET', path: '/early', standing: 'left-out', reason: 'status' },
    ]);
  });

  it('leaves out an operation whose path no route takes, under the path as the document writes it', () => {
    expect(planSpecRoutes([], [makeOperation({ path: '/report/{from}-{to}' })], minter())).toEqual([
      { method: 'GET', path: '/report/{from}-{to}', standing: 'left-out', reason: 'path' },
    ]);
  });

  it('leaves a route the mock holds as it stands, whatever its value is called, and adds what the mock lacks', () => {
    const held = makeRoute({
      path: '/orders/:orderId',
      answers: [makeAnswer({ name: 'Edited by hand', body: '{"mine":true}' })],
    });
    const plans = planSpecRoutes(
      [held],
      [makeOperation(), makeOperation({ method: 'post', path: '/orders' }), makeOperation({ method: 'put' })],
      minter(),
    );
    expect(plans.map((plan) => [plan.method, plan.path, plan.standing])).toEqual([
      ['GET', '/orders/:id', 'held'],
      ['POST', '/orders', 'new'],
      ['PUT', '/orders/:id', 'new'],
    ]);
  });

  it('makes one route of two operations that take the same calls: the second finds the first’s', () => {
    const plans = planSpecRoutes(
      [],
      [makeOperation({ path: '/orders/{id}' }), makeOperation({ path: '/orders/{orderId}' })],
      minter(),
    );
    expect(plans.map((plan) => plan.standing)).toEqual(['new', 'held']);
  });

  it('says where a list of the mock takes a new route’s calls first', () => {
    const list = makeListRoute({ path: '/orders' });
    const plans = planSpecRoutes(
      [list],
      [
        makeOperation({ path: '/orders' }),
        makeOperation({ path: '/orders/{id}' }),
        makeOperation({ path: '/orders/archived' }),
      ],
      minter(),
    );
    expect(plans.map((plan) => plan.standing === 'new' && plan.behindList)).toEqual([true, true, false]);
  });

  it('plans routes a call lands on: a templated value takes any segment there', () => {
    const [plan] = planSpecRoutes([], [makeOperation({ path: '/files/{name}.json' })], minter());
    if (plan.standing !== 'new') throw new Error('expected a new route');
    expect(matchRoute([plan.route], 'GET', '/files/report.json')).toEqual({
      kind: 'answers',
      route: plan.route,
      pathValues: new Map([['name', 'report']]),
    });
    expect(matchRoute([plan.route], 'GET', '/files/report.xml')).toEqual({ kind: 'none' });
  });
});
