/**
 * The page's side of the rules' room — a host's runner of a spec's
 * rules (`@openheaders/spec-rules/host`) over a hidden sandboxed frame
 * of the room (`../live/sandbox-frame`).
 *
 * A check is a text, its format and the workspace's rules file as text
 * or none; all three go into the room, and the room's answer says how
 * the check stood to the rules file. The rules file is asked about by
 * itself with its text and nothing beside it. Either is a question
 * (`./rules-room-questions`), and the room's turns are kept here with
 * no word of which kind one is.
 *
 * ONE run at a time. A text asked while a run is out waits for it, one
 * waiting text an asker: a newer text takes the place of the same
 * asker's waiting one, which is answered as superseded — a tab that
 * types on is never queued behind its own older texts — and the askers
 * that wait take their turns in the order they began to wait. What
 * comes up from the room is read as a stranger's text by the question
 * in flight and counts only under the name of its run.
 *
 * A run in a sandboxed frame cannot be stopped: removing a frame that
 * is stuck does not free it, and while it is stuck no sandboxed frame
 * of the page comes up. So the watchdog stops ASKING: a run that has no
 * answer within the host's time is given up, its frame removed, and
 * what was asked remembered — the same text under the same rules, or
 * the same rules file by itself, is answered as given up, with no frame
 * mounted, until a person asks again.
 *
 * The frame is mounted by the first text and removed after a while with
 * no text to check; the next text mounts it afresh.
 */

import type { RulesRunEnd, SpecRulesHost } from '@openheaders/spec-rules/host';
import { isRulesReadyMessage } from '@openheaders/spec-rules/protocol';
import { createSandboxFrame, type SandboxFrameSource } from '../live/sandbox-frame';
import { createGivenUpTexts, type RulesAsk } from './given-up-texts';
import { type RoomQuestion, rulesFileQuestion, specTextQuestion } from './rules-room-questions';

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

/** One ask as the room's turns hold it, whatever it asks. */
interface Asked {
  asker: string;
  ask: RulesAsk;
  message: RoomQuestion<unknown>['message'];
  /** Settles the ask with the room's answer to its run; `false` for a message that is not that answer. */
  settleWith(data: unknown, runId: string): boolean;
  /** Settles the ask with no answer of the room's. */
  end(how: RulesRunEnd): void;
}

interface Run extends Asked {
  runId: string;
  watchdog: ReturnType<typeof setTimeout> | null;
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
      const run = inFlight;
      if (run?.settleWith(data, run.runId)) release(run);
    },
  });

  /** A settled run leaves the room to the next asker. */
  function release(run: Run): void {
    if (run.watchdog !== null) clearTimeout(run.watchdog);
    inFlight = null;
    startNext();
  }

  function end(run: Run, how: RulesRunEnd): void {
    if (inFlight !== run) return;
    run.end(how);
    release(run);
  }

  function startNext(): void {
    for (const next of waiting.values()) {
      waiting.delete(next.asker);
      if (givenUp.has(next.ask)) {
        // A text that waited is the one the rules were just given up on.
        next.end({ kind: 'gave-up' });
        continue;
      }
      start(next);
      return;
    }
    idleTimer = setTimeout(() => frame.close(), options.idleCloseMs);
  }

  function giveUp(run: Run): void {
    frame.close();
    givenUp.add(run.ask);
    end(run, { kind: 'gave-up' });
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
        frame.post(run.message(run.runId));
        run.watchdog = setTimeout(() => giveUp(run), options.giveUpAfterMs);
      },
      (error: unknown) => end(run, { kind: 'failed', error: error instanceof Error ? error.message : String(error) }),
    );
  }

  function put<Outcome>(asker: string, question: RoomQuestion<Outcome>): Promise<Outcome | RulesRunEnd> {
    if (givenUp.has(question.ask)) return Promise.resolve<Outcome | RulesRunEnd>({ kind: 'gave-up' });
    return new Promise((settle) => {
      const asked: Asked = {
        asker,
        ask: question.ask,
        message: question.message,
        settleWith(data, runId) {
          const answer = question.readAnswer(data);
          if (answer === null || answer.runId !== runId) return false;
          settle(answer.outcome);
          return true;
        },
        end: settle,
      };
      if (inFlight === null) {
        start(asked);
        return;
      }
      waiting.get(asker)?.end({ kind: 'superseded' });
      // An asker that already waits keeps its turn.
      waiting.set(asker, asked);
    });
  }

  /** A person asked: what was given up is forgotten and asked like any other. */
  function putAgain<Outcome>(asker: string, question: RoomQuestion<Outcome>): Promise<Outcome | RulesRunEnd> {
    givenUp.forget(question.ask);
    return put(asker, question);
  }

  return {
    check: (asker, text, format, rules) => put(asker, specTextQuestion(text, format, rules)),
    checkAgain: (asker, text, format, rules) => putAgain(asker, specTextQuestion(text, format, rules)),
    checkRulesFile: (asker, rules) => put(asker, rulesFileQuestion(rules)),
    checkRulesFileAgain: (asker, rules) => putAgain(asker, rulesFileQuestion(rules)),
  };
}
