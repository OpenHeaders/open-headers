import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  HOST_LOCAL_SNAPSHOT_KEYS,
  MIN_SNAPSHOT_SCHEMA_VERSION,
  redactHostLocalSnapshotKeys,
  redactSameDeviceOnlySnapshotKeys,
  redactSensitiveSnapshotKeys,
  redactServerAloneSnapshotKeys,
  SAME_DEVICE_ONLY_SNAPSHOT_KEYS,
  SENSITIVE_SNAPSHOT_KEYS,
  SERVER_ALONE_SNAPSHOT_KEYS,
  SNAPSHOT_SCHEMA_VERSION,
  SYNC_SNAPSHOT_TYPE,
  SyncSnapshotMessageSchema,
  type WorkspaceSnapshot,
  WorkspaceSnapshotSchema,
} from '../../src/protocol';
import { MIN_SCHEMA_VERSION } from '../../src/schemas';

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

describe('SNAPSHOT_SCHEMA_VERSION constants', () => {
  it('current >= min', () => {
    expect(SNAPSHOT_SCHEMA_VERSION).toBeGreaterThanOrEqual(MIN_SNAPSHOT_SCHEMA_VERSION);
  });
});

describe('WorkspaceSnapshotSchema', () => {
  it('round-trips an empty snapshot', () => {
    const snap = makeSnapshot();
    expect(v.parse(WorkspaceSnapshotSchema, snap)).toEqual(snap);
  });

  it('accepts opaque payloads in entity arrays', () => {
    const opaqueRule = { rule: { totally: 'unknown' }, setItemIds: {}, setOrderKeys: {} };
    const snap = makeSnapshot({
      rules: [opaqueRule as unknown as WorkspaceSnapshot['rules'][number]],
    });
    expect(() => v.parse(WorkspaceSnapshotSchema, snap)).not.toThrow();
  });

  it('rejects schemaVersion below the minimum', () => {
    expect(() => v.parse(WorkspaceSnapshotSchema, makeSnapshot({ schemaVersion: 0 }))).toThrow();
  });

  it('rejects an empty workspaceId', () => {
    expect(() => v.parse(WorkspaceSnapshotSchema, makeSnapshot({ workspaceId: '' }))).toThrow();
  });

  it('rejects a missing entity array', () => {
    const snap = makeSnapshot();
    delete (snap as Partial<WorkspaceSnapshot>).rules;
    expect(() => v.parse(WorkspaceSnapshotSchema, snap)).toThrow();
  });

  it('defaults the post-first-cut arrays to empty when an older sender omits them', () => {
    const snap = makeSnapshot();
    for (const key of [
      'grpcRequests',
      'websocketRequests',
      'mqttRequests',
      'graphqlRequests',
      'responseExamples',
      'grpcResponseExamples',
      'wsResponseExamples',
      'mqttResponseExamples',
      'scriptPackages',
      'specs',
      'mocks',
      'people',
      'specRules',
    ] as const) {
      delete (snap as Partial<WorkspaceSnapshot>)[key];
    }
    const parsed = v.parse(WorkspaceSnapshotSchema, snap);
    expect(parsed.people).toEqual([]);
    expect(parsed.specRules).toEqual([]);
    expect(parsed.grpcRequests).toEqual([]);
    expect(parsed.specs).toEqual([]);
    expect(parsed.websocketRequests).toEqual([]);
    expect(parsed.mqttRequests).toEqual([]);
    expect(parsed.graphqlRequests).toEqual([]);
    expect(parsed.mocks).toEqual([]);
  });

  it('validates an embedded takenAtHlc state vector', () => {
    const bad = makeSnapshot({
      takenAtHlc: { sw: { physicalMs: -1, logical: 0, nodeId: 'sw' } },
    });
    expect(() => v.parse(WorkspaceSnapshotSchema, bad)).toThrow();
  });
});

describe('SyncSnapshotMessageSchema', () => {
  it('round-trips a message envelope', () => {
    const msg = { type: SYNC_SNAPSHOT_TYPE, workspaceId: 'ws-1', snapshot: makeSnapshot() };
    expect(v.parse(SyncSnapshotMessageSchema, msg)).toEqual(msg);
  });

  it('rejects an unknown discriminator', () => {
    const msg = { type: 'oh.sync.elsewhere', workspaceId: 'ws-1', snapshot: makeSnapshot() };
    expect(() => v.parse(SyncSnapshotMessageSchema, msg)).toThrow();
  });
});

describe('redactSensitiveSnapshotKeys', () => {
  it('blanks every sensitive array', () => {
    const snap = makeSnapshot({
      vault: [{ vault: { uid: 'v' }, secretUids: ['s1'] } as unknown as WorkspaceSnapshot['vault'][number]],
      oauthBundles: [
        {
          tokens: { ref1: { token: 'secret' } },
          configs: {},
          refreshErrors: {},
          credentialRefs: ['ref1'],
        },
      ],
      liveValues: [
        {
          values: {
            'wf1:__none__': {
              workflowUid: 'wf1',
              environmentId: null,
              stepCaptures: { s1: { token: 'secret' } },
              extractedAt: 1,
              expiresAt: null,
            },
          },
          runKeys: ['wf1:__none__'],
        },
      ],
    });
    const redacted = redactSensitiveSnapshotKeys(snap);
    for (const key of SENSITIVE_SNAPSHOT_KEYS) expect(redacted[key]).toEqual([]);
  });

  it('leaves non-sensitive arrays untouched (referential equality)', () => {
    const rules = [{ rule: {}, setItemIds: {}, setOrderKeys: {} }] as unknown as WorkspaceSnapshot['rules'];
    const snap = makeSnapshot({ rules });
    const redacted = redactSensitiveSnapshotKeys(snap);
    expect(redacted.rules).toBe(rules);
  });

  it('does not mutate the input', () => {
    const snap = makeSnapshot({
      vault: [{ vault: { uid: 'v' } } as unknown as WorkspaceSnapshot['vault'][number]],
    });
    const before = JSON.parse(JSON.stringify(snap));
    redactSensitiveSnapshotKeys(snap);
    expect(snap).toEqual(before);
  });
});

