import { describe, expect, it } from 'vitest';
import { actsOfWrite } from '../../../../src/identity';
import type { MutationBody } from '../../../../src/sync/envelope/types';
import { asked, create, inTheWorkspace, NOTHING_HELD, setField, unsetField, WORKSPACE } from './_writes';

const on = (act: string) => [`${act} on ${WORKSPACE}`];
const judge = (body: MutationBody) => asked(actsOfWrite(inTheWorkspace(body), NOTHING_HELD));

describe("a thing's on/off switch and its pause", () => {
  it.each([
    ['rule', 'enabled', 'rule:pause'],
    ['live-workflow', 'enabled', 'workflow:pause'],
    ['live-workflow', 'schedulePausedAt', 'workflow:pause'],
    ['live-variable', 'enabled', 'workflow:pause'],
  ])("a %s's %s is %s, set or unset", (kind, path, act) => {
    expect(judge(setField(kind, path))).toEqual(on(act));
    expect(judge(unsetField(kind, path))).toEqual(on(act));
  });

  it('is a pause of that kind alone: the same field elsewhere is an update', () => {
    expect(judge(setField('collection', 'enabled'))).toEqual(on('rule:update'));
    expect(judge(setField('request', 'enabled'))).toEqual(on('request:update'));
    expect(judge(setField('rule', 'schedulePausedAt'))).toEqual(on('rule:update'));
    expect(judge(setField('live-variable', 'schedulePausedAt'))).toEqual(on('workflow:update'));
  });

  it('is the whole field and nothing under or beside it', () => {
    expect(judge(setField('rule', 'enabled.x'))).toEqual(on('rule:update'));
    expect(judge(setField('live-workflow', 'published'))).toEqual(on('workflow:update'));
    expect(judge(setField('live-workflow', 'steps'))).toEqual(on('workflow:update'));
  });

  it('never splits a create: a thing made switched off is made', () => {
    expect(judge(create('rule'))).toEqual(on('rule:create'));
    expect(judge(create('live-workflow'))).toEqual(on('workflow:create'));
  });
});
