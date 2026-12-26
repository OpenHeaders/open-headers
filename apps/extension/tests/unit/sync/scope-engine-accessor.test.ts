/**
 * A scope's engine handle: the context a write the host makes on its own
 * is minted with comes from the sequencer of the scope the handle is of,
 * and a workspace's handle carries the pending intents of that
 * workspace's own service.
 */

import { compareHlc, EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  nextGlobalSwContext,
} from '@openheaders/oracle/sync/global-service';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import { acquireScopeEngine } from '@openheaders/oracle/sync/scope-engine-accessor';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  disposeSyncService();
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

describe("a workspace's handle", () => {
  it("carries the pending intents of the workspace's own service", () => {
    const intents = new InMemoryPendingIntents();
    __initSyncServiceForTests('ws-team', { intents });
    const scope = acquireScopeEngine('ws-team');

    try {
      expect(scope.intents).toBe(intents);
    } finally {
      scope.release();
    }
  });
});
