import { describe, expect, it } from 'vitest';
import { type MockLandingInput, mockLandingOf, placeReachesMocks, type RunningMockRow } from '../../src/mock';

const NOTES = { uid: 'm-notes', name: 'Notes', port: 8141 };
const TASKS = { uid: 'm-tasks', name: 'Tasks', port: 8142 };
const MOCKS = [NOTES, TASKS];

function row(mockUid: string, port: number, addresses: string[] = ['127.0.0.1', '::1']): RunningMockRow {
  return { mockUid, port, addresses };
}

function listed(running: RunningMockRow[] = [], mocks = MOCKS): MockLandingInput<typeof NOTES> {
  return { mocks, runs: { kind: 'list', running }, reachable: true };
}

describe('mockLandingOf', () => {
  it('finds a stopped mock by the port saved with it, on any of this computer’s names', () => {
    const stopped = { mock: NOTES, address: 'http://127.0.0.1:8141', standing: 'not-running' };
    expect(mockLandingOf('http://127.0.0.1:8141/notes', listed())).toEqual(stopped);
    expect(mockLandingOf('http://localhost:8141/notes?done=1', listed())).toEqual(stopped);
    expect(mockLandingOf('http://[::1]:8141', listed())).toEqual(stopped);
  });

  it('finds a running mock by the port it answers on, with the address its place lists', () => {
    const input = listed([row('m-notes', 8141)]);
    expect(mockLandingOf('http://localhost:8141/notes', input)).toEqual({
      mock: NOTES,
      address: 'http://127.0.0.1:8141',
      standing: 'running',
    });
  });

  it('finds a mock that runs for other devices by a network address its place lists, and shows this computer’s', () => {
    const input = listed([row('m-notes', 8141, ['127.0.0.1', '::1', '192.168.1.20'])]);
    expect(mockLandingOf('http://192.168.1.20:8141/notes', input)).toEqual({
      mock: NOTES,
      address: 'http://127.0.0.1:8141',
      standing: 'running',
    });
    expect(mockLandingOf('http://192.168.1.21:8141/notes', input)).toBeNull();
    expect(mockLandingOf('http://192.168.1.20:8141/notes', listed())).toBeNull();
  });

  it('follows a mock started on another port: its saved port lands on nothing while it runs elsewhere', () => {
    const input = listed([row('m-notes', 52001)]);
    expect(mockLandingOf('http://127.0.0.1:52001/notes', input)?.standing).toBe('running');
    expect(mockLandingOf('http://127.0.0.1:8141/notes', input)).toBeNull();
  });

  it('takes the mock that answers on a port before one only saved on it', () => {
    const twin = { uid: 'm-twin', name: 'Twin', port: 8141 };
    const input = listed([row('m-twin', 8141)], [NOTES, twin]);
    expect(mockLandingOf('http://127.0.0.1:8141', input)?.mock).toBe(twin);
  });

  it('takes the first of several stopped mocks saved on one port, in the workspace’s order', () => {
    const twin = { uid: 'm-twin', name: 'Twin', port: 8141 };
    expect(mockLandingOf('http://127.0.0.1:8141', listed([], [twin, NOTES]))?.mock).toBe(twin);
    expect(mockLandingOf('http://127.0.0.1:8141', listed([], [NOTES, twin]))?.mock).toBe(NOTES);
  });

  it('lands on nothing at a port no mock holds, another host, another scheme or no address', () => {
    expect(mockLandingOf('http://127.0.0.1:3000/notes', listed())).toBeNull();
    expect(mockLandingOf('http://api.openheaders.io:8141/notes', listed())).toBeNull();
    expect(mockLandingOf('https://127.0.0.1:8141/notes', listed())).toBeNull();
    expect(mockLandingOf('ws://127.0.0.1:8141', listed())).toBeNull();
    expect(mockLandingOf('{{baseUrl}}/notes', listed())).toBeNull();
    expect(mockLandingOf('', listed())).toBeNull();
  });

  it('reads the port a plain address leaves out as 80', () => {
    const web = { uid: 'm-web', name: 'Web', port: 80 };
    expect(mockLandingOf('http://localhost/notes', listed([], [web]))?.mock).toBe(web);
  });

  it('finds a running mock at a host its place lists beyond this computer’s names', () => {
    const input = listed([row('m-notes', 8141, ['127.0.0.1', '192.168.1.20'])]);
    expect(mockLandingOf('http://192.168.1.20:8141/notes', input)?.standing).toBe('running');
    expect(mockLandingOf('http://192.168.1.21:8141/notes', input)).toBeNull();
  });

  it('never reads a place that could not be asked as a mock that does not run', () => {
    const input: MockLandingInput<typeof NOTES> = { mocks: MOCKS, runs: { kind: 'unasked' }, reachable: true };
    expect(mockLandingOf('http://127.0.0.1:8141', input)?.standing).toBe('unasked');
  });

  it('says a request run where the mock cannot be dialled does not reach it, running or not', () => {
    const away = (running: RunningMockRow[]): MockLandingInput<typeof NOTES> => ({
      mocks: MOCKS,
      runs: { kind: 'list', running },
      reachable: false,
    });
    expect(mockLandingOf('http://127.0.0.1:8141', away([]))?.standing).toBe('unreachable');
    expect(mockLandingOf('http://127.0.0.1:8141', away([row('m-notes', 8141)]))?.standing).toBe('unreachable');
  });

  it('lands on nothing where the running row names a mock the workspace no longer holds', () => {
    expect(mockLandingOf('http://127.0.0.1:9000', listed([row('m-gone', 9000)]))).toBeNull();
  });
});

