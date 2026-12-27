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
