import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  exchangeRouteRefusal,
  isCarriedHeader,
  type MockExchange,
  matchRoute,
  observedCallAddress,
  routeFromExchange,
  routePathOfAddress,
  selectAnswer,
} from '../../src/mock';
import { MockRouteSchema } from '../../src/schemas/mock';
import { makeAnswer, makeCall, makeListRoute, makeRoute } from './fixtures';

function makeExchange(overrides: Partial<MockExchange> = {}): MockExchange {
  return {
    name: '404 — not found',
    method: 'GET',
    address: '{{baseUrl}}/orders/:id',
    status: 404,
    headers: [{ key: 'Content-Type', value: 'application/json' }],
    body: '{"error":"No such order"}',
    ...overrides,
  };
}

/** Uids in the order they are asked for: `uid00001`, `uid00002`, … */
function minter(): () => string {
  let n = 0;
  return () => {
    n += 1;
    return `uid${String(n).padStart(5, '0')}`;
  };
}

describe('routePathOfAddress', () => {
  it('takes what follows the host, as written, without the query and the fragment', () => {
    expect(routePathOfAddress('{{baseUrl}}/orders/:id')).toBe('/orders/:id');
    expect(routePathOfAddress('https://api.openheaders.io/orders/42?expand=lines#top')).toBe('/orders/42');
    expect(routePathOfAddress('http://127.0.0.1:8141/notes/')).toBe('/notes/');
    expect(routePathOfAddress(' https://api.openheaders.io/v1/orders/:id.json ')).toBe('/v1/orders/:id.json');
  });

  it('reads an address with no path as the root', () => {
    expect(routePathOfAddress('https://api.openheaders.io')).toBe('/');
    expect(routePathOfAddress('{{baseUrl}}?page=2')).toBe('/');
  });

  it('names no path where a segment holds a reference or is blank', () => {
    expect(routePathOfAddress('{{baseUrl}}/orders/{{orderId}}')).toBeNull();
    expect(routePathOfAddress('https://api.openheaders.io/orders//lines')).toBeNull();
  });
});

describe('observedCallAddress', () => {
  it('hands the path alone, without the host, the query and the fragment', () => {
    expect(observedCallAddress('https://api.openheaders.io/orders/42?expand=lines#top')).toBe('/orders/42');
    expect(observedCallAddress('http://127.0.0.1:8141/notes/')).toBe('/notes');
    expect(observedCallAddress('https://api.openheaders.io')).toBe('/');
  });

  it('writes each segment decoded, as a mock reads a call’s', () => {
    expect(observedCallAddress('https://api.openheaders.io/caf%C3%A9/orders')).toBe('/café/orders');
    expect(observedCallAddress('https://api.openheaders.io/v1/orders:batchGet')).toBe('/v1/orders:batchGet');
  });

  it('makes a route that takes the observed call again, ahead of a path value', () => {
    const url = 'https://api.openheaders.io/caf%C3%A9/42?expand=lines';
    const address = observedCallAddress(url);
    const byId = makeRoute({ uid: 'route001', path: '/café/:id' });
    const made = routeFromExchange([byId], makeExchange({ address: address ?? '' }), minter());
    expect(made.ok && made.write.kind).toBe('new-route');
    if (!made.ok) return;
    const landed = matchRoute([byId, made.write.route], 'GET', new URL(url).pathname);
    expect(landed.kind === 'answers' && landed.route.uid).toBe(made.write.route.uid);
    const other = matchRoute([byId, made.write.route], 'GET', '/caf%C3%A9/43');
    expect(other.kind === 'answers' && other.route.uid).toBe('route001');
  });

  it('hands nothing where a route written from the call would not take it again', () => {
    // A blank, a `/`, a `?` or a `#` inside a decoded segment: a route's path cannot hold it.
    expect(observedCallAddress('https://api.openheaders.io/my%20file')).toBeNull();
    expect(observedCallAddress('https://api.openheaders.io/a%2Fb')).toBeNull();
    expect(observedCallAddress('https://api.openheaders.io/a%3Fb')).toBeNull();
    expect(observedCallAddress('https://api.openheaders.io/a%23b')).toBeNull();
    // A doubled slash, and a segment a route reads as a path value.
    expect(observedCallAddress('https://api.openheaders.io/orders//lines')).toBeNull();
    expect(observedCallAddress('https://api.openheaders.io/orders/:id')).toBeNull();
    expect(observedCallAddress('not an address')).toBeNull();
  });
});