describe('placeReachesMocks', () => {
  it('holds this surface and the desktop app beside it as one computer, the server as another', () => {
    expect(placeReachesMocks('here', 'desktop-app')).toBe(true);
    expect(placeReachesMocks('desktop-app', 'desktop-app')).toBe(true);
    expect(placeReachesMocks('workspace-server', 'desktop-app')).toBe(false);
    expect(placeReachesMocks('workspace-server', 'workspace-server')).toBe(true);
  });
});

describe('mockLandingOf — a mock its place answers at a path of the place’s one address', () => {
  const AT = 'https://mocks.openheaders.io';

  function served(mockUid: string, path: string, address = AT): RunningMockRow {
    return { mockUid, port: 443, addresses: ['mocks.openheaders.io'], address: `${address}/${path}` };
  }

  function atServer(rows: RunningMockRow[], more: Partial<MockLandingInput<typeof NOTES>> = {}) {
    return { ...listed(), served: rows, ...more };
  }

  it('finds a running mock by its whole address, and by any path under it', () => {
    const input = atServer([served('m-notes', 'notes-7f3k9q2m'), served('m-tasks', 'tasks-0a1b2c3d')]);
    const notes = { mock: NOTES, address: `${AT}/notes-7f3k9q2m`, standing: 'running' };
    expect(mockLandingOf(`${AT}/notes-7f3k9q2m`, input)).toEqual(notes);
    expect(mockLandingOf(`${AT}/notes-7f3k9q2m/notes/1?done=1`, input)).toEqual(notes);
    expect(mockLandingOf(`${AT}/tasks-0a1b2c3d/`, input)?.mock).toBe(TASKS);
  });

  it('tells two mocks of one address apart by their letters, never by the host and port they share', () => {
    const input = atServer([served('m-notes', 'notes-7f3k9q2m'), served('m-tasks', 'tasks-0a1b2c3d')]);
    expect(mockLandingOf(`${AT}/tasks-0a1b2c3d/notes`, input)?.mock).toBe(TASKS);
    expect(mockLandingOf(`${AT}/other-zzzzzzzz`, input)).toBeNull();
    expect(mockLandingOf(AT, input)).toBeNull();
  });

  it('finds a renamed mock by the letters alone, as the place’s door does', () => {
    const input = atServer([served('m-notes', 'notes-7f3k9q2m')]);
    expect(mockLandingOf(`${AT}/shopping-list-7f3k9q2m/notes`, input)?.mock).toBe(NOTES);
    expect(mockLandingOf(`${AT}/7f3k9q2m`, input)?.mock).toBe(NOTES);
  });

  it('holds the address to its scheme, its host and its port', () => {
    const input = atServer([served('m-notes', 'notes-7f3k9q2m')]);
    expect(mockLandingOf('http://mocks.openheaders.io/notes-7f3k9q2m', input)).toBeNull();
    expect(mockLandingOf('https://mocks.openheaders.io:8443/notes-7f3k9q2m', input)).toBeNull();
    expect(mockLandingOf('https://other.openheaders.io/notes-7f3k9q2m', input)).toBeNull();
    expect(mockLandingOf('https://mocks.openheaders.io:443/notes-7f3k9q2m', input)?.mock).toBe(NOTES);
  });

  it('reads a plain-http address with a port of its own the same way', () => {
    const lan = 'http://192.168.1.20:8139';
    const input = atServer([served('m-notes', 'notes-7f3k9q2m', lan), served('m-tasks', 'tasks-0a1b2c3d', lan)]);
    expect(mockLandingOf(`${lan}/tasks-0a1b2c3d/notes`, input)).toEqual({
      mock: TASKS,
      address: `${lan}/tasks-0a1b2c3d`,
      standing: 'running',
    });
  });

  it('is reached from wherever the request runs: the address is one any caller writes', () => {
    const input = atServer([served('m-notes', 'notes-7f3k9q2m')], { reachable: false });
    expect(mockLandingOf(`${AT}/notes-7f3k9q2m`, input)?.standing).toBe('running');
  });

  it('lands on nothing while the mock is stopped: its path is the place’s to give', () => {
    expect(mockLandingOf(`${AT}/notes-7f3k9q2m`, atServer([]))).toBeNull();
  });

  it('lands on nothing where the running row names a mock the workspace no longer holds', () => {
    expect(mockLandingOf(`${AT}/gone-9z9z9z9z`, atServer([served('m-gone', 'gone-9z9z9z9z')]))).toBeNull();
  });

  it('a stopped mock is known by its saved port only where its own Start goes to a place that answers it there', () => {
    const onlyTasks = atServer([], { startsAtSavedPort: (mock) => mock.uid === 'm-tasks' });
    expect(mockLandingOf('http://127.0.0.1:8141', onlyTasks)).toBeNull();
    expect(mockLandingOf('http://127.0.0.1:8142', onlyTasks)?.mock).toBe(TASKS);
  });
});
