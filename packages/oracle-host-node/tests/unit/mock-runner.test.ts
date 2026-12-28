/**
 * The runner: started from a handed mock, it answers a call from the
 * call alone — the route, the answer, the one resolve pass, the list
 * routes over the store, who may call, the caps, the log — by workspace
 * and mock id; Stop, Clear and Update.
 */

import type { DynamicRuntime } from '@openheaders/core/variables';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockRunner, MOCK_CALL_BODY_CAP_BYTES, type MockReply, type MockRunner } from '../../src/mock';
import {
  hand,
  incoming,
  localPolicy,
  makeAnswer,
  makeListRoute,
  makeMock,
  makeRoute,
  WORKSPACE,
} from './_mock-fixtures';

const MOCK = 'mock0001';
const dynamic: DynamicRuntime = { now: () => 1_700_000_000_000, random: () => 0, uuid: () => 'uuid-1' };

function runnerOf(): MockRunner {
  return createMockRunner({ policy: localPolicy, now: () => 1_700_000_000_000, dynamic });
}

async function call(
  runner: MockRunner,
  line: string,
  headers?: Record<string, string>,
  body?: string | null,
): Promise<MockReply> {
  const reply = await runner.handle(WORKSPACE, MOCK, incoming(line, headers, body));
  if (reply === null) throw new Error(`no reply to ${line}`);
  return reply;
}

function header(reply: MockReply, name: string): string | undefined {
  return reply.headers.find((pair) => pair.key.toLowerCase() === name)?.value;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('a route with answers', () => {
  it('gives the answer its status, headers and body, the call’s values put in', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const reply = await call(runner, 'GET /tasks/42');
    expect(reply).toEqual({
      status: 200,
      headers: [{ key: 'Content-Type', value: 'application/json' }],
      body: '{"id":"42"}',
    });
  });

  it('reads the query, a header and a JSON body of the call', async () => {
    const runner = runnerOf();
    const answer = makeAnswer({
      body: '{{call.method}} {{call.path}} {{call.query.tag}} {{call.headers.x-plan}} {{call.body.title}}',
    });
    runner.start(hand(makeMock({ routes: [makeRoute({ method: 'POST', path: '/tasks', answers: [answer] })] })));
    const reply = await call(runner, 'post /tasks?tag=at%20home&tag=work', { 'X-Plan': 'pro' }, '{"title":"Buy milk"}');
    expect(reply.body).toBe('POST /tasks at home pro Buy milk');
  });

  it('puts a handed value and a generated value in, once', async () => {
    const runner = runnerOf();
    const answer = makeAnswer({
      headers: [{ uid: 'header01', key: 'X-{{name}}', value: '{{env.host}}' }],
      body: '{{vault.key}} {{dynamic.uuid}} {{missing}} {{call.body}}',
    });
    runner.start(
      hand(makeMock({ routes: [makeRoute({ method: 'POST', answers: [answer] })] }), {
        name: 'Served-By',
        'env.host': 'openheaders.io',
        'vault.key': 's3cret',
      }),
    );
    const reply = await call(runner, 'POST /tasks/1', {}, '{{vault.key}}');
    expect(reply.headers).toEqual([{ key: 'X-Served-By', value: 'openheaders.io' }]);
    expect(reply.body).toBe('s3cret uuid-1 {{missing}} {{vault.key}}');
  });

  it('gives the first answer whose when holds, a row’s value resolved before it is judged', async () => {
    const runner = runnerOf();
    const route = makeRoute({
      answers: [
        makeAnswer({
          uid: 'answer0a',
          when: [{ kind: 'equals', uid: 'when0001', of: 'headers.x-plan', value: '{{plan}}' }],
          status: 402,
          body: 'paid',
        }),
        makeAnswer({
          uid: 'answer0b',
          when: [{ kind: 'equals', uid: 'when0002', of: 'query.echo', value: '{{call.path.id}}' }],
          body: 'echo',
        }),
        makeAnswer({ uid: 'answer0c', body: 'otherwise' }),
      ],
    });
    runner.start(hand(makeMock({ routes: [route] }), { plan: 'pro' }));
    expect((await call(runner, 'GET /tasks/1', { 'X-Plan': 'pro' })).status).toBe(402);
    expect((await call(runner, 'GET /tasks/7?echo=7')).body).toBe('echo');
    expect((await call(runner, 'GET /tasks/7?echo=8')).body).toBe('otherwise');
  });

  it('says so where a route takes the call and no answer holds', async () => {
    const runner = runnerOf();
    const never = makeAnswer({ when: [{ kind: 'exists', uid: 'when0001', of: 'headers.x-plan' }] });
    runner.start(hand(makeMock({ routes: [makeRoute({ answers: [never] })] })));
    const reply = await call(runner, 'GET /tasks/1');
    expect(reply.status).toBe(404);
    expect(JSON.parse(reply.body)).toEqual({ error: 'No answer matched', method: 'GET', path: '/tasks/1' });
    expect(runner.calls(WORKSPACE, MOCK)[0]).toMatchObject({ status: 404, routeUid: 'route001', answerUid: null });
  });

  it('leaves out a header that is turned off, has no name, or no reply can carry', async () => {
    const runner = runnerOf();
    const answer = makeAnswer({
      headers: [
        { uid: 'header01', key: 'X-On', value: 'yes' },
        { uid: 'header02', key: 'X-Off', value: 'no', enabled: false },
        { uid: 'header03', key: '', value: 'nameless' },
        { uid: 'header04', key: 'X Bad Name', value: 'x' },
        { uid: 'header05', key: 'X-Break', value: '{{call.query.v}}' },
      ],
    });
    runner.start(hand(makeMock({ routes: [makeRoute({ answers: [answer] })] })));
    const reply = await call(runner, 'GET /tasks/1?v=a%0D%0AX-Injected:%201');
    expect(reply.headers).toEqual([{ key: 'X-On', value: 'yes' }]);
  });
});

