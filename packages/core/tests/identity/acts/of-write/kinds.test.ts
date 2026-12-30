import { describe, expect, it } from 'vitest';
import { actsOfWrite, isServerAloneKind, kindsWithAWriteRow } from '../../../../src/identity';
import { isHeldByGrantAlone, WORKSPACE_ACTS_BY_ROLE } from '../../../../src/identity/acts/table';
import type { MutationBody } from '../../../../src/sync/envelope/types';
import * as mutators from '../../../../src/sync/mutators';
import {
  addToSet,
  asked,
  create,
  everyWriteTo,
  fromANewerBuild,
  holding,
  inTheListScope,
  inTheWorkspace,
  moveBefore,
  NOTHING_HELD,
  remove,
  removeFromSet,
  restore,
  setField,
  unsetField,
  WORKSPACE,
} from './_writes';

/** Every kind a workspace syncs with a life of its own, as the wire spells it, and the thing of the table it is. */
const THING_BY_KIND: ReadonlyArray<readonly [kind: string, thing: string]> = [
  ['rule', 'rule'],
  ['collection', 'rule'],
  ['folder', 'rule'],
  ['request', 'request'],
  ['grpcRequest', 'request'],
  ['websocketRequest', 'request'],
  ['mqttRequest', 'request'],
  ['graphqlRequest', 'request'],
  ['request-collection', 'request'],
  ['request-folder', 'request'],
  ['response-example', 'request'],
  ['grpcResponseExample', 'request'],
  ['wsResponseExample', 'request'],
  ['mqttResponseExample', 'request'],
  ['template', 'template'],
  ['template-collection', 'template'],
  ['template-folder', 'template'],
  ['environment', 'environment'],
  ['live-workflow', 'workflow'],
  ['live-variable', 'workflow'],
  ['mock', 'mock'],
  ['spec', 'spec'],
  ['script-package', 'script'],
];

/** The records that are part of a thing: every write to one is the same act. */
const ONE_ACT_BY_KIND: ReadonlyArray<readonly [kind: string, act: string]> = [
  ['pause-markers', 'rule:pause'],
  ['workspace-variables', 'environment:update'],
  ['live-value', 'workflow:run'],
  ['live-fallback-priority', 'workflow:run'],
  ['oauth-bundle', 'request:run'],
  ['trusted-roots', 'certificate:update'],
  ['spec-rules', 'spec:update'],
];

const OUTSIDE_THE_TABLE = ['vault', 'layout-state', 'active-workspace', 'snapshot-watermark', 'not-accepted'];

/** The records the server writes by itself. */
const THE_SERVERS_ALONE = ['people'];

const on = (act: string) => [`${act} on ${WORKSPACE}`];
const judge = (body: MutationBody, prior = NOTHING_HELD) => asked(actsOfWrite(inTheWorkspace(body), prior));

describe('a write to a thing of a workspace', () => {
  it.each(THING_BY_KIND)('%s is a %s: its create, its delete, an update for every other write', (kind, thing) => {
    expect(judge(create(kind))).toEqual(on(`${thing}:create`));
    expect(judge(restore(kind))).toEqual(on(`${thing}:create`));
    expect(judge(remove(kind))).toEqual(on(`${thing}:delete`));
    expect(judge(setField(kind, 'name'))).toEqual(on(`${thing}:update`));
    expect(judge(unsetField(kind, 'description'))).toEqual(on(`${thing}:update`));
    expect(judge(addToSet(kind, 'items', 'child-1'))).toEqual(on(`${thing}:update`));
    expect(judge(removeFromSet(kind, 'items', 'child-1'))).toEqual(on(`${thing}:update`));
    expect(judge(moveBefore(kind, 'items', 'child-1'))).toEqual(on(`${thing}:update`));
  });

  it.each(ONE_ACT_BY_KIND)('every write to %s is %s', (kind, act) => {
    for (const body of everyWriteTo(kind)) expect(judge(body)).toEqual(on(act));
  });
});

describe('a write to the files of a workspace', () => {
  it('is judged by the file its member names: new, known, removed', () => {
    expect(judge(addToSet('files', 'refs', 'file-1'))).toEqual(on('file:create'));
    expect(judge(addToSet('files', 'refs', 'file-1'), holding({ 'file-1': { filename: 'a.json' } }))).toEqual(
      on('file:update'),
    );
    expect(judge(removeFromSet('files', 'refs', 'file-1'))).toEqual(on('file:delete'));
    expect(judge(moveBefore('files', 'refs', 'file-1'))).toEqual(on('file:update'));
  });

  it('is an update when it names no file', () => {
    expect(judge(setField('files', 'name'))).toEqual(on('file:update'));
    expect(judge(addToSet('files', 'other', 'x'))).toEqual(on('file:update'));
  });
});

describe("a write to the order of a tree's collections", () => {
  it.each([
    ['ruleCollections', 'rule:update'],
    ['requestCollections', 'request:update'],
    ['templateCollections', 'template:update'],
  ])('%s is %s', (path, act) => {
    expect(judge(addToSet('workspace-roots', path, 'collection-1'))).toEqual(on(act));
    expect(judge(removeFromSet('workspace-roots', path, 'collection-1'))).toEqual(on(act));
    expect(judge(moveBefore('workspace-roots', path, 'collection-1'))).toEqual(on(act));
  });

  it('is a plain write to the workspace when it names no tree', () => {
    expect(judge(addToSet('workspace-roots', 'mockCollections', 'collection-1'))).toEqual(on('workspace:update'));
    expect(judge(setField('workspace-roots', 'name'))).toEqual(on('workspace:update'));
  });
});

