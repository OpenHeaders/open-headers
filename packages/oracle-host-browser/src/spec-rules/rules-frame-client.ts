/**
 * The page's side of the rules' room — a host's runner of a spec's
 * rules (`@openheaders/spec-rules/host`) over a hidden sandboxed frame
 * of the room (`../live/sandbox-frame`).
 *
 * A check is a text, its format and the workspace's rules file as text
 * or none; all three go into the room, and the room's answer says how
 * the check stood to the rules file.
 *
 * ONE run at a time. A text asked while a run is out waits for it, one
 * waiting text an asker: a newer text takes the place of the same
 * asker's waiting one, which is answered as superseded — a tab that
 * types on is never queued behind its own older texts — and the askers
 * that wait take their turns in the order they began to wait. What
 * comes up from the room is read as a stranger's text
 * (`@openheaders/spec-rules/received-findings`) and counts only under
 * the name of the run in flight.
 *
 * A run in a sandboxed frame cannot be stopped: removing a frame that
 * is stuck does not free it, and while it is stuck no sandboxed frame
 * of the page comes up. So the watchdog stops ASKING: a run that has no
 * answer within the host's time is given up, its frame removed, and the
 * text remembered with its rules — the same text under the same rules
 * is answered as given up, with no frame mounted, until a person asks
 * again.
 *
 * The frame is mounted by the first text and removed after a while with
 * no text to check; the next text mounts it afresh.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';
import type { RulesCheckOutcome, SpecRulesHost } from '@openheaders/spec-rules/host';
import { isRulesReadyMessage, RULES_LINT, type RulesLintMessage } from '@openheaders/spec-rules/protocol';
import { type ReceivedRulesOutcome, readRulesResult } from '@openheaders/spec-rules/received-findings';
import { createSandboxFrame, type SandboxFrameSource } from '../live/sandbox-frame';
import { createGivenUpTexts, type RulesAsk } from './given-up-texts';

/** The mounted frame's test id — the e2e gates find the room by it. */
export const RULES_FRAME_TEST_ID = 'oh-spec-rules-room';

export const RULES_ROOM_NOT_READY_MESSAGE = "The rules' room loaded without saying it listens.";

export interface RulesFrameClientOptions {
  /** The room's page by URL, or its self-contained document inline. */
  source: SandboxFrameSource;
  /** How long a text's run may go unanswered before the rules are given up on it. */
  giveUpAfterMs: number;
  /** How long the frame stays with no text to check. */
  idleCloseMs: number;
}

interface Asked extends RulesAsk {
  asker: string;
  settle(outcome: RulesCheckOutcome): void;
}

interface Run extends Asked {
  runId: string;
  watchdog: ReturnType<typeof setTimeout> | null;
}

function outcomeOf(received: ReceivedRulesOutcome): RulesCheckOutcome {
  return received.ok
    ? { kind: 'findings', findings: received.findings, leftOut: received.leftOut, rulesFile: received.rulesFile }
    : { kind: 'failed', error: received.error };
}

export function createRulesFrameClient(options: RulesFrameClientOptions): SpecRulesHost {
  const givenUp = createGivenUpTexts();
  let inFlight: Run | null = null;
  /** The text each asker waits with, in the order they began to wait. */
  const waiting = new Map<string, Asked>();
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let runCount = 0;

  const frame = createSandboxFrame({
    source: options.source,
    testId: RULES_FRAME_TEST_ID,
    isReady: isRulesReadyMessage,
    notReadyMessage: RULES_ROOM_NOT_READY_MESSAGE,
    onMessage(data) {
      const result = readRulesResult(data);
      if (result === null || inFlight === null || result.runId !== inFlight.runId) return;
      finish(inFlight, outcomeOf(result.outcome));
    },
  });

  function finish(run: Run, outcome: RulesCheckOutcome): void {
    if (inFlight !== run) return;
    if (run.watchdog !== null) clearTimeout(run.watchdog);
    inFlight = null;
    run.settle(outcome);
    startNext();
  }

  function startNext(): void {
    for (const next of waiting.values()) {
      waiting.delete(next.asker);
      if (givenUp.has(next)) {
        // A text that waited is the one the rules were just given up on.
        next.settle({ kind: 'gave-up' });
        continue;
      }
      start(next);
      return;
    }
    idleTimer = setTimeout(() => frame.close(), options.idleCloseMs);
  }

  function giveUp(run: Run): void {
    frame.close();
    givenUp.add(run);
    finish(run, { kind: 'gave-up' });
  }

  function start(asked: Asked): void {
    if (idleTimer !== null) clearTimeout(idleTimer);
    idleTimer = null;
    runCount += 1;
    const run: Run = { ...asked, runId: `run-${runCount}`, watchdog: null };
    inFlight = run;
    frame.ensureReady().then(
      () => {
        if (inFlight !== run) return;
        const message: RulesLintMessage = {
          type: RULES_LINT,
          runId: run.runId,
          format: run.format,
          text: run.text,
          rules: run.rules,
        };
        frame.post(message);
        run.watchdog = setTimeout(() => giveUp(run), options.giveUpAfterMs);
      },
      (error: unknown) =>
        finish(run, { kind: 'failed', error: error instanceof Error ? error.message : String(error) }),
    );
  }

  function check(asker: string, text: string, format: RuledFormat, rules: string | null): Promise<RulesCheckOutcome> {
    if (givenUp.has({ text, format, rules })) return Promise.resolve({ kind: 'gave-up' });
    return new Promise((settle) => {
      const asked: Asked = { asker, text, format, rules, settle };
      if (inFlight === null) {
        start(asked);
        return;
      }
      waiting.get(asker)?.settle({ kind: 'superseded' });
      // An asker that already waits keeps its turn.
      waiting.set(asker, asked);
    });
  }

  return {
    check,
    checkAgain(asker, text, format, rules) {
      givenUp.forget({ text, format, rules });
      return check(asker, text, format, rules);
    },
  };
}
