/**
 * Mock legs of the workspace-export spine: build (canonical path, the
 * key written only when mocks are given), the YAML round-trip through
 * parse (a row of an unknown kind whole, an older file with no key),
 * diff (uid, then name, workspace-wide — never the reference key) and
 * the plan (a fresh uid keeps the key, the port and every row id).
 */

import { parseMock } from '@openheaders/core/codec/yaml';
import type { Mock } from '@openheaders/core/types';
import {
  applyBackupRestoreToggle,
  buildImportPlan,
  buildWorkspaceExport,
  diffWorkspaceExport,
  parseWorkspaceExport,
  serializeEntityYaml,
  serializeWorkspaceExport,
  type TargetWorkspaceState,
} from '@openheaders/core/workspace-export';
import { describe, expect, it } from 'vitest';
import { makeAnswer, makeMock, makeRoute } from '../mock/fixtures';

const MULTI_LINE_BODY = '{\n  "id": "{{call.path.id}}",\n  "title": "Buy milk"\n}\n';

function baseInput(mocks?: Mock[]): Parameters<typeof buildWorkspaceExport>[0] {
  return {
    exportedAt: '2026-11-30T10:00:00.000Z',
    exportId: 'e8a1b2c3',
    source: { app: 'extension', appVersion: '2026.11.3', platform: 'chrome' },
    scope: 'workspace',
    workspace: { uid: '01905000-0000-7000-8000-0000000000aa', name: 'Project' },
    entities: {
      collections: [],
      folders: [],
      rules: [],
      requests: [],
      templates: [],
      environments: [],
      workspaceVars: { schemaVersion: 5, variables: [] },
      liveWorkflows: [],
      liveVariables: [],
      specs: [],
      ...(mocks ? { mocks } : {}),
    },
  };
}

function emptyTarget(): TargetWorkspaceState {
  return {
    collections: [],
    folders: [],
    rules: [],
    requests: [],
    templates: [],
    environments: [],
    liveWorkflows: [],
    liveVariables: [],
    specs: [],
    mocks: [],
  };
}

describe('buildWorkspaceExport — mocks', () => {
  it('carries a mock whole', () => {
    const mock = makeMock({ callerKey: '{{vault.mockKey}}', allowedOrigins: ['https://openheaders.io'] });
    const exp = buildWorkspaceExport(baseInput([mock]));
    expect(exp.entities.mocks).toEqual([mock]);
  });

  it('canonicalizes the mock path from name + uid', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock({ path: 'mocks/totally-wrong' })]));
    expect(exp.entities.mocks?.[0].path).toBe('mocks/notes-mock0001');
  });

  it('writes no mocks key when none are given, and an empty one when the list is empty', () => {
    expect('mocks' in buildWorkspaceExport(baseInput()).entities).toBe(false);
    expect(buildWorkspaceExport(baseInput([])).entities.mocks).toEqual([]);
  });
});