describe('a write the table does not judge', () => {
  it.each(OUTSIDE_THE_TABLE)("%s is the machine's own person's, in a workspace and in the list scope", (kind) => {
    for (const body of everyWriteTo(kind)) {
      expect(actsOfWrite(inTheWorkspace(body), NOTHING_HELD)).toEqual({ judged: 'outside-the-table' });
      expect(actsOfWrite(inTheListScope(body), NOTHING_HELD)).toEqual({ judged: 'outside-the-table' });
    }
  });
});

describe('a write to a record the server writes by itself', () => {
  const SERVER_ALONE = { judged: 'server-alone' };

  it.each(THE_SERVERS_ALONE)("%s is no person's, whatever the write, in a workspace and in the list scope", (kind) => {
    for (const body of [...everyWriteTo(kind), ...everyWriteTo(kind, 'rows'), fromANewerBuild(kind)]) {
      expect(actsOfWrite(inTheWorkspace(body), NOTHING_HELD)).toEqual(SERVER_ALONE);
      expect(actsOfWrite(inTheListScope(body), NOTHING_HELD)).toEqual(SERVER_ALONE);
    }
  });

  it.each(THE_SERVERS_ALONE)("%s is no person's whether or not the judge holds the row a write names", (kind) => {
    const prior = holding({ 'member-1': { id: 'member-1', name: 'John Doe', kind: 'user' } });
    expect(actsOfWrite(inTheWorkspace(addToSet(kind, 'rows', 'member-1')), prior)).toEqual(SERVER_ALONE);
  });

  it('is asked of one reader, which names these kinds and no other', () => {
    expect(kindsWithAWriteRow().filter(isServerAloneKind)).toEqual(THE_SERVERS_ALONE);
    expect(isServerAloneKind('monitor')).toBe(false);
  });
});

describe('a write this build has no name for', () => {
  it('to a kind it does not know is a plain write to the workspace', () => {
    for (const body of everyWriteTo('monitor')) expect(judge(body)).toEqual(on('workspace:update'));
  });

  it('of a body it does not know is a plain write to the workspace, whatever the kind', () => {
    expect(judge(fromANewerBuild('rule'))).toEqual(on('workspace:update'));
    expect(judge(fromANewerBuild('monitor'))).toEqual(on('workspace:update'));
  });
});

describe("a write to the workspace list's kind under a workspace's own id", () => {
  it("is judged as the list's, on the workspace its slot names — never as a write to the workspace its envelope names", () => {
    expect(judge(addToSet('extensionWorkspace', 'workspaces', 'ws-other'))).toEqual(['workspace:create on ws-other']);
    expect(judge(removeFromSet('extensionWorkspace', 'workspaces', 'ws-other'))).toEqual([
      'workspace:delete on ws-other',
    ]);
    expect(judge(moveBefore('extensionWorkspace', 'workspaces', 'ws-other'))).toEqual(['workspace:update on ws-other']);
  });

  it("is the operator's alone where it names no slot, as in the list's own scope", () => {
    expect(actsOfWrite(inTheWorkspace(setField('extensionWorkspace', 'name')), NOTHING_HELD)).toEqual({
      judged: 'operator-alone',
    });
  });
});

describe('the table a kind is total', () => {
  const declared = Object.entries(mutators)
    .filter(([name, value]) => /ENTITY_TYPE/.test(name) && typeof value === 'string')
    .map(([, value]) => String(value))
    .sort();

  it('holds a row for every kind core declares, and no row for a kind it does not', () => {
    expect(declared.length).toBeGreaterThan(0);
    expect([...kindsWithAWriteRow()].sort()).toEqual(declared);
  });

  it('is told here for every row it holds', () => {
    const told = [
      ...THING_BY_KIND.map(([kind]) => kind),
      ...ONE_ACT_BY_KIND.map(([kind]) => kind),
      ...OUTSIDE_THE_TABLE,
      ...THE_SERVERS_ALONE,
      'files',
      'workspace-roots',
      'extensionWorkspace',
    ].sort();
    expect(told).toEqual([...kindsWithAWriteRow()].sort());
  });
});

describe("what the mapping asks for a workspace's own kinds", () => {
  it('is held by an editor and never by a grant alone — who writes a workspace today', () => {
    const kinds = kindsWithAWriteRow().filter((kind) => kind !== 'extensionWorkspace');
    const named = new Set<string>();
    for (const kind of [...kinds, 'monitor']) {
      const bodies = [
        ...everyWriteTo(kind),
        ...everyWriteTo(kind, 'refs'),
        ...everyWriteTo(kind, 'ruleCollections'),
        setField(kind, 'enabled'),
        setField(kind, 'schedulePausedAt'),
        fromANewerBuild(kind),
      ];
      for (const body of bodies) {
        for (const prior of [NOTHING_HELD, holding({ 'member-1': {} })]) {
          const judgement = actsOfWrite(inTheWorkspace(body), prior);
          if (judgement.judged !== 'by-acts') continue;
          for (const { act, workspaceId } of judgement.asked) {
            expect(workspaceId).toBe(WORKSPACE);
            named.add(act);
          }
        }
      }
    }
    const anEditors: ReadonlySet<string> = WORKSPACE_ACTS_BY_ROLE.editor;
    const byGrantAlone: ReadonlySet<string> = new Set([...WORKSPACE_ACTS_BY_ROLE.owner].filter(isHeldByGrantAlone));
    expect(named.size).toBeGreaterThan(20);
    for (const act of named) {
      expect(anEditors.has(act), `${act} is not an editor's`).toBe(true);
      expect(byGrantAlone.has(act), `${act} is held by a grant alone`).toBe(false);
    }
  });
});