describe('a call no route takes', () => {
  it('gets a 404 that says so, and a log row', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const reply = await call(runner, 'GET /nothing?x=1');
    expect(reply.status).toBe(404);
    expect(header(reply, 'content-type')).toBe('application/json');
    expect(JSON.parse(reply.body)).toEqual({ error: 'No route matched', method: 'GET', path: '/nothing' });
    expect(runner.calls(WORKSPACE, MOCK)).toEqual([
      {
        seq: 1,
        at: 1_700_000_000_000,
        method: 'GET',
        path: '/nothing',
        status: 404,
        routeUid: null,
        answerUid: null,
        headerNames: ['host'],
      },
    ]);
  });

  it('passes by a route of an unknown kind', async () => {
    const runner = runnerOf();
    runner.start(hand(makeMock({ routes: [{ uid: 'route0gq', kind: 'graphql' }] })));
    expect((await call(runner, 'POST /graphql')).status).toBe(404);
  });
});

describe('a list route', () => {
  it('reads the list, adds a row with the next number, and reads, changes and removes one', async () => {
    const runner = runnerOf();
    runner.start(hand());
    expect(JSON.parse((await call(runner, 'GET /notes')).body)).toEqual([{ id: '1', title: 'Buy milk' }]);

    const added = await call(runner, 'POST /notes', {}, '{"title":"Call John Doe"}');
    expect(added.status).toBe(201);
    expect(added.body).toBe('{"id":"2","title":"Call John Doe"}');

    expect(JSON.parse((await call(runner, 'GET /notes/2')).body)).toEqual({ id: '2', title: 'Call John Doe' });
    expect((await call(runner, 'PATCH /notes/2', {}, '{"done":true}')).body).toBe(
      '{"id":"2","title":"Call John Doe","done":true}',
    );
    expect((await call(runner, 'PUT /notes/2', {}, '{"title":"Call back"}')).body).toBe(
      '{"id":"2","title":"Call back"}',
    );

    const removed = await call(runner, 'DELETE /notes/1');
    expect(removed).toEqual({ status: 204, headers: [], body: '' });
    expect(JSON.parse((await call(runner, 'GET /notes')).body)).toEqual([{ id: '2', title: 'Call back' }]);
    expect(runner.state(WORKSPACE, MOCK)).toEqual([{ routeUid: 'list0001', rows: [{ id: '2', title: 'Call back' }] }]);
  });

  it('says so for a row that is not there, an id that is taken, and a body that is no JSON object', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const missing = { error: 'No row with that id', id: '9' };
    for (const line of ['GET /notes/9', 'DELETE /notes/9']) {
      const reply = await call(runner, line);
      expect([reply.status, JSON.parse(reply.body)]).toEqual([404, missing]);
    }
    for (const line of ['PUT /notes/9', 'PATCH /notes/9']) {
      const reply = await call(runner, line, {}, '{}');
      expect([reply.status, JSON.parse(reply.body)]).toEqual([404, missing]);
    }
    const taken = await call(runner, 'POST /notes', {}, '{"id":1}');
    expect([taken.status, JSON.parse(taken.body)]).toEqual([409, { error: 'A row with that id exists', id: '1' }]);
    for (const body of ['', 'title=x', '[1]', '"x"']) {
      const reply = await call(runner, 'POST /notes', {}, body);
      expect([reply.status, JSON.parse(reply.body)]).toEqual([400, { error: 'Body is not a JSON object' }]);
    }
    expect((await call(runner, 'PUT /notes/1', {}, 'x')).status).toBe(400);
  });

  it('logs the route and no answer', async () => {
    const runner = runnerOf();
    runner.start(hand());
    await call(runner, 'GET /notes');
    expect(runner.calls(WORKSPACE, MOCK)[0]).toMatchObject({ status: 200, routeUid: 'list0001', answerUid: null });
  });
});

