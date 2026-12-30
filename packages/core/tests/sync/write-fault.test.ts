/**
 * What makes a write one no engine takes: an envelope that names a scope
 * its kind does not live in, and a slot of the workspace list under no
 * workspace id. The engine is picked by a write's kind and the gate reads
 * the scope its envelope names, so the two are held to agree.
 */

import { describe, expect, it } from 'vitest';
import {
  ACTIVE_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  faultOfWrite,
  isWriteInItsScope,
  type MutationBody,
  RULE_ENTITY_TYPE,
} from '../../src/sync';

const OUT_OF_ITS_SCOPE = 'a write whose envelope names a scope its kind does not live in';

const removalOf = (itemId: string): MutationBody => ({
  kind: 'removeFromSet',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId,
});

const ruleEdit: MutationBody = { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule-1', path: 'name', value: 'x' };

const pointerFlip: MutationBody = {
  kind: 'setField',
  type: ACTIVE_WORKSPACE_ENTITY_TYPE,
  id: 'active',
  path: 'workspaceId',
  value: 'ws-team',
};

describe('the scope a write lives in', () => {
  it("is the list's own for the kinds above every workspace", () => {
    expect(isWriteInItsScope({ workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, body: removalOf('ws-team') })).toBe(true);
    expect(isWriteInItsScope({ workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, body: pointerFlip })).toBe(true);
  });

  it('is the workspace its envelope names for every other kind', () => {
    expect(isWriteInItsScope({ workspaceId: 'ws-team', body: ruleEdit })).toBe(true);
  });

  it("is not a workspace's for a kind of the list, nor the list's for a kind of a workspace", () => {
    expect(isWriteInItsScope({ workspaceId: 'ws-team', body: removalOf('ws-other') })).toBe(false);
    expect(isWriteInItsScope({ workspaceId: 'ws-team', body: pointerFlip })).toBe(false);
    expect(isWriteInItsScope({ workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, body: ruleEdit })).toBe(false);
  });
});

describe('the fault of a write', () => {
  it('is none for a write in its scope that names what it may', () => {
    expect(faultOfWrite({ workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, body: removalOf('ws-team') })).toBeNull();
    expect(faultOfWrite({ workspaceId: 'ws-team', body: ruleEdit })).toBeNull();
  });

  it("is its scope, for a removal from the list sent under a workspace's own id", () => {
    expect(faultOfWrite({ workspaceId: 'ws-team', body: removalOf('ws-other') })).toBe(OUT_OF_ITS_SCOPE);
  });

  it("is its scope, for a workspace's kind sent under the list's", () => {
    expect(faultOfWrite({ workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, body: ruleEdit })).toBe(OUT_OF_ITS_SCOPE);
  });

  it('is its slot, for a write of the list in its own scope that names no workspace id', () => {
    expect(faultOfWrite({ workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, body: removalOf('..') })).toBe(
      'a slot of the workspace list named by no workspace id',
    );
  });
});
