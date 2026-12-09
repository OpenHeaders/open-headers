/**
 * Pure-function tests for seeding a workflow from the request tree — the
 * "Create Workflow…" door of a collection or a folder, and a new
 * workflow's "From a collection". Covers:
 *
 *   - collectRequestSeeds walks the container subtree depth-first so
 *     seed order always matches the sidebar's visual order, including
 *     requests nested in folders.
 *   - `selectedUids` filters to the picker's checked set while tree
 *     order — not selection order — decides result order.
 *   - Folders contribute nothing themselves; empty trees / empty
 *     selections yield empty seed lists.
 *   - What seeds a step is what the step picker offers: an HTTP and a
 *     GraphQL request a call, an MQTT request a listen where the surface
 *     authors session steps; a request of any other kind none.
 *   - The containers a start lists are the ones that hold such a request.
 *   - Staging: a call with its whole response captured for a workflow
 *     made from requests, a bare step for one that exists, a listen on
 *     its session request.
 */

import type { DraftWorkflow } from '@openheaders/core/live';
import { isCallStep, isListenStep } from '@openheaders/core/live';
import type { FolderNode, RequestNode, TreeNode } from '@openheaders/core/types';
import {
  collectRequestSeeds,
  seedContainersOf,
  seedOfNode,
  stageSeedSteps,
} from '@openheaders/ui/workbench/components/live/workflow-seed';
import { describe, expect, it } from 'vitest';

const CALLS_ONLY = { sessionAuthoring: false };
const WITH_SESSIONS = { sessionAuthoring: true };

function req(uid: string, name: string, method: RequestNode['method'] = 'GET'): RequestNode {
  return { type: 'request', uid, name, path: `requests/auth-c0000001/${name}-${uid}`, method };
}

function folder(uid: string, name: string, children: TreeNode[]): FolderNode {
  return { type: 'folder', uid, name, path: `requests/auth-c0000001/${name}-${uid}`, children };
}

const TREE: TreeNode[] = [
  req('r1000001', 'login', 'POST'),
  folder('f1000001', 'tokens', [req('r1000002', 'refresh', 'POST'), req('r1000003', 'introspect')]),
  req('r1000004', 'profile'),
];

const path = (name: string, uid: string) => `requests/notes-c0000002/${name}-${uid}`;
const GRAPHQL: TreeNode = {
  type: 'graphql-request',
  uid: 'g1000001',
  name: 'viewer',
  path: path('viewer', 'g1000001'),
};
const MQTT: TreeNode = { type: 'mqtt-request', uid: 'm1000001', name: 'events', path: path('events', 'm1000001') };
const GRPC: TreeNode = { type: 'grpc-request', uid: 'p1000001', name: 'GetNote', path: path('GetNote', 'p1000001') };
const SOCKET: TreeNode = {
  type: 'websocket-request',
  uid: 'w1000001',
  name: 'stream',
  path: path('stream', 'w1000001'),
  flavor: 'raw',
};
const MIXED: TreeNode[] = [
  req('r2000001', 'sign-in', 'POST'),
  folder('f2000001', 'graphql', [GRAPHQL]),
  GRPC,
  SOCKET,
  MQTT,
];

function emptyDraft(): DraftWorkflow {
  return {
    name: '',
    description: '',
    steps: [],
    refresh: { kind: 'manual' },
    enabled: true,
    waitBetweenCallsMs: 0,
  };
}

describe('collectRequestSeeds', () => {
  it('collects all requests depth-first in sidebar order', () => {
    expect(collectRequestSeeds(TREE, CALLS_ONLY)).toEqual([
      { requestUid: 'r1000001', requestName: 'login', method: 'POST' },
      { requestUid: 'r1000002', requestName: 'refresh', method: 'POST' },
      { requestUid: 'r1000003', requestName: 'introspect', method: 'GET' },
      { requestUid: 'r1000004', requestName: 'profile', method: 'GET' },
    ]);
  });

  it('filters to the selected uid set', () => {
    const seeds = collectRequestSeeds(TREE, CALLS_ONLY, new Set(['r1000003', 'r1000001']));
    expect(seeds.map((s) => s.requestUid)).toEqual(['r1000001', 'r1000003']);
  });

  it('keeps tree order regardless of selection-set construction order', () => {
    const seeds = collectRequestSeeds(TREE, CALLS_ONLY, new Set(['r1000004', 'r1000002']));
    expect(seeds.map((s) => s.requestUid)).toEqual(['r1000002', 'r1000004']);
  });

  it('returns empty for an empty tree, folders-only tree, or empty selection', () => {
    expect(collectRequestSeeds([], CALLS_ONLY)).toEqual([]);
    expect(collectRequestSeeds([folder('f1000002', 'empty', [])], CALLS_ONLY)).toEqual([]);
    expect(collectRequestSeeds(TREE, CALLS_ONLY, new Set())).toEqual([]);
  });

  it('descends nested folders', () => {
    const nested: TreeNode[] = [folder('f1000003', 'outer', [folder('f1000004', 'inner', [req('r1000005', 'deep')])])];
    expect(collectRequestSeeds(nested, CALLS_ONLY).map((s) => s.requestUid)).toEqual(['r1000005']);
  });

  it('seeds a GraphQL request as a call on every surface, and an MQTT request where session steps are authored', () => {
    expect(collectRequestSeeds(MIXED, CALLS_ONLY)).toEqual([
      { requestUid: 'r2000001', requestName: 'sign-in', method: 'POST' },
      { requestUid: 'g1000001', requestName: 'viewer', method: 'GQL', kind: 'graphql' },
    ]);
    expect(collectRequestSeeds(MIXED, WITH_SESSIONS).map((s) => s.requestUid)).toEqual([
      'r2000001',
      'g1000001',
      'm1000001',
    ]);
  });
});

