/**
 * The rules' room — the inside of the sandboxed frame a page mounts to
 * have a spec's text checked. It is given a text and a format and holds
 * nothing else: no workspace, no variable, no credential, and no call
 * it can make back.
 *
 * The room takes a message from its parent's window and from no other —
 * any window that holds a reference to this frame can post into it, and
 * the origin cannot be checked (an opaque sandbox), so the sender's
 * window is the check and the protocol's reader the filter after it.
 * The engine is loaded on the first text, so the room says it listens
 * before the engine's cost is paid, and a load that fails is answered as
 * that text's failure. Texts are answered one at a time, in the order
 * they came.
 *
 * Each host's rules page is then one line: mount the room.
 */

import type { RuledFormat, RuleFinding } from '../finding';
import {
  RULES_READY,
  RULES_RESULT,
  type RulesLintMessage,
  type RulesReadyMessage,
  type RulesResultMessage,
  readLintMessage,
} from '../protocol';

export type LintSpecText = (text: string, format: RuledFormat) => Promise<RuleFinding[]>;

/** The engine, loaded when the first text comes. */
export type RulesEngineLoader = () => Promise<LintSpecText>;

const loadBuiltInEngine: RulesEngineLoader = async () => (await import('../engine/lint')).lintSpecText;

function failureSentence(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function mountRulesRealm(loadEngine: RulesEngineLoader = loadBuiltInEngine): void {
  const host = window.parent;
  const say = (message: RulesReadyMessage | RulesResultMessage): void => {
    host.postMessage(message, '*');
  };

  let engine: Promise<LintSpecText> | null = null;
  const loadedEngine = (): Promise<LintSpecText> => {
    engine ??= loadEngine().catch((error: unknown) => {
      // A load that failed is tried again with the next text.
      engine = null;
      throw error;
    });
    return engine;
  };

  const answer = async ({ runId, text, format }: RulesLintMessage): Promise<void> => {
    try {
      const lint = await loadedEngine();
      say({ type: RULES_RESULT, runId, ok: true, findings: await lint(text, format) });
    } catch (error) {
      say({ type: RULES_RESULT, runId, ok: false, error: failureSentence(error) });
    }
  };

  let lastAnswered: Promise<void> = Promise.resolve();
  window.addEventListener('message', (event) => {
    if (event.source !== host) return;
    const message = readLintMessage(event.data);
    if (message === null) return;
    lastAnswered = lastAnswered.then(() => answer(message));
  });
  // Said after the listener is attached, never before: the page's first
  // text cannot arrive ahead of the wiring.
  say({ type: RULES_READY });
}
