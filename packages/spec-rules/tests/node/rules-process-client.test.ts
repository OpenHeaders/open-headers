/**
 * A host's side of the rules' room as a process, held with real
 * processes. With the room and the engine built as a host holds them, a
 * check in a process of its own answers as the unit's sources do: a
 * text, a rules file read and refused beside it, a rules file by
 * itself. The room is handed nothing of the host's environment. A room
 * that never answers is ended at the host's time and the rules given up
 * on the ask; a room that says more than a host takes is ended; the
 * host's stop ends it at once; a host that exits takes its room with
 * it; and each leaves no process behind. What is no answer to the run
 * is no answer, a program that does not start is said, and nothing a
 * room prints on its error stream reaches the host's. Every finding a
 * room says is kept, past the most a page holds.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildNodeEngine, NODE_ENGINE_FILE } from '../../build/node-engine.mjs';
import { lintSpecText } from '../../src/engine/lint';
import { rulesFileStanding } from '../../src/engine/rules-file-standing';
import {
  checkInRulesProcess,
  checkRulesFileInRulesProcess,
  RULES_PROCESS_ANSWER_TOO_LONG_MESSAGE,
  RULES_PROCESS_NO_ANSWER_MESSAGE,
  RULES_PROCESS_STOPPED_MESSAGE,
  type RulesProcess,
  rulesProcessDidNotStartMessage,
} from '../../src/node/rules-process-client';
import { RULES_FILE_RESULT, RULES_RESULT } from '../../src/protocol';
import { MAX_FINDINGS } from '../../src/received-findings';
import { buildEntry } from './built-entry';

const OPENAPI_TEXT = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io/v1
paths:
  /notes:
    get:
      summary: List notes
      responses:
        '200':
          description: The notes
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                properties:
                  id:
                    type: string
              example:
                id: 7
`;

const HOUSE_RULES = `extends: spectral:oas
rules:
  info-contact: off
  house-owner:
    description: A spec names its owner
    given: $.info
    severity: error
    then:
      field: x-owner
      function: truthy
`;

const REFUSED_RULES = HOUSE_RULES.replace('function: truthy', 'function: checkOwner');

/** What each system hands a process whatever its starter gave it. */
const THE_SYSTEMS_OWN: Partial<Record<NodeJS.Platform, readonly string[]>> = {
  darwin: ['__CF_USER_TEXT_ENCODING'],
  win32: [
    'HOMEDRIVE',
    'HOMEPATH',
    'LOGONSERVER',
    'PATH',
    'SYSTEMDRIVE',
    'SYSTEMROOT',
    'TEMP',
    'USERDOMAIN',
    'USERNAME',
    'USERPROFILE',
    'WINDIR',
  ],
};

const READ_THE_ASK = `
import { readFileSync } from 'node:fs';
const ask = JSON.parse(readFileSync(0, 'utf8'));
const fail = (error) => process.stdout.write(JSON.stringify({ type: '${RULES_RESULT}', runId: ask.runId, ok: false, error }));
`;

/** A room that answers with the names of its environment. */
const NAMES_ITS_ENVIRONMENT = `${READ_THE_ASK}
fail(JSON.stringify(Object.keys(process.env)));
`;

/** A room that writes its process id to the file it is told of, and never answers. */
const NEVER_ANSWERS = `
import { writeFileSync } from 'node:fs';
writeFileSync(process.argv[1], String(process.pid));
for (;;) {}
`;

/** A room that writes its process id, and then writes without end. */
const SAYS_WITHOUT_END = `
import { writeFileSync } from 'node:fs';
writeFileSync(process.argv[1], String(process.pid));
const megabyte = 'x'.repeat(1024 * 1024);
const more = () => {
  while (process.stdout.write(megabyte));
  process.stdout.once('drain', more);
};
more();
`;

/** A room that says the text it is told, whatever it was asked. */
const SAYS_WHAT_IT_IS_TOLD = `
process.stdout.write(process.argv[1]);
`;

/** A room that answers with as many findings as it is told, each under a rule of its own. */
const SAYS_SO_MANY_FINDINGS = `${READ_THE_ASK}
const findings = Array.from({ length: Number(process.argv[1]) }, (_, at) => ({
  rule: 'rule-' + at,
  grade: 'warning',
  message: 'A finding.',
  span: null,
}));
process.stdout.write(JSON.stringify({ type: '${RULES_RESULT}', runId: ask.runId, ok: true, findings, rulesFile: { kind: 'none' } }));
`;

