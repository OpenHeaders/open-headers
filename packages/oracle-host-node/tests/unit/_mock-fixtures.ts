import type { AnswersMockRoute, FixedMockAnswer, ListMockRoute, Mock } from '@openheaders/core/types';
import type { HandedMock, IncomingCall, MockPlacePolicy } from '../../src/mock';

export const WORKSPACE = 'workspace-1';

export function makeAnswer(overrides: Partial<FixedMockAnswer> = {}): FixedMockAnswer {
  return {
    uid: 'answer01',
    name: 'Otherwise',
    when: [],
    status: 200,
    headers: [{ uid: 'header01', key: 'Content-Type', value: 'application/json' }],
    body: '{"id":"{{call.path.id}}"}',
    ...overrides,
  };
}

export function makeRoute(overrides: Partial<AnswersMockRoute> = {}): AnswersMockRoute {
  return {
    uid: 'route001',
    kind: 'answers',
    method: 'GET',
    path: '/tasks/:id',
    answers: [makeAnswer()],
    ...overrides,
  };
}

export function makeListRoute(overrides: Partial<ListMockRoute> = {}): ListMockRoute {
  return {
    uid: 'list0001',
    kind: 'list',
    path: '/notes',
    seedRows: '[{"id":"1","title":"Buy milk"}]',
    ...overrides,
  };
}

export function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: [],
    routes: [makeListRoute(), makeRoute()],
    ...overrides,
  };
}

export function hand(mock: Mock = makeMock(), values: Record<string, string> = {}): HandedMock {
  return { workspaceId: WORKSPACE, mock, values };
}

/** A call as a door reads it: `GET /notes?tag=home`, headers by name, a text body. */
export function incoming(line: string, headers: Record<string, string> = {}, body: string | null = ''): IncomingCall {
  const [method, target] = line.split(' ');
  return {
    method,
    target,
    headers: Object.entries({ Host: 'localhost:8141', ...headers }).map(([key, value]) => ({ key, value })),
    body: body === null ? null : Buffer.from(body),
  };
}

/** A place that answers to `localhost` and allows pages it serves itself. */
export const localPolicy: MockPlacePolicy = {
  ownsHost: (host) => host?.startsWith('localhost') === true,
  allowsOrigin: (origin) => origin.startsWith('http://localhost'),
};
