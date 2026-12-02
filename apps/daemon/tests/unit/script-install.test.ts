/**
 * A server's script install — it registers no script room, so the gate
 * every send, suite and workflow run asks answers "none here": a chain
 * step and a person's send alike resolve no runner.
 */

import { setHostLogger } from '@openheaders/core/logger';
import {
  getHostScriptCapability,
  resolveScriptRunner,
  resolveSessionScriptHost,
  setHostScriptCapabilities,
} from '@openheaders/oracle/live/script-host/capability';
import { afterEach, describe, expect, it } from 'vitest';
import { installScriptRuntime } from '../../src/script-sandbox/install';

setHostLogger({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} });

afterEach(() => {
  setHostScriptCapabilities(null);
});

describe("a server's script install", () => {
  it('registers no room and hands back nothing to dispose', () => {
    expect(installScriptRuntime()).toBeNull();
    expect(getHostScriptCapability('safe')).toBeNull();
    expect(getHostScriptCapability('developer')).toBeNull();
  });

  it('leaves a suite and a workflow step with no script runner', async () => {
    installScriptRuntime();
    expect(await resolveScriptRunner({ workspaceId: 'ws-openheaders-io', hostContext: 'chain' })).toBeNull();
    expect(await resolveSessionScriptHost({ workspaceId: 'ws-openheaders-io', hostContext: 'chain' })).toBeNull();
  });

  it.each(['own-window', 'other-host', 'script'] as const)(
    'leaves a send asked for by %s with no script runner',
    async (asker) => {
      installScriptRuntime();
      const dispatch = { workspaceId: 'ws-openheaders-io', hostContext: 'interactive', asker } as const;
      expect(await resolveScriptRunner(dispatch)).toBeNull();
      expect(await resolveSessionScriptHost(dispatch)).toBeNull();
    },
  );
});