describe('isCarriedHeader', () => {
  it('repeats a header that says what the answer is', () => {
    for (const name of ['Content-Type', 'Cache-Control', 'ETag', 'X-Request-Id', 'Location', 'Retry-After']) {
      expect([name, isCarriedHeader(name)]).toEqual([name, true]);
    }
  });

  it('leaves out a cookie, the framing, the encoding, one connection’s headers and every cross-origin header', () => {
    const leftOut = [
      'Set-Cookie',
      'content-encoding',
      'Content-Length',
      'Transfer-Encoding',
      'Connection',
      'Keep-Alive',
      'Proxy-Authenticate',
      'TE',
      'Trailer',
      'Upgrade',
      'Access-Control-Allow-Origin',
      'access-control-expose-headers',
      '  ',
    ];
    for (const name of leftOut) expect([name, isCarriedHeader(name)]).toEqual([name, false]);
  });
});

describe('exchangeRouteRefusal', () => {
  it('refuses a status no answer holds, then an address with no path', () => {
    expect(exchangeRouteRefusal(makeExchange())).toBeNull();
    expect(exchangeRouteRefusal(makeExchange({ status: 0 }))).toBe('status');
    expect(exchangeRouteRefusal(makeExchange({ status: 101 }))).toBe('status');
    expect(exchangeRouteRefusal(makeExchange({ status: 600 }))).toBe('status');
    expect(exchangeRouteRefusal(makeExchange({ address: '{{baseUrl}}/{{path}}' }))).toBe('path');
  });
});