describe('workspace-export YAML round-trip — mocks', () => {
  it('writes mocks after specs, each in the mock field order', () => {
    const yaml = serializeWorkspaceExport(buildWorkspaceExport(baseInput([makeMock()])));
    expect(yaml.indexOf('\n  mocks:')).toBeGreaterThan(yaml.indexOf('\n  specs:'));
    const keys = ['schemaVersion: 5', 'uid: mock0001', 'name: Notes', 'key: notes', 'port: 8141', 'routes:'];
    const at = keys.map((key) => yaml.indexOf(key, yaml.indexOf('\n  mocks:')));
    expect(at.every((index) => index !== -1)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it('parses a mock back as it was written, a multi-line body to the letter', () => {
    const mock = makeMock({
      callerKey: '{{vault.mockKey}}',
      allowedOrigins: ['https://openheaders.io'],
      routes: [makeRoute({ answers: [makeAnswer({ body: MULTI_LINE_BODY, delayMs: 250 })] })],
    });
    const parsed = parseWorkspaceExport(serializeWorkspaceExport(buildWorkspaceExport(baseInput([mock]))));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.drops).toEqual([]);
    expect(parsed.export.entities.mocks).toEqual([mock]);
  });

  it('keeps a route, an answer and a when row of an unknown kind whole', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock()]));
    type RawAnswer = Record<string, unknown> & { when?: unknown[] };
    type RawRoute = Record<string, unknown> & { answers?: RawAnswer[] };
    const raw = JSON.parse(JSON.stringify(exp)) as { entities: { mocks: { routes: RawRoute[] }[] } };
    const stream = { uid: 'route0zz', kind: 'stream', path: '/events', frames: [{ after: 10, text: 'tick' }] };
    const script = { uid: 'answer0z', kind: 'script', source: 'return 200;' };
    const older = { uid: 'when000z', kind: 'older-than', of: 'headers.date', days: 3 };
    raw.entities.mocks[0].routes.push(stream);
    raw.entities.mocks[0].routes[1].answers?.push(script);
    raw.entities.mocks[0].routes[1].answers?.[0].when?.push(older);

    const fromJson = parseWorkspaceExport(JSON.stringify(raw));
    expect(fromJson.ok).toBe(true);
    if (!fromJson.ok) return;
    expect(fromJson.drops).toEqual([]);

    const fromYaml = parseWorkspaceExport(serializeWorkspaceExport(fromJson.export));
    expect(fromYaml.ok).toBe(true);
    if (!fromYaml.ok) return;
    const routes = fromYaml.export.entities.mocks?.[0].routes ?? [];
    expect(routes[2]).toEqual(stream);
    expect(routes[1]).toMatchObject({ answers: [{ uid: 'answer01', when: [older] }, script] });
  });

  it('reads a file written before mocks existed, and gives it no mocks key', () => {
    const yaml = serializeWorkspaceExport(buildWorkspaceExport(baseInput()));
    expect(yaml).not.toContain('mocks:');
    const parsed = parseWorkspaceExport(yaml);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect('mocks' in parsed.export.entities).toBe(false);
    expect(diffWorkspaceExport(parsed.export, emptyTarget()).mocks).toEqual([]);
  });

  it('drops a malformed mock fail-soft, siblings survive', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock()]));
    const raw = JSON.parse(JSON.stringify(exp)) as { entities: { mocks: unknown[] } };
    raw.entities.mocks.push({ ...makeMock({ uid: 'mock0002' }), key: 'not a key' });
    raw.entities.mocks.push({ ...makeMock({ uid: 'mock0003' }), port: 80 });
    const parsed = parseWorkspaceExport(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.export.entities.mocks?.map((m) => m.uid)).toEqual(['mock0001']);
    expect(parsed.drops.map((d) => [d.path, d.uid])).toEqual([
      ['entities.mocks[1]', 'mock0002'],
      ['entities.mocks[2]', 'mock0003'],
    ]);
  });
});