describe('who may call', () => {
  it('refuses a Host that is not the place’s own, and one that is missing', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const reply = await call(runner, 'GET /notes', { Host: 'notes.openheaders.io' });
    expect(reply.status).toBe(403);
    expect(JSON.parse(reply.body)).toEqual({ error: 'Host not allowed', host: 'notes.openheaders.io' });
    const hostless = await runner.handle(WORKSPACE, MOCK, { method: 'GET', target: '/notes', headers: [], body: null });
    expect(hostless?.status).toBe(403);
  });

  it('passes a call with no Origin, and gives it no cross-origin header', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const reply = await call(runner, 'GET /notes');
    expect(reply.status).toBe(200);
    expect(header(reply, 'access-control-allow-origin')).toBeUndefined();
  });

  it('passes an origin the place allows and one the mock names, and lets that page read the reply', async () => {
    const runner = runnerOf();
    runner.start(hand(makeMock({ allowedOrigins: ['https://app.openheaders.io'] })));
    for (const origin of ['http://localhost:5173', 'https://app.openheaders.io']) {
      const reply = await call(runner, 'GET /notes', { Origin: origin });
      expect(reply.status).toBe(200);
      expect(header(reply, 'access-control-allow-origin')).toBe(origin);
      expect(header(reply, 'vary')).toBe('Origin');
    }
    const unknown = await call(runner, 'GET /nothing', { Origin: 'http://localhost:5173' });
    expect([unknown.status, header(unknown, 'access-control-allow-origin')]).toEqual([404, 'http://localhost:5173']);
  });

  it('refuses any other origin in words, with no cross-origin header and a log row', async () => {
    const runner = runnerOf();
    runner.start(hand(makeMock({ allowedOrigins: ['https://app.openheaders.io'] })));
    for (const origin of ['https://openheaders.io', 'null']) {
      const reply = await call(runner, 'POST /notes', { Origin: origin }, '{"title":"x"}');
      expect(reply.status).toBe(403);
      expect(JSON.parse(reply.body)).toEqual({ error: 'Origin not allowed', origin });
      expect(header(reply, 'access-control-allow-origin')).toBeUndefined();
    }
    expect(runner.calls(WORKSPACE, MOCK).map((row) => [row.status, row.routeUid])).toEqual([
      [403, null],
      [403, null],
    ]);
    expect(runner.state(WORKSPACE, MOCK)?.[0].rows).toHaveLength(1);
  });

  it('keeps an answer’s own cross-origin header', async () => {
    const runner = runnerOf();
    const answer = makeAnswer({ headers: [{ uid: 'header01', key: 'access-control-allow-origin', value: '*' }] });
    runner.start(hand(makeMock({ routes: [makeRoute({ answers: [answer] })] })));
    const reply = await call(runner, 'GET /tasks/1', { Origin: 'http://localhost:5173' });
    expect(reply.headers).toEqual([{ key: 'access-control-allow-origin', value: '*' }]);
  });
});

