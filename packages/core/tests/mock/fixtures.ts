import type { MockCall } from '../../src/mock';
import type { AnswersMockRoute, FixedMockAnswer, ListMockRoute, Mock } from '../../src/types';

export function makeAnswer(overrides: Partial<FixedMockAnswer> = {}): FixedMockAnswer {
  return {
    uid: 'answer01',
    name: 'Otherwise',
    when: [],
    status: 200,
    headers: [{ uid: 'header01', key: 'Content-Type', value: 'application/json' }],
    body: '[]',
    ...overrides,
  };
}

export function makeRoute(overrides: Partial<AnswersMockRoute> = {}): AnswersMockRoute {
  return {
    uid: 'route001',
    kind: 'answers',
    method: 'GET',
    path: '/notes/:id',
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

export function makeCall(overrides: Partial<MockCall> = {}): MockCall {
  return {
    method: 'GET',
    path: '/notes/42',
    pathValues: new Map([['id', '42']]),
    query: [],
    headers: [],
    body: '',
    ...overrides,
  };
}