describe('redactSameDeviceOnlySnapshotKeys', () => {
  it('only lists the vault as same-device-only (strict subset of sensitive keys)', () => {
    expect(SAME_DEVICE_ONLY_SNAPSHOT_KEYS).toEqual(['vault']);
    for (const key of SAME_DEVICE_ONLY_SNAPSHOT_KEYS) {
      expect(SENSITIVE_SNAPSHOT_KEYS).toContain(key);
    }
  });

  it('blanks the vault but keeps derived OAuth + live values flowing', () => {
    const oauthBundles = [
      { tokens: { ref1: { token: 'secret' } }, configs: {}, refreshErrors: {}, credentialRefs: ['ref1'] },
    ] as unknown as WorkspaceSnapshot['oauthBundles'];
    const liveValues = [{ values: {}, runKeys: [] }] as unknown as WorkspaceSnapshot['liveValues'];
    const snap = makeSnapshot({
      vault: [{ vault: { uid: 'v' }, secretUids: ['s1'] } as unknown as WorkspaceSnapshot['vault'][number]],
      oauthBundles,
      liveValues,
    });
    const redacted = redactSameDeviceOnlySnapshotKeys(snap);
    expect(redacted.vault).toEqual([]);
    // OAuth + live values are trust-zone-scoped, not device-scoped — untouched.
    expect(redacted.oauthBundles).toBe(oauthBundles);
    expect(redacted.liveValues).toBe(liveValues);
  });

  it('does not mutate the input', () => {
    const snap = makeSnapshot({
      vault: [{ vault: { uid: 'v' } } as unknown as WorkspaceSnapshot['vault'][number]],
    });
    const before = JSON.parse(JSON.stringify(snap));
    redactSameDeviceOnlySnapshotKeys(snap);
    expect(snap).toEqual(before);
  });
});

describe('redactHostLocalSnapshotKeys', () => {
  it('only lists the layout singleton as host-local', () => {
    expect(HOST_LOCAL_SNAPSHOT_KEYS).toEqual(['layoutState']);
  });

  it('blanks the layout but keeps synced entities flowing', () => {
    const rules = [{ uid: 'r-1' }] as unknown as WorkspaceSnapshot['rules'];
    const snap = makeSnapshot({
      layoutState: [{ layout: { panes: [] } } as unknown as WorkspaceSnapshot['layoutState'][number]],
      rules,
    });
    const redacted = redactHostLocalSnapshotKeys(snap);
    expect(redacted.layoutState).toEqual([]);
    expect(redacted.rules).toBe(rules);
  });

  it('does not mutate the input', () => {
    const snap = makeSnapshot({
      layoutState: [{ layout: {} } as unknown as WorkspaceSnapshot['layoutState'][number]],
    });
    const before = JSON.parse(JSON.stringify(snap));
    redactHostLocalSnapshotKeys(snap);
    expect(snap).toEqual(before);
  });
});

describe('redactServerAloneSnapshotKeys', () => {
  const people: WorkspaceSnapshot['people'] = [
    {
      people: {
        schemaVersion: MIN_SCHEMA_VERSION,
        rows: [{ id: '0190a000-0000-7000-8000-00000000000a', name: 'John Doe', kind: 'user' }],
      },
    },
  ];

  it("only lists the people record as the server's alone, a key none of the other three lists hold", () => {
    expect(SERVER_ALONE_SNAPSHOT_KEYS).toEqual(['people']);
    const others: readonly string[] = [
      ...SENSITIVE_SNAPSHOT_KEYS,
      ...SAME_DEVICE_ONLY_SNAPSHOT_KEYS,
      ...HOST_LOCAL_SNAPSHOT_KEYS,
    ];
    for (const key of SERVER_ALONE_SNAPSHOT_KEYS) expect(others).not.toContain(key);
  });

  it('blanks the people record but keeps synced entities flowing', () => {
    const rules = [{ uid: 'r-1' }] as unknown as WorkspaceSnapshot['rules'];
    const redacted = redactServerAloneSnapshotKeys(makeSnapshot({ people, rules }));
    expect(redacted.people).toEqual([]);
    expect(redacted.rules).toBe(rules);
  });

  it('is not what a wire path applies: the three wire emptiers leave the record as written', () => {
    const snap = makeSnapshot({ people });
    expect(redactSensitiveSnapshotKeys(snap).people).toBe(people);
    expect(redactSameDeviceOnlySnapshotKeys(snap).people).toBe(people);
    expect(redactHostLocalSnapshotKeys(snap).people).toBe(people);
  });

  it('does not mutate the input', () => {
    const snap = makeSnapshot({ people });
    const before = JSON.parse(JSON.stringify(snap));
    redactServerAloneSnapshotKeys(snap);
    expect(snap).toEqual(before);
  });
});
