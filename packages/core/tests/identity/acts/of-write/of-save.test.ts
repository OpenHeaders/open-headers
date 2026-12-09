/**
 * What saving a draft asks — `actOfSave`, the one question a page asks
 * before it offers Save for an editor of a kind.
 *
 * Pins:
 *   - a draft of a thing that does not exist yet asks the thing's
 *     create, of one that does its update — for every kind with a life
 *     of its own;
 *   - a record that is part of a thing asks its one act either way;
 *   - the files of a workspace ask the file's update;
 *   - the device's own state is outside the table, and the server's own
 *     record is saved by no person;
 *   - a kind with no name, and a kind no editor keeps a draft of, ask
 *     what a server judges a write with no name by;
 *   - every kind the write mapping holds a row for has an answer, and
 *     an answer by act names an act of the table.
 */

import { describe, expect, it } from 'vitest';
import { actOfSave, isWorkspaceAct, kindsWithAWriteRow } from '../../../../src/identity';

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

/** The records that are part of a thing: saving one is the same act whether it exists yet or not. */
const ONE_ACT_BY_KIND: ReadonlyArray<readonly [kind: string, act: string]> = [
  ['pause-markers', 'rule:pause'],
  ['workspace-variables', 'environment:update'],
  ['live-value', 'workflow:run'],
  ['live-fallback-priority', 'workflow:run'],
  ['oauth-bundle', 'request:run'],
  ['trusted-roots', 'certificate:update'],
  ['spec-rules', 'spec:update'],
];

const OUTSIDE_THE_TABLE = ['vault', 'layout-state', 'active-workspace', 'snapshot-watermark'];

const byAct = (act: string) => ({ judged: 'by-act', act });

describe('saving a draft of a thing of a workspace', () => {
  it.each(THING_BY_KIND)('%s asks the create of a %s that does not exist yet, and its update after', (kind, thing) => {
    expect(actOfSave(kind, false)).toEqual(byAct(`${thing}:create`));
    expect(actOfSave(kind, true)).toEqual(byAct(`${thing}:update`));
  });

  it.each(ONE_ACT_BY_KIND)('%s asks %s whether it exists yet or not', (kind, act) => {
    expect(actOfSave(kind, false)).toEqual(byAct(act));
    expect(actOfSave(kind, true)).toEqual(byAct(act));
  });

  it("the files of a workspace ask the file's update", () => {
    expect(actOfSave('files', false)).toEqual(byAct('file:update'));
    expect(actOfSave('files', true)).toEqual(byAct('file:update'));
  });
});

describe('saving what the table does not judge', () => {
  it.each(OUTSIDE_THE_TABLE)("%s is the device's own: outside the table", (kind) => {
    expect(actOfSave(kind, false)).toEqual({ judged: 'outside-the-table' });
    expect(actOfSave(kind, true)).toEqual({ judged: 'outside-the-table' });
  });

  it("the server's own record is saved by no person", () => {
    expect(actOfSave('people', true)).toEqual({ judged: 'server-alone' });
  });

  it.each(['a-kind-from-a-newer-build', 'workspace-roots', 'extensionWorkspace'])(
    '%s asks what a server judges a write with no name by',
    (kind) => {
      expect(actOfSave(kind, false)).toEqual(byAct('workspace:update'));
      expect(actOfSave(kind, true)).toEqual(byAct('workspace:update'));
    },
  );
});

describe('every kind the write mapping holds a row for', () => {
  it.each(kindsWithAWriteRow())('%s has an answer, and an answer by act names an act of the table', (kind) => {
    for (const exists of [false, true]) {
      const save = actOfSave(kind, exists);
      if (save.judged === 'by-act') expect(isWorkspaceAct(save.act)).toBe(true);
      else expect(['outside-the-table', 'server-alone']).toContain(save.judged);
    }
  });
});
