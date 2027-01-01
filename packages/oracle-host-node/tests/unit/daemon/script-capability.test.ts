/**
 * Host script capability seam — the mode-keyed registry the desktop
 * shell installs its runtimes into (Safe sandboxed renderer, Developer
 * utilityProcess worker), and `resolveScriptRunner`, the gate every
 * node dispatch consults. Pins: no capability = null (the headless
 * daemon's scriptless posture), the host-context threading, the
 * never-throw runner contract, the host-local mode-slot read with its
 * safe defaults — and the mode branch itself: a developer slot rides
 * the Developer runtime only for a send or session asked for in this
 * host's own window; another host's, a script's own and a chain
 * dispatch stay Safe without consulting the slot, and a developer slot
 * with no Developer runtime falls back to Safe.
 */

import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  storageGet: vi.fn(async (): Promise<Record<string, string> | undefined> => undefined),
}));

vi.mock('@openheaders/oracle/storage', () => ({
  hostStorage: { get: () => h.storageGet() },
  OH: { scriptExecutionModes: { key: 'oh.scriptExecutionModes', area: 'local' } },
}));

import {
  getHostScriptCapability,
  type HostScriptRunOptions,
  readScriptExecutionModeSlot,
  resolveScriptRunner,
  resolveSessionScriptHost,
  scriptSeamsOf,
  setHostScriptCapabilities,
} from '../../../src/daemon/script-capability';

function okResult(executionId = 'e1'): ScriptExecutionResult {
  return { executionId, succeeded: true, assertions: [], consoleLog: [], durationMs: 1 };
}

const input = {
  kind: 'pre-request' as const,
  source: 'oh.setHeader("X", "1");',
  request: {
    method: 'GET' as const,
    url: 'https://api.openheaders.io/x',
    headers: [],
    params: [],
    pathParams: [],
    body: { type: 'none' as const },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  h.storageGet.mockResolvedValue(undefined);
});

afterEach(() => {
  setHostScriptCapabilities(null);
});

describe('capability registry', () => {
  it('starts empty and resolveScriptRunner returns null — the daemon posture', async () => {
    expect(getHostScriptCapability()).toBeNull();
    expect(getHostScriptCapability('developer')).toBeNull();
    expect(
      await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'interactive', asker: 'own-window' }),
    ).toBeNull();
  });

  it('set/clear round-trips per mode', () => {
    const safe = { mode: 'safe' as const, runScript: vi.fn(), endSession: vi.fn() };
    const developer = { mode: 'developer' as const, runScript: vi.fn(), endSession: vi.fn() };
    setHostScriptCapabilities({ safe, developer });
    expect(getHostScriptCapability()).toBe(safe);
    expect(getHostScriptCapability('developer')).toBe(developer);
    setHostScriptCapabilities(null);
    expect(getHostScriptCapability()).toBeNull();
    expect(getHostScriptCapability('developer')).toBeNull();
  });

  it('rejects a Developer runtime without a Safe fallback', () => {
    const developer = { mode: 'developer' as const, runScript: vi.fn(), endSession: vi.fn() };
    expect(() => setHostScriptCapabilities({ developer })).toThrow(/Safe runtime/);
  });
});