describe('a preflight', () => {
  it('is answered by the runner where no route declares OPTIONS: what was asked for, given back', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const reply = await call(runner, 'OPTIONS /notes', {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type, x-plan',
    });
    expect(reply).toEqual({
      status: 204,
      headers: [
        { key: 'Access-Control-Allow-Methods', value: 'POST' },
        { key: 'Access-Control-Allow-Headers', value: 'content-type, x-plan' },
        { key: 'Access-Control-Allow-Origin', value: 'http://localhost:5173' },
        { key: 'Vary', value: 'Origin' },
      ],
      body: '',
    });
  });

  it('is refused from an origin that is not allowed', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const reply = await call(runner, 'OPTIONS /notes', { Origin: 'https://openheaders.io' });
    expect(reply.status).toBe(403);
  });

  it('is answered by a route that declares OPTIONS', async () => {
    const runner = runnerOf();
    const declared = makeRoute({ method: 'OPTIONS', answers: [makeAnswer({ status: 200, body: 'mine' })] });
    runner.start(hand(makeMock({ routes: [declared] })));
    expect((await call(runner, 'OPTIONS /tasks/1')).body).toBe('mine');
  });
});

describe('a caller key', () => {
  const KEY = { 'vault.mockKey': 'open-sesame' };
  const keyed = (values: Record<string, string> = KEY) => hand(makeMock({ callerKey: '{{vault.mockKey}}' }), values);

  it('refuses a call without the key, and one with another, in words — and takes the call that carries it', async () => {
    const runner = runnerOf();
    runner.start(keyed());
    const refused: Record<string, string>[] = [{}, { 'X-Api-Key': 'open-sesam' }, { 'x-api-key': '' }];
    for (const headers of refused) {
      const reply = await call(runner, 'GET /notes', headers);
      expect(reply.status).toBe(401);
      expect(JSON.parse(reply.body)).toEqual({ error: 'Caller key required', header: 'x-api-key' });
    }
    expect((await call(runner, 'GET /notes', { 'X-Api-Key': 'open-sesame' })).status).toBe(200);
    expect(runner.calls(WORKSPACE, MOCK).map((row) => [row.status, row.routeUid])).toEqual([
      [401, null],
      [401, null],
      [401, null],
      [200, 'list0001'],
    ]);
  });

  it('touches no store for a call it refuses, and lets an allowed page read the refusal', async () => {
    const runner = runnerOf();
    runner.start(keyed());
    const reply = await call(runner, 'POST /notes', { Origin: 'http://localhost:5173' }, '{"title":"x"}');
    expect([reply.status, header(reply, 'access-control-allow-origin')]).toEqual([401, 'http://localhost:5173']);
    expect(runner.state(WORKSPACE, MOCK)?.[0].rows).toHaveLength(1);
  });

  it('judges the Host and the Origin before the key', async () => {
    const runner = runnerOf();
    runner.start(keyed());
    const carried = { 'X-Api-Key': 'open-sesame' };
    expect((await call(runner, 'GET /notes', { ...carried, Origin: 'https://openheaders.io' })).status).toBe(403);
    expect((await call(runner, 'GET /notes', { ...carried, Host: 'notes.openheaders.io' })).status).toBe(403);
  });

  it('asks no key of a preflight the runner answers itself, and asks it of a route that declares OPTIONS', async () => {
    const runner = runnerOf();
    const declared = makeRoute({ method: 'OPTIONS', answers: [makeAnswer({ status: 200, body: 'mine' })] });
    runner.start(hand(makeMock({ callerKey: '{{vault.mockKey}}', routes: [makeListRoute(), declared] }), KEY));
    const asked = { Origin: 'http://localhost:5173', 'Access-Control-Request-Headers': 'x-api-key' };
    const preflight = await call(runner, 'OPTIONS /notes', asked);
    expect([preflight.status, header(preflight, 'access-control-allow-headers')]).toEqual([204, 'x-api-key']);
    expect((await call(runner, 'OPTIONS /tasks/1', asked)).status).toBe(401);
  });

  it('refuses every call where no value was handed for the key, or its reference does not read', async () => {
    const unreadable = hand(makeMock({ callerKey: '{{nowhere.mockKey}}' }), { 'nowhere.mockKey': 'open-sesame' });
    for (const handed of [keyed({}), keyed({ 'vault.mockKey': '' }), unreadable]) {
      const runner = runnerOf();
      runner.start(handed);
      for (const sent of ['', 'open-sesame']) {
        expect((await call(runner, 'GET /notes', { 'X-Api-Key': sent })).status).toBe(401);
      }
    }
  });

  it('holds a call to the key as a Refresh and an Update last handed it', async () => {
    const runner = runnerOf();
    runner.start(keyed());
    runner.refresh(WORKSPACE, MOCK, { 'vault.mockKey': 'second' });
    expect((await call(runner, 'GET /notes', { 'X-Api-Key': 'open-sesame' })).status).toBe(401);
    expect((await call(runner, 'GET /notes', { 'X-Api-Key': 'second' })).status).toBe(200);
    runner.update(hand());
    expect((await call(runner, 'GET /notes')).status).toBe(200);
  });

  it('says on its row that the mock asks a key, and nothing where it asks none', () => {
    const runner = runnerOf();
    runner.start(keyed());
    expect(runner.list()).toEqual([
      { workspaceId: WORKSPACE, mockUid: MOCK, requiresKey: true, startedAt: 1_700_000_000_000 },
    ]);
    runner.update(hand());
    expect(runner.list()).toEqual([{ workspaceId: WORKSPACE, mockUid: MOCK, startedAt: 1_700_000_000_000 }]);
  });

  it('masks the key in a masked read of the log, whatever its shape', async () => {
    const runner = runnerOf();
    runner.start(keyed());
    await call(runner, 'GET /notes', { 'X-Api-Key': 'open-sesame' });
    expect(runner.callDetail(WORKSPACE, MOCK, 1, 'raw')?.callHeaders).toContainEqual({
      key: 'X-Api-Key',
      value: 'open-sesame',
    });
    expect(runner.callDetail(WORKSPACE, MOCK, 1, 'masked')?.callHeaders).toContainEqual({
      key: 'X-Api-Key',
      value: expect.stringMatching(/^\[redacted:/),
    });
  });
});

describe('the caps', () => {
  it('refuses a call whose body ran past the cap, in words', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const reply = await call(runner, 'POST /notes', {}, null);
    expect(reply.status).toBe(413);
    expect(JSON.parse(reply.body)).toEqual({ error: 'Body too large', limitBytes: MOCK_CALL_BODY_CAP_BYTES });
    expect(runner.calls(WORKSPACE, MOCK)[0]).toMatchObject({ status: 413, routeUid: null });
  });

  it('never holds an answer back longer than a minute', async () => {
    vi.useFakeTimers();
    const runner = runnerOf();
    runner.start(hand(makeMock({ routes: [makeRoute({ answers: [makeAnswer({ delayMs: 3_600_000 })] })] })));
    let settled = false;
    const pending = runner.handle(WORKSPACE, MOCK, incoming('GET /tasks/1')).then((reply) => {
      settled = true;
      return reply;
    });
    await vi.advanceTimersByTimeAsync(59_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pending)?.status).toBe(200);
  });
});

