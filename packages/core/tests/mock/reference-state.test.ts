/**
 * Where a `{{mock.<key>}}` reference stands: read from the workspace's
 * mocks and what runs, a key joined to a running row by the mock's uid,
 * and the resolver's registry made from the same states.
 */

import { describe, expect, it } from 'vitest';
import {
  type MockReferenceInput,
  mockKeyOfReference,
  mockReferenceStateOf,
  mockReferenceStates,
  mockRegistryOf,
  placeReachesMocks,
  runningMockAddress,
} from '../../src/mock';
import { VariableResolver } from '../../src/variables';

const notes = { uid: 'aaaa0001', key: 'notes', name: 'Notes' };
const tasks = { uid: 'bbbb0002', key: 'Tasks', name: 'Tasks' };

type Named = typeof notes;

const running = (mockUid: string, port: number, addresses = ['127.0.0.1', '::1']) => ({ mockUid, port, addresses });

function input(over: Partial<MockReferenceInput<Named>> = {}): MockReferenceInput<Named> {
  return {
    mocks: [notes, tasks],
    runs: { kind: 'list', running: [running(notes.uid, 8141)] },
    reachable: true,
    ...over,
  };
}

describe('runningMockAddress', () => {
  it('is the first address that answers, an IPv6 literal in its brackets', () => {
    expect(runningMockAddress({ addresses: ['127.0.0.1', '::1'], port: 8141 })).toBe('http://127.0.0.1:8141');
    expect(runningMockAddress({ addresses: ['::1'], port: 9000 })).toBe('http://[::1]:9000');
    expect(runningMockAddress({ addresses: [], port: 8141 })).toBeNull();
  });
});

describe('placeReachesMocks', () => {
  it('reaches a mock on the same machine: this surface and the desktop app beside it are one', () => {
    expect(placeReachesMocks('here', 'here')).toBe(true);
    expect(placeReachesMocks('here', 'desktop-app')).toBe(true);
    expect(placeReachesMocks('desktop-app', 'desktop-app')).toBe(true);
    expect(placeReachesMocks('desktop-app', 'here')).toBe(true);
    expect(placeReachesMocks('workspace-server', 'workspace-server')).toBe(true);
  });

  it('never reaches across to or from the workspace’s server', () => {
    expect(placeReachesMocks('workspace-server', 'here')).toBe(false);
    expect(placeReachesMocks('workspace-server', 'desktop-app')).toBe(false);
    expect(placeReachesMocks('here', 'workspace-server')).toBe(false);
    expect(placeReachesMocks('desktop-app', 'workspace-server')).toBe(false);
  });
});

describe('mockKeyOfReference', () => {
  it('reads the key a reference names a mock by, as written', () => {
    expect(mockKeyOfReference('mock.notes')).toBe('notes');
    expect(mockKeyOfReference(' mock.Notes-v2 ')).toBe('Notes-v2');
  });

  it('reads no other reference as a mock’s', () => {
    for (const reference of ['notes', 'env.notes', 'call.path.id', 'Mock.notes', 'mock.', '']) {
      expect(mockKeyOfReference(reference), reference).toBeNull();
    }
  });
});

