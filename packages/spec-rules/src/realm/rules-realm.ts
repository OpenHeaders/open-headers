/**
 * The rules' room — the inside of the sandboxed frame a page mounts to
 * have a spec's text checked. It is given a text, a format and the
 * workspace's rules file as text, and holds nothing else: no workspace,
 * no variable, no credential, and no call it can make back. The rules
 * text is a stranger's too: the engine's own check reads it in here
 * before the engine sees it. Asked about the rules file alone, it is
 * given that text and nothing beside it, and says how the file stands.
 *
 * The room takes a message from its parent's window and from no other —
 * any window that holds a reference to this frame can post into it, and
 * the origin cannot be checked (an opaque sandbox), so the sender's
 * window is the check and the protocol's readers the filter after it.
 * The engine is loaded on the first ask, so the room says it listens
 * before the engine's cost is paid, and a load that fails is answered as
 * that ask's failure. Asks are answered one at a time, in the order they
 * came.
 *
 * Each host's rules page is then one line: mount the room.
 */

import type { SpecLint } from '../engine/lint';
import type { RuledFormat } from '../finding';
import {
  RULES_FILE_RESULT,
  RULES_LINT,
  RULES_READY,
  RULES_RESULT,
  type RulesFileAskMessage,
  type RulesFileResultMessage,
  type RulesLintMessage,
  type RulesReadyMessage,
  type RulesResultMessage,
  readLintMessage,
  readRulesFileAskMessage,
} from '../protocol';
import type { GivenRulesFileStanding } from '../rules-file-refusal';

/** The engine as the room uses it: a text checked, and a rules file read by itself. */
export interface RulesEngine {
  lintSpecText(text: string, format: RuledFormat, rules: string | null): Promise<SpecLint>;
  rulesFileStanding(rules: string): GivenRulesFileStanding;
}

/** The engine, loaded when the first ask comes. */
export type RulesEngineLoader = () => Promise<RulesEngine>;

const loadBuiltInEngine: RulesEngineLoader = () => import('../engine/rules-engine');

function failureSentence(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function mountRulesRealm(loadEngine: RulesEngineLoader = loadBuiltInEngine): void {
  const host = window.parent;
  const say = (message: RulesReadyMessage | RulesResultMessage | RulesFileResultMessage): void => {
    host.postMessage(message, '*');
  };

  let engine: Promise<RulesEngine> | null = null;
  const loadedEngine = (): Promise<RulesEngine> => {
    engine ??= loadEngine().catch((error: unknown) => {
      // A load that failed is tried again with the next ask.
      engine = null;
      throw error;
    });
    return engine;
  };

  const answerText = async ({ runId, text, format, rules }: RulesLintMessage): Promise<void> => {
    try {
      const { lintSpecText } = await loadedEngine();
      const { findings, rulesFile } = await lintSpecText(text, format, rules);
      say({ type: RULES_RESULT, runId, ok: true, findings, rulesFile });
    } catch (error) {
      say({ type: RULES_RESULT, runId, ok: false, error: failureSentence(error) });
    }
  };

  const answerRulesFile = async ({ runId, rules }: RulesFileAskMessage): Promise<void> => {
    try {
      const { rulesFileStanding } = await loadedEngine();
      say({ type: RULES_FILE_RESULT, runId, ok: true, rulesFile: rulesFileStanding(rules) });
    } catch (error) {
      say({ type: RULES_FILE_RESULT, runId, ok: false, error: failureSentence(error) });
    }
  };

  const answer = (message: RulesLintMessage | RulesFileAskMessage): Promise<void> =>
    message.type === RULES_LINT ? answerText(message) : answerRulesFile(message);

  let lastAnswered: Promise<void> = Promise.resolve();
  window.addEventListener('message', (event) => {
    if (event.source !== host) return;
    const message = readLintMessage(event.data) ?? readRulesFileAskMessage(event.data);
    if (message === null) return;
    lastAnswered = lastAnswered.then(() => answer(message));
  });
  // Said after the listener is attached, never before: the page's first
  // ask cannot arrive ahead of the wiring.
  say({ type: RULES_READY });
}