describe('a delay', () => {
  it('holds the answer back, with its log row written at once', async () => {
    vi.useFakeTimers();
    const runner = runnerOf();
    runner.start(hand(makeMock({ routes: [makeRoute({ answers: [makeAnswer({ delayMs: 250 })] })] })));
    let settled = false;
    const pending = runner.handle(WORKSPACE, MOCK, incoming('GET /tasks/1')).then((reply) => {
      settled = true;
      return reply;
    });
    await vi.advanceTimersByTimeAsync(249);
    expect(settled).toBe(false);
    expect(runner.calls(WORKSPACE, MOCK)).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pending)?.status).toBe(200);
  });

  it('gives nothing when the mock stops while an answer is held back', async () => {
    vi.useFakeTimers();
    const runner = runnerOf();
    runner.start(hand(makeMock({ routes: [makeRoute({ answers: [makeAnswer({ delayMs: 60_000 })] })] })));
    const pending = runner.handle(WORKSPACE, MOCK, incoming('GET /tasks/1'));
    runner.stop(WORKSPACE, MOCK);
    expect(await pending).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the log', () => {
  it('keeps the call and the reply, masked for a masked read', async () => {
    const runner = runnerOf();
    runner.start(hand());
    await call(runner, 'POST /notes?tag=home', { Authorization: 'Bearer abc123' }, '{"title":"Call John Doe"}');
    const raw = runner.callDetail(WORKSPACE, MOCK, 1, 'raw');
    expect(raw?.query).toEqual([{ key: 'tag', value: 'home' }]);
    expect(raw?.callHeaders).toContainEqual({ key: 'Authorization', value: 'Bearer abc123' });
    expect(raw?.replyHeaders).toEqual([{ key: 'Content-Type', value: 'application/json' }]);
    expect(raw?.bodies).toEqual({ call: '{"title":"Call John Doe"}', reply: '{"id":"2","title":"Call John Doe"}' });

    const masked = runner.callDetail(WORKSPACE, MOCK, 1, 'masked');
    expect(masked?.callHeaders).toContainEqual({
      key: 'Authorization',
      value: expect.stringMatching(/^Bearer \[redacted:/),
    });
    expect(masked?.bodies).toBeNull();
  });

  it('keeps a body that is not text as base64, and reads no JSON from it', async () => {
    const runner = runnerOf();
    runner.start(hand());
    const reply = await runner.handle(WORKSPACE, MOCK, {
      ...incoming('POST /notes'),
      body: Buffer.from([0xff, 0xfe, 0x00]),
    });
    expect(reply?.status).toBe(400);
    expect(runner.callDetail(WORKSPACE, MOCK, 1, 'raw')?.bodies).toMatchObject({
      call: '//4A',
      callEncoding: 'base64',
    });
  });
});

describe('by workspace and mock id', () => {
  it('runs two mocks with one id in two workspaces apart', async () => {
    const runner = runnerOf();
    runner.start(hand());
    runner.start({ ...hand(makeMock({ routes: [makeListRoute({ seedRows: '[]' })] })), workspaceId: 'workspace-2' });
    await call(runner, 'POST /notes', {}, '{"title":"x"}');
    expect(runner.state(WORKSPACE, MOCK)?.[0].rows).toHaveLength(2);
    expect(runner.state('workspace-2', MOCK)?.[0].rows).toHaveLength(0);
    expect(runner.calls('workspace-2', MOCK)).toEqual([]);
    expect(runner.list()).toEqual([
      { workspaceId: WORKSPACE, mockUid: MOCK, startedAt: 1_700_000_000_000 },
      { workspaceId: 'workspace-2', mockUid: MOCK, startedAt: 1_700_000_000_000 },
    ]);
  });

  it('answers nothing for a mock that is not running', async () => {
    const runner = runnerOf();
    expect(await runner.handle(WORKSPACE, MOCK, incoming('GET /notes'))).toBeNull();
    expect(runner.state(WORKSPACE, MOCK)).toBeNull();
  });
});

describe('Stop, Clear, Update and Start again', () => {
  it('Stop ends the mock and its store, and keeps its log until it starts again', async () => {
    const runner = runnerOf();
    runner.start(hand());
    await call(runner, 'POST /notes', {}, '{"title":"x"}');
    expect(runner.stop(WORKSPACE, MOCK)).toBe(true);
    expect(runner.stop(WORKSPACE, MOCK)).toBe(false);
    expect(runner.list()).toEqual([]);
    expect(await runner.handle(WORKSPACE, MOCK, incoming('GET /notes'))).toBeNull();
    expect(runner.state(WORKSPACE, MOCK)).toBeNull();
    expect(runner.calls(WORKSPACE, MOCK)).toHaveLength(1);

    runner.start(hand());
    expect(runner.calls(WORKSPACE, MOCK)).toEqual([]);
    expect(runner.state(WORKSPACE, MOCK)?.[0].rows).toEqual([{ id: '1', title: 'Buy milk' }]);
  });

  it('Clear puts the store back to the seed rows and keeps the log', async () => {
    const runner = runnerOf();
    runner.start(hand());
    await call(runner, 'POST /notes', {}, '{"title":"x"}');
    expect(runner.clear(WORKSPACE, MOCK)).toBe(true);
    expect(runner.state(WORKSPACE, MOCK)?.[0].rows).toEqual([{ id: '1', title: 'Buy milk' }]);
    expect(runner.calls(WORKSPACE, MOCK)).toHaveLength(1);
    expect(runner.clear('workspace-2', MOCK)).toBe(false);
  });

  it('Update swaps the routes and the values, and keeps the store and the log', async () => {
    const runner = runnerOf();
    const answer = makeAnswer({ body: '{{greeting}}' });
    runner.start(
      hand(makeMock({ routes: [makeListRoute(), makeRoute({ answers: [answer] })] }), { greeting: 'hello' }),
    );
    await call(runner, 'POST /notes', {}, '{"title":"kept"}');
    expect((await call(runner, 'GET /tasks/1')).body).toBe('hello');

    const next = makeMock({
      routes: [
        makeListRoute({ seedRows: '[]' }),
        makeRoute({ path: '/jobs/:id', answers: [answer] }),
        makeListRoute({ uid: 'list0002', path: '/tags', seedRows: '[{"id":"t1"}]' }),
      ],
    });
    expect(runner.update(hand(next, { greeting: 'good day' }))).toBe(true);
    expect((await call(runner, 'GET /tasks/1')).status).toBe(404);
    expect((await call(runner, 'GET /jobs/1')).body).toBe('good day');
    expect(runner.state(WORKSPACE, MOCK)).toEqual([
      {
        routeUid: 'list0001',
        rows: [
          { id: '1', title: 'Buy milk' },
          { id: '2', title: 'kept' },
        ],
      },
      { routeUid: 'list0002', rows: [{ id: 't1' }] },
    ]);
    expect(runner.calls(WORKSPACE, MOCK)).toHaveLength(4);
    expect(runner.list()[0].startedAt).toBe(1_700_000_000_000);
  });

  it('Update starts nothing', () => {
    const runner = runnerOf();
    expect(runner.update(hand())).toBe(false);
    expect(runner.list()).toEqual([]);
  });

  it('Refresh swaps the values alone, whole: the routes, the store and the log stay', async () => {
    const runner = runnerOf();
    const answer = makeAnswer({ body: '{{greeting}} {{name}}' });
    const mock = makeMock({ routes: [makeListRoute(), makeRoute({ answers: [answer] })] });
    runner.start(hand(mock, { greeting: 'hello', name: 'John Doe' }));
    await call(runner, 'POST /notes', {}, '{"title":"kept"}');

    expect(runner.refresh(WORKSPACE, MOCK, { greeting: 'good day' })).toBe(true);

    expect((await call(runner, 'GET /tasks/1')).body).toBe('good day {{name}}');
    expect(runner.state(WORKSPACE, MOCK)?.[0].rows).toHaveLength(2);
    expect(runner.calls(WORKSPACE, MOCK)).toHaveLength(2);
    expect(runner.refresh('workspace-2', MOCK, {})).toBe(false);
  });

  it('Compare says of the mock and of the values only whether each is the same', () => {
    const runner = runnerOf();
    const mock = makeMock();
    runner.start(hand(mock, { host: 'openheaders.io', 'vault.key': 's3cret' }));

    expect(runner.compare(hand(makeMock(), { 'vault.key': 's3cret', host: 'openheaders.io' }))).toEqual({
      mock: 'same',
      values: 'same',
    });
    expect(runner.compare(hand(mock, { host: 'openheaders.io', 'vault.key': 'other' }))).toEqual({
      mock: 'same',
      values: 'different',
    });
    expect(runner.compare(hand(mock, { host: 'openheaders.io' }))?.values).toBe('different');
    expect(runner.compare(hand(mock, { host: 'openheaders.io', 'vault.key': 's3cret', extra: '' }))).toEqual({
      mock: 'same',
      values: 'different',
    });
    expect(
      runner.compare(hand(makeMock({ name: 'Notes v2' }), { host: 'openheaders.io', 'vault.key': 's3cret' })),
    ).toEqual({ mock: 'different', values: 'same' });
    expect(runner.compare({ ...hand(), workspaceId: 'workspace-2' })).toBeNull();
  });

  it('reads the calls after a number, from the log its start opened', async () => {
    let at = 1_700_000_000_000;
    const runner = createMockRunner({ policy: localPolicy, now: () => at, dynamic });
    expect(runner.logStartedAt(WORKSPACE, MOCK)).toBeNull();
    runner.start(hand());
    for (const id of ['1', '2', '3']) await call(runner, `GET /tasks/${id}`);

    expect(runner.calls(WORKSPACE, MOCK, 1).map((row) => row.seq)).toEqual([2, 3]);
    expect(runner.logStartedAt(WORKSPACE, MOCK)).toBe(1_700_000_000_000);

    runner.stop(WORKSPACE, MOCK);
    expect(runner.logStartedAt(WORKSPACE, MOCK)).toBe(1_700_000_000_000);
    at = 1_700_000_060_000;
    runner.start(hand());
    expect(runner.logStartedAt(WORKSPACE, MOCK)).toBe(1_700_000_060_000);
    expect(runner.calls(WORKSPACE, MOCK, 1)).toEqual([]);
  });

  it('leaves a row in the log at a Start, an Update and a Stop, and at nothing else', async () => {
    let at = 1_700_000_000_000;
    const runner = createMockRunner({ policy: localPolicy, now: () => at, dynamic });
    expect(runner.logEvents(WORKSPACE, MOCK)).toEqual([]);
    runner.start(hand());
    await call(runner, 'GET /tasks/1');
    at = 1_700_000_001_000;
    runner.update(hand());
    runner.refresh(WORKSPACE, MOCK, {});
    runner.clear(WORKSPACE, MOCK);
    await call(runner, 'GET /tasks/2');
    at = 1_700_000_002_000;
    runner.stop(WORKSPACE, MOCK);

    expect(runner.logEvents(WORKSPACE, MOCK)).toEqual([
      { kind: 'started', at: 1_700_000_000_000, afterSeq: 0, port: 8141 },
      { kind: 'updated', at: 1_700_000_001_000, afterSeq: 1 },
      { kind: 'stopped', at: 1_700_000_002_000, afterSeq: 2 },
    ]);
    expect(runner.calls(WORKSPACE, MOCK).map((row) => row.seq)).toEqual([1, 2]);
  });

  it('opens the log on the port its door says, the mock’s own where it says none, at each Start', () => {
    const runner = runnerOf();
    runner.start(hand(), 9020);
    expect(runner.logEvents(WORKSPACE, MOCK)).toEqual([
      { kind: 'started', at: 1_700_000_000_000, afterSeq: 0, port: 9020 },
    ]);
    runner.start(hand());
    expect(runner.logEvents(WORKSPACE, MOCK)).toEqual([
      { kind: 'started', at: 1_700_000_000_000, afterSeq: 0, port: 8141 },
    ]);
  });

  it('tells of each call as its row is written, before a held answer is given', async () => {
    vi.useFakeTimers();
    const told: string[] = [];
    const runner = createMockRunner({
      policy: localPolicy,
      dynamic,
      onCall: (workspaceId, mockUid, row) => told.push(`${workspaceId} ${mockUid} #${row.seq} ${row.status}`),
    });
    runner.start(hand(makeMock({ routes: [makeRoute({ answers: [makeAnswer({ delayMs: 250 })] })] })));

    const held = runner.handle(WORKSPACE, MOCK, incoming('GET /tasks/1'));
    expect(told).toEqual([`${WORKSPACE} ${MOCK} #1 200`]);
    await vi.advanceTimersByTimeAsync(250);
    expect((await held)?.status).toBe(200);
    await runner.handle(WORKSPACE, MOCK, incoming('GET /nowhere'));
    expect(told).toEqual([`${WORKSPACE} ${MOCK} #1 200`, `${WORKSPACE} ${MOCK} #2 404`]);
  });

  it('stops every mock at once', async () => {
    const runner = runnerOf();
    runner.start(hand());
    runner.start({ ...hand(), workspaceId: 'workspace-2' });
    runner.stopAll();
    expect(runner.list()).toEqual([]);
    expect(await runner.handle(WORKSPACE, MOCK, incoming('GET /notes'))).toBeNull();
    expect(runner.logEvents(WORKSPACE, MOCK).map((event) => event.kind)).toEqual(['started', 'stopped']);
    expect(runner.logEvents('workspace-2', MOCK).map((event) => event.kind)).toEqual(['started', 'stopped']);
  });
});
