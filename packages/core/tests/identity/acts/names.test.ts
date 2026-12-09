import { describe, expect, it } from 'vitest';
import { isAct, isServerAct, isWorkspaceAct, SERVER_ACTS, WORKSPACE_ACTS } from '../../../src/identity';
import { A_WORKSPACES_ACTS, namesOf, THE_SERVERS_ACTS } from './_first-list';

describe('the acts', () => {
  it("are the plan's first list: 51 a workspace's, 15 the server's", () => {
    expect(WORKSPACE_ACTS).toHaveLength(51);
    expect(SERVER_ACTS).toHaveLength(15);
    expect([...WORKSPACE_ACTS].sort()).toEqual(namesOf(A_WORKSPACES_ACTS).sort());
    expect([...SERVER_ACTS].sort()).toEqual(namesOf(THE_SERVERS_ACTS).sort());
  });

  it('are spelled thing:verb, each once, in one list alone', () => {
    const all: readonly string[] = [...WORKSPACE_ACTS, ...SERVER_ACTS];
    for (const name of all) expect(name).toMatch(/^[a-z]+:[a-z]+$/);
    expect(new Set(all).size).toBe(all.length);
  });

  it('tell a workspace act from a server act, and know no other name', () => {
    expect(isWorkspaceAct('rule:update')).toBe(true);
    expect(isServerAct('rule:update')).toBe(false);
    expect(isServerAct('workspace:create')).toBe(true);
    expect(isWorkspaceAct('workspace:create')).toBe(false);
    expect(isAct('workspace:read')).toBe(true);
    expect(isAct('audit:read')).toBe(true);
    expect(isAct('monitor:run')).toBe(false);
    expect(isAct('workspace.write')).toBe(false);
  });
});
