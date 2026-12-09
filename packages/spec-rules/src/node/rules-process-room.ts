/**
 * The rules' room as a process — the inside of the second process a
 * host with no page starts to have a spec's text checked: the command
 * line, a server. It is the frame's room (`../realm/rules-realm`) for a
 * host whose wall is a process: handed ONE ask on its input — a text,
 * its format and the workspace's rules file as text, or the rules file
 * alone — it writes ONE result on its output and is done.
 *
 * What comes down is read by the protocol's readers and what goes up is
 * the protocol's result (`../protocol`), so the host's side
 * (`./rules-process-client`) reads it as a page reads a frame's. An
 * input that is no ask is answered with nothing: there is no run to
 * answer under.
 *
 * The engine is the host's to hand in, the one file its build holds
 * (the unit's `node-engine` door). A host's entry reaches the room
 * before anything of its own: the room reads its input and nothing
 * else, no config and no variable of its environment.
 */

import type { Readable, Writable } from 'node:stream';
import {
  RULES_FILE_RESULT,
  RULES_LINT,
  RULES_RESULT,
  type RulesFileAskMessage,
  type RulesFileResultMessage,
  type RulesLintMessage,
  type RulesResultMessage,
  readLintMessage,
  readRulesFileAskMessage,
} from '../protocol';
import type { RulesEngineLoader } from '../realm/rules-realm';

type Ask = RulesLintMessage | RulesFileAskMessage;

function failureSentence(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function readToEnd(input: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    input.on('data', (chunk: Buffer) => chunks.push(chunk));
    input.on('error', reject);
    input.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

function readAsk(input: string): Ask | null {
  let data: unknown;
  try {
    data = JSON.parse(input);
  } catch {
    return null;
  }
  return readLintMessage(data) ?? readRulesFileAskMessage(data);
}

async function answerText(
  { runId, text, format, rules }: RulesLintMessage,
  loadEngine: RulesEngineLoader,
): Promise<RulesResultMessage> {
  try {
    const { lintSpecText } = await loadEngine();
    const { findings, rulesFile } = await lintSpecText(text, format, rules);
    return { type: RULES_RESULT, runId, ok: true, findings, rulesFile };
  } catch (error) {
    return { type: RULES_RESULT, runId, ok: false, error: failureSentence(error) };
  }
}

async function answerRulesFile(
  { runId, rules }: RulesFileAskMessage,
  loadEngine: RulesEngineLoader,
): Promise<RulesFileResultMessage> {
  try {
    const { rulesFileStanding } = await loadEngine();
    return { type: RULES_FILE_RESULT, runId, ok: true, rulesFile: rulesFileStanding(rules) };
  } catch (error) {
    return { type: RULES_FILE_RESULT, runId, ok: false, error: failureSentence(error) };
  }
}

/** Reads the one ask on `input` and writes its result on `output`; settles once the result is written. */
export async function answerOneAsk(loadEngine: RulesEngineLoader, input: Readable, output: Writable): Promise<void> {
  const ask = readAsk(await readToEnd(input));
  if (ask === null) return;
  const answer = ask.type === RULES_LINT ? await answerText(ask, loadEngine) : await answerRulesFile(ask, loadEngine);
  await new Promise<void>((written) => {
    output.write(JSON.stringify(answer), () => written());
  });
}