describe('seedOfNode', () => {
  it('gives no seed for a request no step speaks yet, nor for a folder', () => {
    expect(seedOfNode(GRPC, WITH_SESSIONS)).toBeNull();
    expect(seedOfNode(SOCKET, WITH_SESSIONS)).toBeNull();
    expect(seedOfNode(folder('f2000002', 'any', [req('r2000002', 'inside')]), WITH_SESSIONS)).toBeNull();
  });

  it('seeds an MQTT request under its own code', () => {
    expect(seedOfNode(MQTT, WITH_SESSIONS)).toEqual({
      requestUid: 'm1000001',
      requestName: 'events',
      method: 'MQTT',
      kind: 'mqtt',
    });
    expect(seedOfNode(MQTT, CALLS_ONLY)).toBeNull();
  });
});

describe('seedContainersOf', () => {
  const collections = [
    { uid: 'c0000001', name: 'Auth', tree: TREE },
    { uid: 'c0000002', name: 'Streams', tree: [GRPC, SOCKET, folder('f3000001', 'topics', [MQTT])] },
    { uid: 'c0000003', name: 'Empty', tree: [] },
  ];

  it('lists each collection ahead of its folders, and leaves out a container with nothing to seed', () => {
    expect(seedContainersOf(collections, CALLS_ONLY).map((c) => [c.name, c.depth])).toEqual([
      ['Auth', 0],
      ['tokens', 1],
    ]);
  });

  it('lists a container an MQTT request alone fills where session steps are authored', () => {
    expect(seedContainersOf(collections, WITH_SESSIONS).map((c) => [c.name, c.depth])).toEqual([
      ['Auth', 0],
      ['tokens', 1],
      ['Streams', 0],
      ['topics', 1],
    ]);
  });
});

describe('stageSeedSteps', () => {
  const seeds = collectRequestSeeds(MIXED, WITH_SESSIONS);

  it('stages a call for each request with its whole response captured, and a listen on a session request', () => {
    const staged = stageSeedSteps(emptyDraft(), seeds, { captureBody: true });
    expect(staged.steps.map((step) => step.id)).toEqual(['step1', 'step2', 'step3']);
    const [signIn, viewer, events] = staged.steps;
    expect(isCallStep(signIn) && signIn.requestUid).toBe('r2000001');
    expect(isCallStep(viewer) && viewer.requestUid).toBe('g1000001');
    expect(isCallStep(signIn) && signIn.captures.map((c) => [c.name, c.extractor])).toEqual([
      ['capture1', { kind: 'whole-body' }],
    ]);
    expect(isListenStep(events) && events.sessionRequestUid).toBe('m1000001');
    expect(isListenStep(events) && events.captures).toEqual([]);
  });

  it('stages bare steps after the steps a workflow already holds', () => {
    const first = stageSeedSteps(emptyDraft(), seeds.slice(0, 1), { captureBody: false });
    const staged = stageSeedSteps(first, seeds.slice(1), { captureBody: false });
    expect(staged.steps.map((step) => step.id)).toEqual(['step1', 'step2', 'step3']);
    expect(staged.steps.every((step) => !isCallStep(step) || step.captures.length === 0)).toBe(true);
    expect(staged.steps[0]).toBe(first.steps[0]);
  });

  it('leaves a draft as it is with no seed', () => {
    const draft = emptyDraft();
    expect(stageSeedSteps(draft, [], { captureBody: true })).toBe(draft);
  });
});