describe('resolveScriptRunner', () => {
  it('threads the dispatch host-context into every runScript call', async () => {
    const runScript = vi.fn(async (_opts: HostScriptRunOptions) => okResult());
    setHostScriptCapabilities({ safe: { mode: 'safe', runScript, endSession: () => {} } });
    const chain = await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'chain' });
    await chain?.runner(input);
    expect(runScript).toHaveBeenCalledWith(expect.objectContaining({ hostContext: 'chain', kind: 'pre-request' }));

    const interactive = await resolveScriptRunner({
      workspaceId: 'ws1',
      hostContext: 'interactive',
      asker: 'own-window',
    });
    await interactive?.runner(input);
    expect(runScript).toHaveBeenLastCalledWith(expect.objectContaining({ hostContext: 'interactive' }));
  });

  it('reports the capability mode for snapshot attribution', async () => {
    setHostScriptCapabilities({ safe: { mode: 'safe', runScript: async () => okResult(), endSession: () => {} } });
    const resolved = await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'interactive', asker: 'own-window' });
    expect(resolved?.mode).toBe('safe');
  });

  it('never throws — a broker fault folds into a failed script result', async () => {
    setHostScriptCapabilities({
      safe: {
        mode: 'safe',
        endSession: () => {},
        runScript: async () => {
          throw new Error('sandbox spawn failed');
        },
      },
    });
    const resolved = await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'chain' });
    const result = await resolved?.runner(input);
    expect(result?.succeeded).toBe(false);
    expect(result?.error?.message).toBe('sandbox spawn failed');
    expect(result?.error?.name).toBe('ScriptRuntimeError');
  });

  it("consults the host-local mode slot for a send from this host's own window", async () => {
    setHostScriptCapabilities({ safe: { mode: 'safe', runScript: async () => okResult(), endSession: () => {} } });
    await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'interactive', asker: 'own-window' });
    expect(h.storageGet).toHaveBeenCalled();
  });

  it.each([
    ["another host's send", 'other-host'],
    ["a script's own send", 'script'],
  ] as const)('%s never consults the slot — Safe unconditionally', async (_who, asker) => {
    const safeRun = vi.fn(async () => okResult());
    const devRun = vi.fn(async () => okResult());
    setHostScriptCapabilities({
      safe: { mode: 'safe', runScript: safeRun, endSession: () => {} },
      developer: { mode: 'developer', runScript: devRun, endSession: () => {} },
    });
    h.storageGet.mockResolvedValue({ ws1: 'developer' });
    const resolved = await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'interactive', asker });
    expect(resolved?.mode).toBe('safe');
    expect(h.storageGet).not.toHaveBeenCalled();
    await resolved?.runner(input);
    expect(safeRun).toHaveBeenCalledWith(expect.objectContaining({ hostContext: 'interactive' }));
    expect(devRun).not.toHaveBeenCalled();
  });

  it('a chain dispatch stays Safe regardless of the slot — and never reads it', async () => {
    const safeRun = vi.fn(async () => okResult());
    const devRun = vi.fn(async () => okResult());
    setHostScriptCapabilities({
      safe: { mode: 'safe', runScript: safeRun, endSession: () => {} },
      developer: { mode: 'developer', runScript: devRun, endSession: () => {} },
    });
    h.storageGet.mockResolvedValue({ ws1: 'developer' });
    const resolved = await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'chain' });
    expect(resolved?.mode).toBe('safe');
    expect(h.storageGet).not.toHaveBeenCalled();
    await resolved?.runner(input);
    expect(safeRun).toHaveBeenCalled();
    expect(devRun).not.toHaveBeenCalled();
  });

  it("a developer slot rides the Developer runtime for a send from this host's own window", async () => {
    const safeRun = vi.fn(async () => okResult());
    const devRun = vi.fn(async () => okResult());
    setHostScriptCapabilities({
      safe: { mode: 'safe', runScript: safeRun, endSession: () => {} },
      developer: { mode: 'developer', runScript: devRun, endSession: () => {} },
    });
    h.storageGet.mockResolvedValue({ ws1: 'developer' });
    const resolved = await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'interactive', asker: 'own-window' });
    expect(resolved?.mode).toBe('developer');
    await resolved?.runner(input);
    expect(devRun).toHaveBeenCalledWith(expect.objectContaining({ hostContext: 'interactive' }));
    expect(safeRun).not.toHaveBeenCalled();
  });

  it('a developer slot for ANOTHER workspace stays Safe', async () => {
    setHostScriptCapabilities({
      safe: { mode: 'safe', runScript: async () => okResult(), endSession: () => {} },
      developer: { mode: 'developer', runScript: async () => okResult(), endSession: () => {} },
    });
    h.storageGet.mockResolvedValue({ other: 'developer' });
    const resolved = await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'interactive', asker: 'own-window' });
    expect(resolved?.mode).toBe('safe');
  });

  it('a developer slot with no Developer runtime falls back to Safe — recorded honestly', async () => {
    setHostScriptCapabilities({ safe: { mode: 'safe', runScript: async () => okResult(), endSession: () => {} } });
    h.storageGet.mockResolvedValue({ ws1: 'developer' });
    const resolved = await resolveScriptRunner({ workspaceId: 'ws1', hostContext: 'interactive', asker: 'own-window' });
    expect(resolved?.mode).toBe('safe');
  });
});