describe('serializeEntityYaml — mock', () => {
  it('writes the mock in its field order, the path after the known keys', () => {
    const yaml = serializeEntityYaml('mock', makeMock());
    const lines = yaml.split('\n').filter((line) => /^[a-zA-Z]/.test(line));
    expect(lines.map((line) => line.split(':')[0])).toEqual([
      'schemaVersion',
      'uid',
      'name',
      'key',
      'port',
      'allowedOrigins',
      'routes',
      'path',
    ]);
  });

  it('the text of a mock reads back as the mock, a row of an unknown kind and a multi-line body with it', () => {
    const exp = buildWorkspaceExport(baseInput());
    const stream = { uid: 'route0zz', kind: 'stream', path: '/events', frames: [{ after: 10, text: 'tick' }] };
    const routes = [makeRoute({ answers: [makeAnswer({ body: MULTI_LINE_BODY })] }), stream];
    const parsed = parseWorkspaceExport(
      JSON.stringify({ ...exp, entities: { ...exp.entities, mocks: [{ ...makeMock(), routes }] } }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const mock = parsed.export.entities.mocks?.[0];
    expect(mock).toBeDefined();
    if (!mock) return;
    expect(parseMock(serializeEntityYaml('mock', mock), { path: mock.path }).value).toEqual(mock);
  });
});

describe('diffWorkspaceExport — mocks', () => {
  it('reports no-collision against an empty target with new-uid default', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock()]));
    const diff = diffWorkspaceExport(exp, emptyTarget());
    expect(diff.mocks).toHaveLength(1);
    expect(diff.mocks[0].state).toBe('no-collision');
    expect(diff.mocks[0].defaultStrategy).toBe('new-uid');
    expect(diff.mocks[0].allowedStrategies).toEqual(['new-uid', 'update', 'skip']);
  });

  it('matches by uid, then by name workspace-wide', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock()]));
    const byUid = diffWorkspaceExport(exp, { ...emptyTarget(), mocks: [makeMock({ name: 'Renamed', key: 'other' })] });
    expect(byUid.mocks[0].state).toBe('collision-uid');
    const byName = diffWorkspaceExport(exp, { ...emptyTarget(), mocks: [makeMock({ uid: 'mock0009', key: 'other' })] });
    expect(byName.mocks[0].state).toBe('collision-name');
    expect(byName.mocks[0].matchedTarget?.uid).toBe('mock0009');
  });

  it('does not match a mock that only holds the same key or the same port', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock()]));
    const diff = diffWorkspaceExport(exp, {
      ...emptyTarget(),
      mocks: [makeMock({ uid: 'mock0009', name: 'Tasks', path: 'mocks/tasks-mock0009' })],
    });
    expect(diff.mocks[0].state).toBe('no-collision');
  });

  it('the backup-restore switch flips a uid match to update, never a name match', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock()]));
    const byUid = applyBackupRestoreToggle(diffWorkspaceExport(exp, { ...emptyTarget(), mocks: [makeMock()] }));
    expect(byUid.mocks[0].defaultStrategy).toBe('update');
    const byName = applyBackupRestoreToggle(
      diffWorkspaceExport(exp, { ...emptyTarget(), mocks: [makeMock({ uid: 'mock0009' })] }),
    );
    expect(byName.mocks[0].defaultStrategy).toBe('new-uid');
  });
});

describe('buildImportPlan — mocks', () => {
  it('creates with a fresh uid and a renamed folder, the key, the port and the row ids kept', () => {
    const mock = makeMock();
    const exp = buildWorkspaceExport(baseInput([mock]));
    const target = emptyTarget();
    const plan = buildImportPlan(exp, diffWorkspaceExport(exp, target), target);
    expect(plan.mocks).toHaveLength(1);
    const entry = plan.mocks[0];
    expect(entry.action).toBe('create');
    expect(entry.entity.uid).not.toBe('mock0001');
    expect(entry.entity.path).toBe(`mocks/notes-${entry.entity.uid}`);
    expect(entry.entity.key).toBe('notes');
    expect(entry.entity.port).toBe(8141);
    expect(entry.entity.routes).toEqual(mock.routes);
    expect(plan.uidRemap.mock0001).toBe(entry.entity.uid);
  });

  it('a fresh uid beside a mock holding the same key is planned, not refused', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock()]));
    const target: TargetWorkspaceState = {
      ...emptyTarget(),
      mocks: [makeMock({ uid: 'mock0009', name: 'Tasks', path: 'mocks/tasks-mock0009' })],
    };
    const plan = buildImportPlan(exp, diffWorkspaceExport(exp, target), target);
    expect(plan.mocks[0].action).toBe('create');
    expect(plan.mocks[0].entity.key).toBe('notes');
  });

  it('updates in place on uid collision when chosen, the target path kept', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock({ name: 'Notes v2', port: 8150 })]));
    const target: TargetWorkspaceState = { ...emptyTarget(), mocks: [makeMock()] };
    const plan = buildImportPlan(exp, diffWorkspaceExport(exp, target), target, { mocks: { mock0001: 'update' } });
    expect(plan.mocks[0].action).toBe('update');
    expect(plan.mocks[0].targetUid).toBe('mock0001');
    expect(plan.mocks[0].entity.name).toBe('Notes v2');
    expect(plan.mocks[0].entity.port).toBe(8150);
  });

  it('skips when chosen', () => {
    const exp = buildWorkspaceExport(baseInput([makeMock()]));
    const target: TargetWorkspaceState = { ...emptyTarget(), mocks: [makeMock()] };
    const plan = buildImportPlan(exp, diffWorkspaceExport(exp, target), target, { mocks: { mock0001: 'skip' } });
    expect(plan.mocks[0].action).toBe('skip');
  });
});
