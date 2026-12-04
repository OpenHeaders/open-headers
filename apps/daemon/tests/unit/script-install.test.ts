/**
 * A server's script install — with a file for its rooms' threads it
 * registers the Safe room and nothing else, in the one registry every
 * gate asks: a suite, a workflow step and each asker of a send resolve
 * a runner, all Safe; its log says how many scripts and how many live
 * sessions it runs at once; the dispose clears it. With no file it registers
 * no room and every gate answers "none here". The install starts no
 * thread; a file that is not there fails the first script on the
 * host's side, and the log is told why. Where the file is found is
 * held beside it.
 *
 * Real rooms on the built file are `script-room-built.test.ts`.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { setHostLogger } from '@openheaders/core/logger';
import {
  getHostScriptCapability,
  resolveScriptRunner,
  resolveSessionScriptHost,
  setHostScriptCapabilities,
} from '@openheaders/oracle/live/script-host/capability';
import { runsAtOnce } from '@openheaders/script-room/node/worker-threads';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installScriptRuntime, type ScriptRuntimeHandle } from '../../src/script-sandbox/install';
import { locateRoomThread, ROOM_THREAD_FILE } from '../../src/script-sandbox/room-thread-file';

const WORKSPACE = 'ws-openheaders-io';
const ASKERS = ['own-window', 'other-host', 'script'] as const;

/** What the unit's reading says of a run whose room failed on the host's side. */
const ROOM_FAILED = "the script's room failed on the host's side, and the run was given up";

const snapshot = {
  method: 'GET' as const,
  url: 'https://api.openheaders.io/live',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' as const },
};

let logged: Array<{ level: string; scope: string; message: string }>;
let folder: string;
let installed: ScriptRuntimeHandle | null;

function note(level: string) {
  return (scope: string, message: string): void => {
    logged.push({ level, scope, message });
  };
}

/** A file's address in the case's folder; nothing is written there unless the case writes it. */
function threadFile(): URL {
  return pathToFileURL(path.join(folder, ROOM_THREAD_FILE));
}

beforeEach(() => {
  logged = [];
  installed = null;
  folder = mkdtempSync(path.join(tmpdir(), 'oh-script-install-'));
  setHostLogger({ debug: note('debug'), info: note('info'), warn: note('warn'), error: note('error') });
});

afterEach(() => {
  installed?.dispose();
  setHostScriptCapabilities(null);
  rmSync(folder, { recursive: true, force: true });
});

describe("a server's script install, with no file for its rooms' threads", () => {
  it('registers no room, hands back nothing to dispose, and says so', () => {
    expect(installScriptRuntime(null)).toBeNull();
    expect(getHostScriptCapability('safe')).toBeNull();
    expect(getHostScriptCapability('developer')).toBeNull();
    expect(logged).toEqual([
      { level: 'info', scope: 'script-runtime', message: 'no script room in this build — scripts stay off' },
    ]);
  });

  it('leaves a suite and a workflow step with no script runner', async () => {
    installScriptRuntime(null);
    expect(await resolveScriptRunner({ workspaceId: WORKSPACE, hostContext: 'chain' })).toBeNull();
    expect(await resolveSessionScriptHost({ workspaceId: WORKSPACE, hostContext: 'chain' })).toBeNull();
  });

  it.each(ASKERS)('leaves a send asked for by %s with no script runner', async (asker) => {
    installScriptRuntime(null);
    const dispatch = { workspaceId: WORKSPACE, hostContext: 'interactive', asker } as const;
    expect(await resolveScriptRunner(dispatch)).toBeNull();
    expect(await resolveSessionScriptHost(dispatch)).toBeNull();
  });
});

describe("a server's script install, with a file for its rooms' threads", () => {
  it('registers the Safe room and no other, and starts no thread', () => {
    installed = installScriptRuntime(threadFile());
    expect(installed).not.toBeNull();
    expect(getHostScriptCapability('safe')?.mode).toBe('safe');
    expect(getHostScriptCapability('developer')).toBeNull();
    // The file is not there: a thread started from it would have failed, and the log been told.
    expect(logged.filter((line) => line.level !== 'info')).toEqual([]);
    expect(logged.map((line) => line.scope)).toEqual(['script-runtime']);
  });

  it('says how many scripts, and how many live sessions, it runs at the same moment at the most', () => {
    installed = installScriptRuntime(threadFile());
    const { oneShots, sessions } = runsAtOnce();
    expect(sessions).toBe(32);
    expect(logged.map((line) => line.message)).toEqual([
      `scripts run in rooms, Safe only — ${oneShots} at the same moment at the most, and those of 32 live sessions`,
    ]);
  });

  it('gives a suite and a workflow step a runner and a session host, Safe', async () => {
    installed = installScriptRuntime(threadFile());
    expect((await resolveScriptRunner({ workspaceId: WORKSPACE, hostContext: 'chain' }))?.mode).toBe('safe');
    expect((await resolveSessionScriptHost({ workspaceId: WORKSPACE, hostContext: 'chain' }))?.mode).toBe('safe');
  });

  it.each(ASKERS)('gives a send asked for by %s a runner and a session host, Safe', async (asker) => {
    installed = installScriptRuntime(threadFile());
    const dispatch = { workspaceId: WORKSPACE, hostContext: 'interactive', asker } as const;
    expect((await resolveScriptRunner(dispatch))?.mode).toBe('safe');
    expect((await resolveSessionScriptHost(dispatch))?.mode).toBe('safe');
  });

  it('clears the registration at the dispose', async () => {
    installed = installScriptRuntime(threadFile());
    installed?.dispose();
    expect(getHostScriptCapability('safe')).toBeNull();
    expect(await resolveScriptRunner({ workspaceId: WORKSPACE, hostContext: 'chain' })).toBeNull();
  });

  it("fails a script whose thread's file is not there on the host's side, and tells the log why", async () => {
    installed = installScriptRuntime(threadFile());
    const resolved = await resolveScriptRunner({ workspaceId: WORKSPACE, hostContext: 'chain' });
    const result = await resolved?.runner({
      kind: 'pre-request',
      source: 'oh.setHeader("X", "1");',
      request: snapshot,
    });
    expect(result).toMatchObject({ succeeded: false, error: { message: ROOM_FAILED } });
    expect(result?.mutation).toBeUndefined();
    const told = logged.filter((line) => line.level === 'warn');
    expect(told).toHaveLength(1);
    expect(told[0]?.scope).toBe('script-runtime');
    expect(told[0]?.message).toContain(ROOM_THREAD_FILE);
  });
});

describe("where a server finds the file of its rooms' threads", () => {
  let entryScript: string | undefined;

  beforeEach(() => {
    entryScript = process.argv[1];
  });

  afterEach(() => {
    if (entryScript === undefined) process.argv.length = 1;
    else process.argv[1] = entryScript;
  });

  it('is the file of that name beside the entry script, as an address a thread is started from', () => {
    writeFileSync(path.join(folder, ROOM_THREAD_FILE), '');
    process.argv[1] = path.join(folder, 'main.js');
    expect(locateRoomThread()?.href).toBe(threadFile().href);
  });

  it('is nothing where no such file is beside the entry script', () => {
    process.argv[1] = path.join(folder, 'main.js');
    expect(locateRoomThread()).toBeNull();
  });

  it('is nothing where the process names no entry script', () => {
    writeFileSync(path.join(folder, ROOM_THREAD_FILE), '');
    process.argv.length = 1;
    expect(locateRoomThread()).toBeNull();
  });
});