describe('scriptSeamsOf — the seams one door hands the routes', () => {
  function bothRuntimes(): void {
    setHostScriptCapabilities({
      safe: { mode: 'safe', runScript: async () => okResult(), endSession: () => {} },
      developer: { mode: 'developer', runScript: async () => okResult(), endSession: () => {} },
    });
  }

  it("the own window's seams ride the setting of the workspace the send reads under", async () => {
    bothRuntimes();
    h.storageGet.mockResolvedValue({ ws1: 'developer' });
    const seams = scriptSeamsOf('own-window');
    expect((await seams.resolveScriptRunner({ workspaceId: 'ws1' }))?.mode).toBe('developer');
    expect((await seams.resolveScriptHost({ workspaceId: 'ws1' }))?.mode).toBe('developer');
    expect((await seams.resolveScriptRunner({ workspaceId: 'ws2' }))?.mode).toBe('safe');
  });

  it.each(['other-host', 'script'] as const)(
    'the seams of %s answer Safe for a send and for a session, whatever the setting',
    async (asker) => {
      bothRuntimes();
      h.storageGet.mockResolvedValue({ ws1: 'developer' });
      const seams = scriptSeamsOf(asker);
      expect((await seams.resolveScriptRunner({ workspaceId: 'ws1' }))?.mode).toBe('safe');
      expect((await seams.resolveScriptHost({ workspaceId: 'ws1' }))?.mode).toBe('safe');
      expect(h.storageGet).not.toHaveBeenCalled();
    },
  );

  it("a run a door's seams start stands in the workspace the send reads under, for the person the door named", async () => {
    const runScript = vi.fn(async (_opts: HostScriptRunOptions) => okResult());
    setHostScriptCapabilities({ safe: { mode: 'safe', runScript, endSession: () => {} } });

    const peer = await scriptSeamsOf('other-host', 'user-john-doe').resolveScriptRunner({ workspaceId: 'ws2' });
    await peer?.runner(input);
    expect(runScript).toHaveBeenLastCalledWith(
      expect.objectContaining({ ground: { workspaceId: 'ws2', actsFor: 'user-john-doe' } }),
    );

    const own = await scriptSeamsOf('own-window').resolveScriptRunner({ workspaceId: 'ws1' });
    await own?.runner(input);
    expect(runScript).toHaveBeenLastCalledWith(
      expect.objectContaining({ ground: { workspaceId: 'ws1', actsFor: null } }),
    );
  });

  it('a run for a person on another device says so, for a send and for a session; a run for one on this device does not', async () => {
    const runScript = vi.fn(async (_opts: HostScriptRunOptions) => okResult());
    setHostScriptCapabilities({ safe: { mode: 'safe', runScript, endSession: () => {} } });
    const away = scriptSeamsOf('other-host', 'user-john-doe', true);
    const standsAway = expect.objectContaining({
      ground: { workspaceId: 'ws2', actsFor: 'user-john-doe', offDevice: true },
    });

    await (await away.resolveScriptRunner({ workspaceId: 'ws2' }))?.runner(input);
    expect(runScript).toHaveBeenLastCalledWith(standsAway);
    const session = await away.resolveScriptHost({ workspaceId: 'ws2' });
    await session?.run({
      kind: 'ws-on-message',
      source: 'x();',
      sessionId: 'send-1',
      hook: {
        kind: 'ws-on-message',
        message: { direction: 'down', text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
      },
    });
    expect(runScript).toHaveBeenLastCalledWith(standsAway);

    const near = await scriptSeamsOf('other-host', 'user-john-doe', false).resolveScriptRunner({ workspaceId: 'ws2' });
    await near?.runner(input);
    expect(runScript).toHaveBeenLastCalledWith(
      expect.objectContaining({ ground: { workspaceId: 'ws2', actsFor: 'user-john-doe' } }),
    );
  });

  it("a workflow's run stands in its workspace and is nobody's", async () => {
    const runScript = vi.fn(async (_opts: HostScriptRunOptions) => okResult());
    setHostScriptCapabilities({ safe: { mode: 'safe', runScript, endSession: () => {} } });
    const chain = await resolveScriptRunner({ workspaceId: 'ws2', hostContext: 'chain' });
    await chain?.runner(input);
    expect(runScript).toHaveBeenLastCalledWith(
      expect.objectContaining({ ground: { workspaceId: 'ws2', actsFor: null } }),
    );
  });

  it('every door answers null on a host with no script room', async () => {
    for (const asker of ['own-window', 'other-host', 'script'] as const) {
      expect(await scriptSeamsOf(asker).resolveScriptRunner({ workspaceId: 'ws1' })).toBeNull();
      expect(await scriptSeamsOf(asker).resolveScriptHost({ workspaceId: 'ws1' })).toBeNull();
    }
  });
});

describe('readScriptExecutionModeSlot', () => {
  it('absent slot / entry reads as safe', async () => {
    expect(await readScriptExecutionModeSlot('ws1')).toBe('safe');
    h.storageGet.mockResolvedValue({ other: 'developer' });
    expect(await readScriptExecutionModeSlot('ws1')).toBe('safe');
  });

  it('a developer entry reads as developer', async () => {
    h.storageGet.mockResolvedValue({ ws1: 'developer' });
    expect(await readScriptExecutionModeSlot('ws1')).toBe('developer');
  });

  it('an unrecognized value and a storage fault both read as safe', async () => {
    h.storageGet.mockResolvedValue({ ws1: 'yolo' });
    expect(await readScriptExecutionModeSlot('ws1')).toBe('safe');
    h.storageGet.mockRejectedValue(new Error('no backend'));
    expect(await readScriptExecutionModeSlot('ws1')).toBe('safe');
  });
});

describe('resolveSessionScriptHost', () => {
  const hook = {
    kind: 'ws-on-message' as const,
    message: { direction: 'down' as const, text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
  };

  it('is null without a capability — the session runs scriptless', async () => {
    expect(
      await resolveSessionScriptHost({ workspaceId: 'ws1', hostContext: 'interactive', asker: 'own-window' }),
    ).toBeNull();
  });

  it('runs a hook call through the capability as an interactive session execution and ends the session on it', async () => {
    const runScript = vi.fn(async (_opts: HostScriptRunOptions) => okResult('hook'));
    const endSession = vi.fn();
    setHostScriptCapabilities({ safe: { mode: 'safe', runScript, endSession } });
    const host = await resolveSessionScriptHost({
      workspaceId: 'ws1',
      hostContext: 'interactive',
      asker: 'own-window',
    });
    expect(host?.mode).toBe('safe');
    const result = await host?.run({ kind: 'ws-on-message', source: 'x();', sessionId: 'send-1', hook });
    expect(result?.executionId).toBe('hook');
    expect(runScript).toHaveBeenCalledWith({
      kind: 'ws-on-message',
      source: 'x();',
      sessionId: 'send-1',
      hook,
      hostContext: 'interactive',
      ground: { workspaceId: 'ws1', actsFor: null },
    });
    host?.endSession('send-1');
    expect(endSession).toHaveBeenCalledWith('send-1');
  });

  it("a session from this host's own window rides the developer slot; another host's stays Safe", async () => {
    const safe = { mode: 'safe' as const, runScript: vi.fn(async () => okResult()), endSession: vi.fn() };
    const developer = { mode: 'developer' as const, runScript: vi.fn(async () => okResult()), endSession: vi.fn() };
    setHostScriptCapabilities({ safe, developer });
    h.storageGet.mockResolvedValue({ ws1: 'developer' });
    const own = await resolveSessionScriptHost({ workspaceId: 'ws1', hostContext: 'interactive', asker: 'own-window' });
    expect(own?.mode).toBe('developer');
    const other = await resolveSessionScriptHost({
      workspaceId: 'ws1',
      hostContext: 'interactive',
      asker: 'other-host',
    });
    expect(other?.mode).toBe('safe');
  });

  it('never throws — a broker fault folds into a failed hook result', async () => {
    setHostScriptCapabilities({
      safe: {
        mode: 'safe',
        runScript: async () => {
          throw new Error('runtime gone');
        },
        endSession: () => {},
      },
    });
    const host = await resolveSessionScriptHost({
      workspaceId: 'ws1',
      hostContext: 'interactive',
      asker: 'own-window',
    });
    const result = await host?.run({ kind: 'ws-on-message', source: 'x();', sessionId: 'send-2', hook });
    expect(result).toMatchObject({ succeeded: false, error: { name: 'ScriptRuntimeError', message: 'runtime gone' } });
  });
});

describe('resolveSessionScriptHost — a session a workflow run opened', () => {
  const hook = {
    kind: 'mqtt-on-message' as const,
    message: {
      direction: 'down' as const,
      topic: 'devices/dev-1/status',
      payloadBase64: 'aGk=',
      text: 'hi',
      qos: 0 as const,
      retain: false,
      dup: false,
      index: 0,
    },
  };

  it('stays Safe whatever the workspace’s slot says, and every hook call rides the chain tier', async () => {
    const safe = { mode: 'safe' as const, runScript: vi.fn(async () => okResult()), endSession: vi.fn() };
    const developer = { mode: 'developer' as const, runScript: vi.fn(async () => okResult()), endSession: vi.fn() };
    setHostScriptCapabilities({ safe, developer });
    h.storageGet.mockResolvedValue({ ws1: 'developer' });

    const host = await resolveSessionScriptHost({ workspaceId: 'ws1', hostContext: 'chain' });
    expect(host?.mode).toBe('safe');
    await host?.run({ kind: 'mqtt-on-message', source: 'x();', sessionId: 'run-1', hook });

    expect(safe.runScript).toHaveBeenCalledWith({
      kind: 'mqtt-on-message',
      source: 'x();',
      sessionId: 'run-1',
      hook,
      hostContext: 'chain',
      ground: { workspaceId: 'ws1', actsFor: null },
    });
    expect(developer.runScript).not.toHaveBeenCalled();
  });
});