describe('routeFromExchange', () => {
  it('makes a route of its own where the mock holds none for the method and the path', () => {
    const made = routeFromExchange([makeListRoute()], makeExchange(), minter());
    expect(made).toEqual({
      ok: true,
      write: {
        kind: 'new-route',
        answerUid: 'uid00001',
        headersLeftOut: 0,
        behindList: false,
        route: {
          uid: 'uid00003',
          kind: 'answers',
          method: 'GET',
          path: '/orders/:id',
          answers: [
            {
              uid: 'uid00001',
              name: '404 — not found',
              when: [],
              status: 404,
              headers: [{ uid: 'uid00002', key: 'Content-Type', value: 'application/json' }],
              body: '{"error":"No such order"}',
            },
          ],
        },
      },
    });
  });

  it('writes a route the mock’s schema takes', () => {
    const made = routeFromExchange([], makeExchange({ method: 'post' }), minter());
    expect(made.ok && v.is(MockRouteSchema, made.write.route)).toBe(true);
    expect(made.ok && made.write.route.method).toBe('POST');
  });

  it('places the answer first on the route that takes the same calls, whatever its path value is called', () => {
    const otherwise = makeAnswer({ uid: 'answer01', name: 'Otherwise' });
    const held = makeRoute({ uid: 'route001', path: '/orders/:orderId', answers: [otherwise] });
    const made = routeFromExchange([makeListRoute(), held], makeExchange(), minter());
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    expect(made.write).toMatchObject({ kind: 'new-answer', answerUid: 'uid00001', behindList: false });
    expect(made.write.route.uid).toBe('route001');
    expect(made.write.route.path).toBe('/orders/:orderId');
    expect(made.write.route.answers.map((answer) => answer.uid)).toEqual(['uid00001', 'answer01']);
    // The mock answers with it from then on: the first answer with no "when" is the one given.
    const call = makeCall({ path: '/orders/42', pathValues: new Map([['orderId', '42']]) });
    expect(selectAnswer(made.write.route.answers, call)?.uid).toBe('uid00001');
    expect(held.answers).toEqual([otherwise]);
  });

  it('takes the first stored of two routes that tie, the one a call lands on', () => {
    const first = makeRoute({ uid: 'route001', path: '/orders/:id' });
    const second = makeRoute({ uid: 'route002', path: '/orders/:id' });
    const made = routeFromExchange([first, second], makeExchange(), minter());
    expect(made.ok && made.write.route.uid).toBe('route001');
    const landed = matchRoute([first, second], 'GET', '/orders/42');
    expect(landed.kind === 'answers' && landed.route.uid).toBe('route001');
  });

  it('keeps a literal and a path value apart, and one method from another', () => {
    const byId = makeRoute({ uid: 'route001', path: '/orders/:id' });
    const literal = routeFromExchange(
      [byId],
      makeExchange({ address: 'https://api.openheaders.io/orders/42' }),
      minter(),
    );
    expect(literal.ok && literal.write.kind).toBe('new-route');
    const removed = routeFromExchange([byId], makeExchange({ method: 'DELETE' }), minter());
    expect(removed.ok && removed.write.kind).toBe('new-route');
    const suffixed = routeFromExchange([byId], makeExchange({ address: '/orders/:id.json' }), minter());
    expect(suffixed.ok && suffixed.write.kind).toBe('new-route');
  });

  it('leaves out the headers a mock must not repeat, and counts them', () => {
    const headers = [
      { key: 'Content-Type', value: 'application/json' },
      { key: 'Set-Cookie', value: 'session=abc' },
      { key: 'Content-Encoding', value: 'gzip' },
      { key: 'ETag', value: '"7f3k"' },
      { key: 'Access-Control-Allow-Origin', value: 'https://shop.openheaders.io' },
    ];
    const made = routeFromExchange([], makeExchange({ headers }), minter());
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    expect(made.write.headersLeftOut).toBe(3);
    const [answer] = made.write.route.answers;
    expect('headers' in answer && answer.headers.map(({ key, value }) => [key, value])).toEqual([
      ['Content-Type', 'application/json'],
      ['ETag', '"7f3k"'],
    ]);
  });

  it('says where a list of the mock takes the new route’s calls first', () => {
    const list = makeListRoute({ path: '/notes' });
    const collection = routeFromExchange([list], makeExchange({ address: '/notes', status: 200 }), minter());
    expect(collection.ok && collection.write).toMatchObject({ kind: 'new-route', behindList: true });
    const row = routeFromExchange([list], makeExchange({ address: '/notes/:id', status: 200 }), minter());
    expect(row.ok && row.write.behindList).toBe(true);
    // A literal outranks the list's row, and a list answers no DELETE at its own path.
    const archived = routeFromExchange([list], makeExchange({ address: '/notes/archived' }), minter());
    expect(archived.ok && archived.write.behindList).toBe(false);
    const cleared = routeFromExchange([list], makeExchange({ address: '/notes', method: 'DELETE' }), minter());
    expect(cleared.ok && cleared.write.behindList).toBe(false);
    const landed = archived.ok ? matchRoute([list, archived.write.route], 'GET', '/notes/archived') : null;
    expect(landed?.kind).toBe('answers');
    const suffixed = routeFromExchange([list], makeExchange({ address: '/notes/:id.json', status: 200 }), minter());
    expect(suffixed.ok && suffixed.write.behindList).toBe(true);
  });

  it('makes no route of a status no answer holds or an address with no path', () => {
    expect(routeFromExchange([], makeExchange({ status: 0 }), minter())).toEqual({ ok: false, reason: 'status' });
    expect(routeFromExchange([], makeExchange({ address: '{{baseUrl}}/{{path}}' }), minter())).toEqual({
      ok: false,
      reason: 'path',
    });
  });
});