/** A room that prints on its error stream before it answers. */
const PRINTS_ON_ITS_ERROR_STREAM = `${READ_THE_ASK}
console.error('::error::a line from the room');
fail('answered');
`;

function roomOf(program: string, ...told: string[]): RulesProcess {
  return {
    command: process.execPath,
    args: ['--input-type=module', '--eval', program, ...told],
    giveUpAfterMs: 30_000,
  };
}

function isGone(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return false;
  } catch {
    return true;
  }
}

describe("a host's side of the rules' room as a process", () => {
  let folder = '';
  let room: RulesProcess;
  let hostFile = '';
  let pidFiles = 0;

  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'oh-rules-process-'));
    const engineFolder = join(folder, 'engine');
    await buildNodeEngine(engineFolder);
    const roomFile = await buildEntry('tests/node/room-process.entry.ts', join(folder, 'room'), 'room.mjs');
    hostFile = await buildEntry('tests/node/host-process.entry.ts', join(folder, 'host'), 'host.mjs');
    room = {
      command: process.execPath,
      args: [roomFile, pathToFileURL(join(engineFolder, NODE_ENGINE_FILE)).href],
      giveUpAfterMs: 30_000,
    };
  }, 120_000);

  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  function newPidFile(): string {
    pidFiles += 1;
    return join(folder, `room-${pidFiles}.pid`);
  }

  async function pidIn(pidFile: string): Promise<number> {
    await vi.waitFor(() => {
      expect(existsSync(pidFile)).toBe(true);
    });
    return Number(readFileSync(pidFile, 'utf8'));
  }

  it('answers a text as the sources do', async () => {
    const fromTheSources = await lintSpecText(OPENAPI_TEXT, 'openapi', null);
    expect(fromTheSources.findings.map((finding) => finding.rule)).toContain('oas3-valid-media-example');
    expect(await checkInRulesProcess(room, OPENAPI_TEXT, 'openapi', null)).toEqual({
      kind: 'findings',
      findings: fromTheSources.findings,
      leftOut: 0,
      rulesFile: { kind: 'none' },
    });
  });

  it("checks a text against a workspace's rules file, and says a refused one beside the built-in findings", async () => {
    const read = await lintSpecText(OPENAPI_TEXT, 'openapi', HOUSE_RULES);
    expect(await checkInRulesProcess(room, OPENAPI_TEXT, 'openapi', HOUSE_RULES)).toEqual({
      kind: 'findings',
      findings: read.findings,
      leftOut: 0,
      rulesFile: { kind: 'read' },
    });
    const refused = await lintSpecText(OPENAPI_TEXT, 'openapi', REFUSED_RULES);
    expect(refused.rulesFile.kind).toBe('refused');
    expect(await checkInRulesProcess(room, OPENAPI_TEXT, 'openapi', REFUSED_RULES)).toEqual({
      kind: 'findings',
      findings: refused.findings,
      leftOut: 0,
      rulesFile: refused.rulesFile,
    });
  });

  it('reads a rules file by itself as the sources do', async () => {
    expect(await checkRulesFileInRulesProcess(room, HOUSE_RULES)).toEqual(rulesFileStanding(HOUSE_RULES));
    expect(await checkRulesFileInRulesProcess(room, REFUSED_RULES)).toEqual(rulesFileStanding(REFUSED_RULES));
  });

  it("hands the room nothing of the host's environment", async () => {
    vi.stubEnv('OH_TOKEN', 'a-saved-sign-in');
    try {
      expect(Object.keys(process.env).length).toBeGreaterThan(1);
      const outcome = await checkInRulesProcess(roomOf(NAMES_ITS_ENVIRONMENT), OPENAPI_TEXT, 'openapi', null);
      if (outcome.kind !== 'failed') throw new Error('the room did not answer with its names');
      const names: string[] = JSON.parse(outcome.error);
      const theSystemsOwn = THE_SYSTEMS_OWN[process.platform] ?? [];
      expect(names.filter((name) => !theSystemsOwn.includes(name.toUpperCase()))).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("ends a room that never answers at the host's time, and gives the rules up on the ask", async () => {
    const pidFile = newPidFile();
    const outcome = await checkInRulesProcess(
      { ...roomOf(NEVER_ANSWERS, pidFile), giveUpAfterMs: 2_000 },
      OPENAPI_TEXT,
      'openapi',
      null,
    );
    expect(outcome).toEqual({ kind: 'gave-up' });
    expect(isGone(await pidIn(pidFile))).toBe(true);
  });

  it('ends a room that says more than a host takes', async () => {
    const pidFile = newPidFile();
    const outcome = await checkRulesFileInRulesProcess(roomOf(SAYS_WITHOUT_END, pidFile), HOUSE_RULES);
    expect(outcome).toEqual({ kind: 'failed', error: RULES_PROCESS_ANSWER_TOO_LONG_MESSAGE });
    expect(isGone(await pidIn(pidFile))).toBe(true);
  });

  it("ends its room at the host's stop, and starts none after it", async () => {
    const pidFile = newPidFile();
    const stopping = new AbortController();
    const asked = checkInRulesProcess(
      { ...roomOf(NEVER_ANSWERS, pidFile), stop: stopping.signal },
      OPENAPI_TEXT,
      'openapi',
      null,
    );
    const pid = await pidIn(pidFile);
    stopping.abort();
    expect(await asked).toEqual({ kind: 'failed', error: RULES_PROCESS_STOPPED_MESSAGE });
    expect(isGone(pid)).toBe(true);

    const never = newPidFile();
    expect(
      await checkInRulesProcess(
        { ...roomOf(NEVER_ANSWERS, never), stop: stopping.signal },
        OPENAPI_TEXT,
        'openapi',
        null,
      ),
    ).toEqual({ kind: 'failed', error: RULES_PROCESS_STOPPED_MESSAGE });
    expect(existsSync(never)).toBe(false);
  });

  it('a host that exits takes its room with it', async () => {
    const pidFile = newPidFile();
    const host = spawnSync(process.execPath, [hostFile, 'exit-early', NEVER_ANSWERS, pidFile], { encoding: 'utf8' });
    expect(host.status).toBe(0);
    const pid = await pidIn(pidFile);
    await vi.waitFor(() => {
      expect(isGone(pid)).toBe(true);
    });
  });

  it('takes nothing that is no answer to its run', async () => {
    const noAnswer = { kind: 'failed', error: RULES_PROCESS_NO_ANSWER_MESSAGE };
    const ofAnotherRun = { type: RULES_RESULT, runId: 'run-2', ok: true, findings: [], rulesFile: { kind: 'none' } };
    const ofTheOtherKind = { type: RULES_FILE_RESULT, runId: 'run-1', ok: true, rulesFile: { kind: 'read' } };
    for (const told of ['', 'not an answer', JSON.stringify(ofAnotherRun), JSON.stringify(ofTheOtherKind)]) {
      expect(await checkInRulesProcess(roomOf(SAYS_WHAT_IT_IS_TOLD, told), OPENAPI_TEXT, 'openapi', null)).toEqual(
        noAnswer,
      );
    }
    const noneGiven = { type: RULES_FILE_RESULT, runId: 'run-1', ok: true, rulesFile: { kind: 'none' } };
    expect(
      await checkRulesFileInRulesProcess(roomOf(SAYS_WHAT_IT_IS_TOLD, JSON.stringify(noneGiven)), HOUSE_RULES),
    ).toEqual(noAnswer);
  });

  it('keeps every finding a room says, past the most a page holds', async () => {
    const outcome = await checkInRulesProcess(
      roomOf(SAYS_SO_MANY_FINDINGS, String(MAX_FINDINGS + 3)),
      OPENAPI_TEXT,
      'openapi',
      null,
    );
    if (outcome.kind !== 'findings') throw new Error('the room did not answer with findings');
    expect(outcome.findings).toHaveLength(MAX_FINDINGS + 3);
    expect(outcome.findings.at(-1)?.rule).toBe(`rule-${MAX_FINDINGS + 2}`);
    expect(outcome.leftOut).toBe(0);
  });

  it('says a program that does not start', async () => {
    const missing = join(folder, 'no-such-program');
    const outcome = await checkInRulesProcess(
      { command: missing, args: [], giveUpAfterMs: 30_000 },
      OPENAPI_TEXT,
      'openapi',
      null,
    );
    expect(outcome).toEqual({ kind: 'failed', error: rulesProcessDidNotStartMessage(`spawn ${missing} ENOENT`) });
  });

  it("lets nothing a room prints on its error stream reach the host's", () => {
    const host = spawnSync(process.execPath, [hostFile, 'ask', PRINTS_ON_ITS_ERROR_STREAM], { encoding: 'utf8' });
    expect(host.stderr).toBe('');
    expect(JSON.parse(host.stdout)).toEqual({ kind: 'failed', error: 'answered' });
  });
});
