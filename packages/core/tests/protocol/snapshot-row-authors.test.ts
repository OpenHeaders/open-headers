/**
 * A snapshot with the authors taken off every row: what the public copy
 * carries. The key is gone from the row, not left behind empty;
 * everything else of the row and of the snapshot is as it was.
 */

import { describe, expect, it } from 'vitest';

import {
  redactHostLocalSnapshotKeys,
  redactSameDeviceOnlySnapshotKeys,
  redactSensitiveSnapshotKeys,
  redactSnapshotRowAuthors,
  SNAPSHOT_SCHEMA_VERSION,
  type WorkspaceSnapshot,
} from '../../src/protocol';
import { buildPublicWorkspaceSnapshot } from '../../src/protocol/public-workspace-snapshot';
import { MIN_SCHEMA_VERSION } from '../../src/schemas';

const JOHN = '0190a000-0000-7000-8000-00000000000a';
const JANE = '0190a000-0000-7000-8000-00000000000b';

function makeSnapshot(overrides: Partial<WorkspaceSnapshot> = {}): WorkspaceSnapshot {
  return {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    workspaceId: 'ws-1',
    takenAtHlc: { sw: { physicalMs: 100, logical: 0, nodeId: 'sw' } },
    rules: [],
    environments: [],
    collections: [],
    workspaceVariables: [],
    vault: [],
    trustedRoots: [],
    specRules: [],
    workspaceRoots: [],
    people: [],
    folders: [],
    requests: [],
    requestCollections: [],
    requestFolders: [],
    grpcRequests: [],
    websocketRequests: [],
    mqttRequests: [],
    graphqlRequests: [],
    responseExamples: [],
    grpcResponseExamples: [],
    wsResponseExamples: [],
    mqttResponseExamples: [],
    scriptPackages: [],
    specs: [],
    mocks: [],
    templates: [],
    templateCollections: [],
    templateFolders: [],
    liveVariables: [],
    liveWorkflows: [],
    liveValues: [],
    liveFallbackPriority: [],
    oauthBundles: [],
    pauseMarkers: [],
    layoutState: [],
    files: [],
    ...overrides,
  };
}

const pauseMarkers: WorkspaceSnapshot['pauseMarkers'] = [
  {
    markers: { 'col-1': 'paused' },
    entries: [{ type: 'collection', uid: 'col-1', marker: 'paused' }],
    authors: { by: JOHN },
  },
];

const files: WorkspaceSnapshot['files'] = [
  { refs: [], fileIds: [], authors: { by: JOHN, except: { 'meta.note': JANE, 'meta.seen': null } } },
];

const fallback: WorkspaceSnapshot['liveFallbackPriority'] = [
  { members: {}, principalIds: [], authors: { except: { order: JANE } } },
];

const layoutState: WorkspaceSnapshot['layoutState'] = [{ layout: null }];

describe('redactSnapshotRowAuthors', () => {
  it('takes the authors off a row, in each form the row can carry them', () => {
    const redacted = redactSnapshotRowAuthors(makeSnapshot({ pauseMarkers, files, liveFallbackPriority: fallback }));
    expect(redacted.pauseMarkers).toStrictEqual([
      { markers: { 'col-1': 'paused' }, entries: [{ type: 'collection', uid: 'col-1', marker: 'paused' }] },
    ]);
    expect(redacted.files).toStrictEqual([{ refs: [], fileIds: [] }]);
    expect(redacted.liveFallbackPriority).toStrictEqual([{ members: {}, principalIds: [] }]);
  });

  it('removes the key — a row does not keep an empty one', () => {
    const redacted = redactSnapshotRowAuthors(makeSnapshot({ pauseMarkers }));
    expect(Object.hasOwn(redacted.pauseMarkers[0], 'authors')).toBe(false);
  });

  it('leaves a row that names nobody equal to what it was', () => {
    const redacted = redactSnapshotRowAuthors(makeSnapshot({ layoutState }));
    expect(redacted.layoutState).toStrictEqual([{ layout: null }]);
  });

  it('names no person anywhere in what it returns', () => {
    const redacted = redactSnapshotRowAuthors(makeSnapshot({ pauseMarkers, files, liveFallbackPriority: fallback }));
    const text = JSON.stringify(redacted);
    expect(text).not.toContain(JOHN);
    expect(text).not.toContain(JANE);
    expect(text).not.toContain('authors');
  });

  it('keeps the snapshot it was given: its version, its workspace, its watermark and every row key', () => {
    const snapshot = makeSnapshot({ pauseMarkers });
    const redacted = redactSnapshotRowAuthors(snapshot);
    expect(Object.keys(redacted).sort()).toEqual(Object.keys(snapshot).sort());
    expect(redacted.schemaVersion).toBe(snapshot.schemaVersion);
    expect(redacted.workspaceId).toBe('ws-1');
    expect(redacted.takenAtHlc).toBe(snapshot.takenAtHlc);
  });

  it('does not mutate the input', () => {
    const snapshot = makeSnapshot({ pauseMarkers, files });
    const before = JSON.parse(JSON.stringify(snapshot));
    redactSnapshotRowAuthors(snapshot);
    expect(snapshot).toEqual(before);
  });

  it('is not what a wire path applies: the three wire emptiers leave the authors as sent', () => {
    const snapshot = makeSnapshot({ pauseMarkers });
    expect(redactSensitiveSnapshotKeys(snapshot).pauseMarkers).toBe(pauseMarkers);
    expect(redactSameDeviceOnlySnapshotKeys(snapshot).pauseMarkers).toBe(pauseMarkers);
    expect(redactHostLocalSnapshotKeys(snapshot).pauseMarkers).toBe(pauseMarkers);
  });
});

describe('the public copy', () => {
  it('names no author: every row leaves without who its fields are by', () => {
    const people: WorkspaceSnapshot['people'] = [
      { people: { schemaVersion: MIN_SCHEMA_VERSION, rows: [{ id: JOHN, name: 'John Doe', kind: 'user' }] } },
    ];
    const { snapshot } = buildPublicWorkspaceSnapshot(makeSnapshot({ people, files }));
    expect(snapshot.files).toStrictEqual([{ refs: [], fileIds: [] }]);
    const text = JSON.stringify(snapshot);
    expect(text).not.toContain(JOHN);
    expect(text).not.toContain(JANE);
  });
});
