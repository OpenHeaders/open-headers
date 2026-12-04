/**
 * A host's side of the rules' room as a process — a check is one
 * process: started, handed its one ask, read once, gone. The host says
 * how the room is started (itself, with the word its entry answers as
 * the room); this module is everything else about the wall.
 *
 * The room is started with an EMPTIED environment: nothing of the
 * host's — no token, no address, no setting — is handed over. A system
 * adds what a process cannot start without: macOS one name of its own,
 * Windows the eleven its process library always copies from the parent
 * (the system's folders, the search path, the user's name and home).
 * It is handed the ask on its input and nothing else, and its error
 * stream goes nowhere: nothing a text makes the engine print reaches a
 * terminal or a pipeline's log.
 *
 * What comes up is a stranger's text. It is counted as it comes and the
 * room is ended past the most a host takes; what is taken is read by
 * the readers a page reads a frame's result with
 * (`../received-findings`, `../received-rules-file-result`) and counts
 * only under the name of its run. Every finding is kept: a host with no
 * page prints them all and judges its end on all of them, so its bound
 * is the bytes it takes and no count of findings.
 *
 * A process CAN be stopped, where a sandboxed frame cannot: a room with
 * no answer in the host's time is ended and the rules are given up on
 * that ask; the host's own stop ends it at once; and a host that exits
 * takes its room with it. A host that is killed outright leaves its
 * room behind — that end is not the host's to hear.
 *
 * This is not a sandbox: the room is a process of the same user, and
 * code that escaped the engine in it could read the disk and reach the
 * network. What it buys is that the host's own memory, environment and
 * saved sign-in are not in the engine's process, and that a check that
 * never comes back is ended.
 */

import { spawn } from 'node:child_process';
import type { RuledFormat } from '../finding';
import type { RulesCheckOutcome, RulesFileCheckOutcome, RulesRunEnd } from '../host';
import { RULES_FILE_ASK, RULES_LINT, type RulesFileAskMessage, type RulesLintMessage } from '../protocol';
import { readRulesResult } from '../received-findings';
import { readRulesFileResult } from '../received-rules-file-result';

/** The most a host takes from a room's output; a room that says more is ended. */
export const MAX_ANSWER_BYTES = 32 * 1024 * 1024;

export const RULES_PROCESS_NO_ANSWER_MESSAGE = "The rules' process ended without an answer.";
export const RULES_PROCESS_ANSWER_TOO_LONG_MESSAGE = "The rules' process answered with more than a host takes.";
export const RULES_PROCESS_STOPPED_MESSAGE = 'The check was stopped.';

export function rulesProcessDidNotStartMessage(reason: string): string {
  return `The rules' process did not start: ${reason}`;
}

/** How a host starts the room, and when it ends it. */
export interface RulesProcess {
  /** The program that is the room: the host itself. */
  command: string;
  /** What the program is started with, the word its entry answers as the room among it. */
  args: readonly string[];
  /** How long the room may go without its answer before it is ended and the rules given up on the ask. */
  giveUpAfterMs: number;
  /** The host's own stop — an interrupt it heard: the room is ended at once. */
  stop?: AbortSignal;
}

/** How an ask of a process ends without an answer: one ask a process, so no newer text takes its place. */
export type RulesProcessEnd = Exclude<RulesRunEnd, { kind: 'superseded' }>;

/** What a check in a process answers: the findings, or how it ended without them. */
export type RulesProcessCheckOutcome = Exclude<RulesCheckOutcome, { kind: 'superseded' }>;

/** One ask a process, so one name is enough. */
const RUN_ID = 'run-1';

const NO_ANSWER: RulesProcessEnd = { kind: 'failed', error: RULES_PROCESS_NO_ANSWER_MESSAGE };

