/**
 * A scope's engine handle: the context a write the host makes on its own
 * is minted with comes from the sequencer of the scope the handle is of.
 */

import { compareHlc, EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  nextGlobalSwContext,
} from '@openheaders/oracle/sync/global-service';
import { acquireScopeEngine } from '@openheaders/oracle/sync/scope-engine-accessor';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  disposeGlobal();
});

describe("the workspace list's handle", () => {
  it("mints a context of the list's scope from the list's own sequencer", () => {
    __initGlobalSyncServiceForTests();
    const scope = acquireScopeEngine(EXTENSION_WORKSPACE_GLOBAL_SCOPE);

    const minted = scope.mintContext();
    const theListsNext = nextGlobalSwContext();

    expect(minted.workspaceId).toBe(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
    expect(minted.deviceId).toBe(theListsNext.deviceId);
    expect(compareHlc(minted.hlc, theListsNext.hlc)).toBeLessThan(0);
  });
});