describe('mockReferenceStates', () => {
  it('reads a mock that runs with the address it answers on, and one that does not as not running', () => {
    const states = mockReferenceStates(input());
    expect(mockReferenceStateOf(states, 'notes')).toEqual({
      kind: 'running',
      mock: notes,
      address: 'http://127.0.0.1:8141',
    });
    expect(mockReferenceStateOf(states, 'tasks')).toEqual({ kind: 'not-running', mock: tasks });
  });

  it('compares a key without case, whichever side holds the capital', () => {
    const states = mockReferenceStates(input());
    expect(mockReferenceStateOf(states, 'NOTES').kind).toBe('running');
    expect(mockReferenceStateOf(states, 'tasks').kind).toBe('not-running');
  });

  it('reads a key no mock holds as no mock', () => {
    const states = mockReferenceStates(input());
    expect(mockReferenceStateOf(states, 'users')).toEqual({ kind: 'no-mock' });
    expect(mockReferenceStateOf(mockReferenceStates(input({ mocks: [] })), 'notes')).toEqual({ kind: 'no-mock' });
  });

  it('never reads a place that was not asked, or no place at all, as a mock that does not run', () => {
    const unasked = mockReferenceStates(input({ runs: { kind: 'unasked' } }));
    expect(mockReferenceStateOf(unasked, 'notes')).toEqual({ kind: 'unasked', mock: notes });
    expect(mockReferenceStateOf(unasked, 'tasks')).toEqual({ kind: 'unasked', mock: tasks });

    const noPlace = mockReferenceStates(input({ runs: { kind: 'no-place' } }));
    expect(mockReferenceStateOf(noPlace, 'notes')).toEqual({ kind: 'no-place', mock: notes });
    expect(mockReferenceStateOf(noPlace, 'users')).toEqual({ kind: 'no-mock' });
  });

  it('reads a mock that runs where the request’s own place cannot dial as unreachable, its address kept', () => {
    const states = mockReferenceStates(input({ reachable: false }));
    expect(mockReferenceStateOf(states, 'notes')).toEqual({
      kind: 'unreachable',
      mock: notes,
      address: 'http://127.0.0.1:8141',
    });
    expect(mockReferenceStateOf(states, 'tasks')).toEqual({ kind: 'not-running', mock: tasks });
  });

  it('reads a running row that names no address as a fact a send cannot use', () => {
    const states = mockReferenceStates(input({ runs: { kind: 'list', running: [running(notes.uid, 8141, [])] } }));
    expect(mockReferenceStateOf(states, 'notes')).toEqual({ kind: 'unasked', mock: notes });
  });

  it('joins a key to what runs by the mock’s uid, never by a name or a port', () => {
    const renamed = { uid: 'cccc0003', key: 'notes-copy', name: 'Notes' };
    const states = mockReferenceStates(
      input({ mocks: [renamed, tasks], runs: { kind: 'list', running: [running(notes.uid, 8141)] } }),
    );
    expect(mockReferenceStateOf(states, 'notes-copy')).toEqual({ kind: 'not-running', mock: renamed });
  });

  it('gives a key two mocks hold to the lowest uid, in every order they arrive', () => {
    const later = { uid: 'zzzz0009', key: 'NOTES', name: 'Notes, again' };
    const runs = { kind: 'list' as const, running: [running(later.uid, 8142)] };
    for (const mocks of [
      [notes, later],
      [later, notes],
    ]) {
      const states = mockReferenceStates(input({ mocks, runs }));
      expect(states.size).toBe(1);
      expect(mockReferenceStateOf(states, 'notes')).toEqual({ kind: 'not-running', mock: notes });
    }
  });
});

describe('mockRegistryOf', () => {
  it('answers each standing a resolver reads, and null for a key no mock holds', () => {
    const registry = mockRegistryOf(mockReferenceStates(input()));
    expect(registry.standingOf('Notes')).toEqual({ kind: 'running', address: 'http://127.0.0.1:8141' });
    expect(registry.standingOf('tasks')).toEqual({ kind: 'not-running' });
    expect(registry.standingOf('users')).toBeNull();

    const elsewhere = mockRegistryOf(mockReferenceStates(input({ reachable: false })));
    expect(elsewhere.standingOf('notes')).toEqual({ kind: 'unreachable' });
    expect(mockRegistryOf(mockReferenceStates(input({ runs: { kind: 'no-place' } }))).standingOf('notes')).toEqual({
      kind: 'no-place',
    });
    expect(mockRegistryOf(mockReferenceStates(input({ runs: { kind: 'unasked' } }))).standingOf('notes')).toEqual({
      kind: 'unasked',
    });
  });

  it('feeds a resolver the address a request is sent to', () => {
    const resolver = new VariableResolver();
    resolver.setMockRegistry(mockRegistryOf(mockReferenceStates(input())));

    expect(resolver.resolveTemplate('{{mock.NOTES}}/notes/1').result).toBe('http://127.0.0.1:8141/notes/1');
    expect(resolver.resolveTemplate('{{mock.tasks}}/tasks').errors[0]).toMatchObject({ reason: 'mock-not-running' });
    expect(resolver.resolveTemplate('{{mock.users}}').errors[0]).toMatchObject({ reason: 'unset-in-scope' });
  });
});