/** The room's whole output as text, or how the host ended the ask without one. */
function askRoom(room: RulesProcess, ask: RulesLintMessage | RulesFileAskMessage): Promise<string | RulesProcessEnd> {
  if (room.stop?.aborted) return Promise.resolve({ kind: 'failed', error: RULES_PROCESS_STOPPED_MESSAGE });
  return new Promise((settle) => {
    const child = spawn(room.command, [...room.args], {
      env: {},
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    const taken: Buffer[] = [];
    let takenBytes = 0;
    let endedByHost: RulesProcessEnd | null = null;
    let settled = false;

    const end = (how: RulesProcessEnd): void => {
      endedByHost ??= how;
      child.kill('SIGKILL');
    };
    const onStop = (): void => end({ kind: 'failed', error: RULES_PROCESS_STOPPED_MESSAGE });
    const onHostExit = (): void => {
      child.kill('SIGKILL');
    };
    const giveUp = setTimeout(() => end({ kind: 'gave-up' }), room.giveUpAfterMs);
    room.stop?.addEventListener('abort', onStop, { once: true });
    process.once('exit', onHostExit);

    const finish = (how: string | RulesProcessEnd): void => {
      if (settled) return;
      settled = true;
      clearTimeout(giveUp);
      room.stop?.removeEventListener('abort', onStop);
      process.off('exit', onHostExit);
      settle(how);
    };

    child.stdout.on('data', (chunk: Buffer) => {
      takenBytes += chunk.length;
      if (takenBytes > MAX_ANSWER_BYTES) {
        end({ kind: 'failed', error: RULES_PROCESS_ANSWER_TOO_LONG_MESSAGE });
        return;
      }
      taken.push(chunk);
    });
    child.stdin.on('error', () => {
      // A room that ended before it read its ask: the close below says how.
    });
    child.on('error', (error) => finish({ kind: 'failed', error: rulesProcessDidNotStartMessage(error.message) }));
    child.on('close', () => finish(endedByHost ?? Buffer.concat(taken).toString('utf8')));
    child.stdin.end(JSON.stringify(ask));
  });
}

/** What a room said, read by its kind's reader; anything that is no answer to this run is no answer. */
function readAnswer<Outcome>(
  said: string | RulesProcessEnd,
  read: (data: unknown) => { runId: string; outcome: Outcome } | null,
): Outcome | RulesProcessEnd {
  if (typeof said !== 'string') return said;
  let data: unknown;
  try {
    data = JSON.parse(said);
  } catch {
    return NO_ANSWER;
  }
  const answer = read(data);
  return answer === null || answer.runId !== RUN_ID ? NO_ANSWER : answer.outcome;
}

/** A text checked in a room of its own, with the workspace's rules file as text or none. */
export async function checkInRulesProcess(
  room: RulesProcess,
  text: string,
  format: RuledFormat,
  rules: string | null,
): Promise<RulesProcessCheckOutcome> {
  const said = await askRoom(room, { type: RULES_LINT, runId: RUN_ID, format, text, rules });
  return readAnswer<RulesProcessCheckOutcome>(said, (data) => {
    const result = readRulesResult(data, Number.POSITIVE_INFINITY);
    if (result === null) return null;
    const { runId, outcome } = result;
    return outcome.ok
      ? {
          runId,
          outcome: {
            kind: 'findings',
            findings: outcome.findings,
            leftOut: outcome.leftOut,
            rulesFile: outcome.rulesFile,
          },
        }
      : { runId, outcome: { kind: 'failed', error: outcome.error } };
  });
}

/** How a rules file stands by itself, read in a room of its own. */
export async function checkRulesFileInRulesProcess(room: RulesProcess, rules: string): Promise<RulesFileCheckOutcome> {
  const said = await askRoom(room, { type: RULES_FILE_ASK, runId: RUN_ID, rules });
  return readAnswer<RulesFileCheckOutcome>(said, (data) => {
    const result = readRulesFileResult(data);
    if (result === null) return null;
    const { runId, outcome } = result;
    return { runId, outcome: outcome.ok ? outcome.rulesFile : { kind: 'failed', error: outcome.error } };
  });
}
