/**
 * The page's side of the rules' room — a text is posted under a run's
 * name once the room listens and its findings come back; what comes up
 * counts only from the room, as a result, under the run in flight; one
 * run at a time, a newer text taking the place of the same asker's
 * waiting one and of no other's, the askers in the order they began to
 * wait; a run with no answer in the host's time is given up, its frame removed
 * and its text not asked again under the same rules until a person asks;
 * the rules text goes into the room beside the text and the room's word
 * on the rules file comes back with the findings; the rules file is
 * asked about by itself with its text alone, answered by a result of its
 * own kind, in the same turns as the texts, and given up and remembered
 * as its own ask; the frame leaves after a while with no text. The page
 * is the shared fake.
 */

import type { RuleFinding } from '@openheaders/spec-rules/finding';
import type { RulesCheckOutcome, RulesFileCheckOutcome, SpecRulesHost } from '@openheaders/spec-rules/host';
import {
  RULES_FILE_ASK,
  RULES_FILE_RESULT,
  RULES_READY,
  RULES_RESULT,
  type RulesFileAskMessage,
  type RulesLintMessage,
  readLintMessage,
  readRulesFileAskMessage,
} from '@openheaders/spec-rules/protocol';
import { MAX_FINDINGS } from '@openheaders/spec-rules/received-findings';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SANDBOX_READY_GRACE_MS } from '../../src/live/sandbox-frame';
import {
  createRulesFrameClient,
  RULES_FRAME_TEST_ID,
  RULES_ROOM_NOT_READY_MESSAGE,
} from '../../src/spec-rules/rules-frame-client';
import { type FakeFrameDom, type FakeIframe, installFakeFrameDom } from '../helpers/fake-frame-dom';

const GIVE_UP_AFTER_MS = 5_000;
const IDLE_CLOSE_MS = 60_000;

/** The asker of every case that has one tab; the cases of several name theirs. */
const TAB = 'tab-a';

const FINDING: RuleFinding = {
  rule: 'operation-operationId',
  grade: 'warning',
  message: 'Operation must have "operationId".',
  span: { start: { line: 8, character: 4 }, end: { line: 12, character: 30 } },
};

let dom: FakeFrameDom;
let client: SpecRulesHost;

/** Let the promises a check rides settle, with no time passing. */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

function roomListens(frame: FakeIframe): void {
  dom.dispatch(frame.contentWindow, { type: RULES_READY });
}

/** The texts posted into a frame, in order. */
function asked(frame: FakeIframe): RulesLintMessage[] {
  return frame.contentWindow.posted.map(readLintMessage).filter((message) => message !== null);
}

function answer(frame: FakeIframe, runId: string, findings: RuleFinding[] = []): void {
  dom.dispatch(frame.contentWindow, { type: RULES_RESULT, runId, ok: true, findings, rulesFile: { kind: 'none' } });
}

/** The rules files posted into a frame to be read by themselves, in order. */
function askedOfRulesFile(frame: FakeIframe): RulesFileAskMessage[] {
  return frame.contentWindow.posted.map(readRulesFileAskMessage).filter((message) => message !== null);
}

function answerRulesFile(frame: FakeIframe, runId: string, rulesFile: unknown = { kind: 'read' }): void {
  dom.dispatch(frame.contentWindow, { type: RULES_FILE_RESULT, runId, ok: true, rulesFile });
}

/** An ask's outcome as it stands: `null` while it is still out. */
function watch<Outcome extends RulesCheckOutcome | RulesFileCheckOutcome>(
  ask: Promise<Outcome>,
): { current: Outcome | null } {
  const seen: { current: Outcome | null } = { current: null };
  void ask.then((outcome) => {
    seen.current = outcome;
  });
  return seen;
}

beforeEach(() => {
  vi.useFakeTimers();
  dom = installFakeFrameDom();
  client = createRulesFrameClient({
    source: { src: 'https://app.openheaders.io/spec-rules.html' },
    giveUpAfterMs: GIVE_UP_AFTER_MS,
    idleCloseMs: IDLE_CLOSE_MS,
  });
});

afterEach(() => {
  dom.uninstall();
  vi.useRealTimers();
});

describe('createRulesFrameClient — a text and its findings', () => {
  it('mounts no frame until a text is asked, then posts it once the room listens', async () => {
    expect(dom.created).toHaveLength(0);
    const outcome = watch(client.check(TAB, 'openapi: 3.1.0\n', 'openapi', null));
    expect(dom.created).toHaveLength(1);
    const [frame] = dom.created;
    expect(frame.src).toBe('https://app.openheaders.io/spec-rules.html');
    expect(frame.attributes['data-testid']).toBe(RULES_FRAME_TEST_ID);
    expect(frame.attributes.sandbox).toBe('allow-scripts');
    await settle();
    expect(asked(frame)).toEqual([]);

    roomListens(frame);
    await settle();
    expect(asked(frame)).toHaveLength(1);
    expect(asked(frame)[0]).toMatchObject({ format: 'openapi', text: 'openapi: 3.1.0\n' });

    answer(frame, asked(frame)[0].runId, [FINDING]);
    await settle();
    expect(outcome.current).toEqual({ kind: 'findings', findings: [FINDING], leftOut: 0, rulesFile: { kind: 'none' } });
  });

  it('counts the findings past the most a page holds', async () => {
    const outcome = watch(client.check(TAB, 'text', 'asyncapi', null));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    answer(frame, asked(frame)[0].runId, new Array<RuleFinding>(MAX_FINDINGS + 3).fill(FINDING));
    await settle();
    expect(outcome.current).toMatchObject({ kind: 'findings', leftOut: 3 });
  });

  it('posts the rules text beside the text and answers how the check stood to the rules file', async () => {
    const rules = 'rules:\n  house-owner:\n    given: $.info\n    then:\n      function: checkOwner\n';
    const outcome = watch(client.check(TAB, 'openapi: 3.1.0\n', 'openapi', rules));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    expect(asked(frame)[0]).toMatchObject({ text: 'openapi: 3.1.0\n', rules });

    const rulesFile = { kind: 'refused', refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 4 }] };
    dom.dispatch(frame.contentWindow, {
      type: RULES_RESULT,
      runId: asked(frame)[0].runId,
      ok: true,
      findings: [FINDING],
      rulesFile,
    });
    await settle();
    expect(outcome.current).toEqual({ kind: 'findings', findings: [FINDING], leftOut: 0, rulesFile });
  });

  it('posts that the workspace has no rules file', async () => {
    void client.check(TAB, 'openapi: 3.1.0\n', 'openapi', null);
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    expect(asked(frame)[0].rules).toBeNull();
  });

  it("answers the room's failure in its sentence", async () => {
    const outcome = watch(client.check(TAB, 'text', 'openapi', null));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    dom.dispatch(frame.contentWindow, {
      type: RULES_RESULT,
      runId: asked(frame)[0].runId,
      ok: false,
      error: 'Refused to evaluate a string as JavaScript',
    });
    await settle();
    expect(outcome.current).toEqual({ kind: 'failed', error: 'Refused to evaluate a string as JavaScript' });
  });

  it('takes a result only from the room, as a result, under the run in flight', async () => {
    const outcome = watch(client.check(TAB, 'text', 'openapi', null));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    const { runId } = asked(frame)[0];
    dom.dispatch({}, { type: RULES_RESULT, runId, ok: true, findings: [], rulesFile: { kind: 'none' } });
    answer(frame, 'run-of-another-day');
    dom.dispatch(frame.contentWindow, {
      type: RULES_RESULT,
      runId,
      ok: true,
      findings: [{ rule: 7 }],
      rulesFile: { kind: 'none' },
    });
    dom.dispatch(frame.contentWindow, 'spec-rules.result');
    await settle();
    expect(outcome.current).toBeNull();
    answer(frame, runId);
    await settle();
    expect(outcome.current).toEqual({ kind: 'findings', findings: [], leftOut: 0, rulesFile: { kind: 'none' } });
  });

  it('answers a room that never says it listens as a failure, and mounts afresh for the next text', async () => {
    const outcome = watch(client.check(TAB, 'text', 'openapi', null));
    dom.created[0].load();
    await vi.advanceTimersByTimeAsync(SANDBOX_READY_GRACE_MS);
    expect(outcome.current).toEqual({ kind: 'failed', error: RULES_ROOM_NOT_READY_MESSAGE });
    expect(dom.created[0].removed).toBe(true);

    const again = watch(client.check(TAB, 'text', 'openapi', null));
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    answer(dom.created[1], asked(dom.created[1])[0].runId);
    await settle();
    expect(again.current).toEqual({ kind: 'findings', findings: [], leftOut: 0, rulesFile: { kind: 'none' } });
  });
});

describe('createRulesFrameClient — one run at a time', () => {
  it('holds a second text until the first is answered', async () => {
    const first = watch(client.check(TAB, 'first', 'openapi', null));
    const second = watch(client.check(TAB, 'second', 'openapi', null));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    expect(asked(frame).map((message) => message.text)).toEqual(['first']);

    answer(frame, asked(frame)[0].runId);
    await settle();
    expect(first.current).toMatchObject({ kind: 'findings' });
    expect(asked(frame).map((message) => message.text)).toEqual(['first', 'second']);
    expect(asked(frame)[1].runId).not.toBe(asked(frame)[0].runId);
    expect(dom.created).toHaveLength(1);

    answer(frame, asked(frame)[1].runId, [FINDING]);
    await settle();
    expect(second.current).toEqual({ kind: 'findings', findings: [FINDING], leftOut: 0, rulesFile: { kind: 'none' } });
  });

  it("lets a newer text take the place of the same asker's waiting one", async () => {
    const first = watch(client.check(TAB, 'first', 'openapi', null));
    const second = watch(client.check(TAB, 'second', 'openapi', null));
    const third = watch(client.check(TAB, 'third', 'openapi', null));
    await settle();
    expect(second.current).toEqual({ kind: 'superseded' });
    expect(first.current).toBeNull();

    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    answer(frame, asked(frame)[0].runId);
    await settle();
    expect(asked(frame).map((message) => message.text)).toEqual(['first', 'third']);
    answer(frame, asked(frame)[1].runId);
    await settle();
    expect(third.current).toMatchObject({ kind: 'findings' });
  });

  it('holds one waiting text an asker, and runs them in the order they began to wait', async () => {
    const running = watch(client.check('tab-a', 'a1', 'openapi', null));
    const b1 = watch(client.check('tab-b', 'b1', 'openapi', null));
    const c1 = watch(client.check('tab-c', 'c1', 'asyncapi', null));
    // The second tab types on: its newer text takes its own older one's place and keeps its turn.
    const b2 = watch(client.check('tab-b', 'b2', 'openapi', null));
    await settle();
    expect(b1.current).toEqual({ kind: 'superseded' });
    expect(c1.current).toBeNull();

    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    for (const turn of [0, 1, 2]) {
      answer(frame, asked(frame)[turn].runId);
      await settle();
    }
    expect(asked(frame).map((message) => message.text)).toEqual(['a1', 'b2', 'c1']);
    expect(running.current).toMatchObject({ kind: 'findings' });
    expect(b2.current).toMatchObject({ kind: 'findings' });
    expect(c1.current).toMatchObject({ kind: 'findings' });
  });

  it("waits with the newer text of the asker whose run is out, behind the others' turns", async () => {
    void client.check('tab-a', 'a1', 'openapi', null);
    void client.check('tab-b', 'b1', 'openapi', null);
    const a2 = watch(client.check('tab-a', 'a2', 'openapi', null));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    for (const turn of [0, 1, 2]) {
      answer(frame, asked(frame)[turn].runId);
      await settle();
    }
    expect(asked(frame).map((message) => message.text)).toEqual(['a1', 'b1', 'a2']);
    expect(a2.current).toMatchObject({ kind: 'findings' });
  });
});

describe('createRulesFrameClient — a text that hangs the rules', () => {
  async function hang(text: string): Promise<{ frame: FakeIframe; runId: string }> {
    const outcome = watch(client.check(TAB, text, 'openapi', null));
    const frame = dom.created[dom.created.length - 1];
    roomListens(frame);
    await settle();
    const { runId } = asked(frame)[0];
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(outcome.current).toEqual({ kind: 'gave-up' });
    return { frame, runId };
  }

  it('gives a run up when no answer comes in the time allowed, and removes its frame', async () => {
    const outcome = watch(client.check(TAB, 'hangs', 'openapi', null));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS - 1);
    expect(outcome.current).toBeNull();
    expect(frame.removed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome.current).toEqual({ kind: 'gave-up' });
    expect(frame.removed).toBe(true);
    expect(dom.listenerCount()).toBe(0);
  });

  it('counts the time from the moment the text is posted, not while the frame comes up', async () => {
    const outcome = watch(client.check(TAB, 'slow to come up', 'openapi', null));
    const [frame] = dom.created;
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS * 3);
    expect(outcome.current).toBeNull();
    roomListens(frame);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS - 1);
    expect(outcome.current).toBeNull();
    answer(frame, asked(frame)[0].runId);
    await settle();
    expect(outcome.current).toMatchObject({ kind: 'findings' });
  });

  it('does not ask the same text again, and mounts no frame to say so', async () => {
    const { frame, runId } = await hang('hangs');
    // The stuck frame's late answer is nobody's.
    answer(frame, runId);
    expect(await client.check(TAB, 'hangs', 'openapi', null)).toEqual({ kind: 'gave-up' });
    expect(dom.created).toHaveLength(1);
    // The same text under the other format was never tried.
    void client.check(TAB, 'hangs', 'asyncapi', null);
    expect(dom.created).toHaveLength(2);
  });

  it('tries the same text under another rules file, and remembers it under the one that hung', async () => {
    const rules = 'extends: spectral:oas\n';
    const hung = watch(client.check(TAB, 'hangs', 'openapi', rules));
    roomListens(dom.created[0]);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(hung.current).toEqual({ kind: 'gave-up' });

    expect(await client.check(TAB, 'hangs', 'openapi', rules)).toEqual({ kind: 'gave-up' });
    expect(dom.created).toHaveLength(1);
    // With no rules file, and under a file that was changed, the text is another check.
    const none = watch(client.check(TAB, 'hangs', 'openapi', null));
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    answer(dom.created[1], asked(dom.created[1])[0].runId);
    await settle();
    expect(none.current).toMatchObject({ kind: 'findings' });
    void client.check(TAB, 'hangs', 'openapi', `${rules}rules: {}\n`);
    await settle();
    expect(asked(dom.created[1]).map((message) => message.rules)).toEqual([null, `${rules}rules: {}\n`]);
  });

  it('asks again under the rules a person asked with, and no other', async () => {
    const rules = 'extends: spectral:oas\n';
    const hung = watch(client.check(TAB, 'hangs', 'openapi', rules));
    roomListens(dom.created[0]);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(hung.current).toEqual({ kind: 'gave-up' });

    void client.checkAgain(TAB, 'hangs', 'openapi', rules);
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    expect(asked(dom.created[1])[0]).toMatchObject({ text: 'hangs', rules });
  });

  it('checks another text in a frame mounted afresh', async () => {
    await hang('hangs');
    const outcome = watch(client.check(TAB, 'reads', 'openapi', null));
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    answer(dom.created[1], asked(dom.created[1])[0].runId);
    await settle();
    expect(outcome.current).toEqual({ kind: 'findings', findings: [], leftOut: 0, rulesFile: { kind: 'none' } });
  });

  it('checks the text again when a person asks', async () => {
    await hang('hangs');
    const outcome = watch(client.checkAgain(TAB, 'hangs', 'openapi', null));
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    expect(asked(dom.created[1]).map((message) => message.text)).toEqual(['hangs']);
    answer(dom.created[1], asked(dom.created[1])[0].runId, [FINDING]);
    await settle();
    expect(outcome.current).toEqual({ kind: 'findings', findings: [FINDING], leftOut: 0, rulesFile: { kind: 'none' } });
    // It read this time, so it is asked like any text from here on.
    void client.check(TAB, 'hangs', 'openapi', null);
    await settle();
    expect(asked(dom.created[1])).toHaveLength(2);
  });

  it('answers the same text waiting behind the run as given up too, with no second run', async () => {
    const first = watch(client.check(TAB, 'hangs', 'openapi', null));
    const behind = watch(client.check(TAB, 'hangs', 'openapi', null));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(first.current).toEqual({ kind: 'gave-up' });
    expect(behind.current).toEqual({ kind: 'gave-up' });
    expect(dom.created).toHaveLength(1);
  });

  it("answers every asker that waited with the text as given up, and goes on to the next asker's", async () => {
    const first = watch(client.check('tab-a', 'hangs', 'openapi', null));
    const same = watch(client.check('tab-b', 'hangs', 'openapi', null));
    const other = watch(client.check('tab-c', 'reads', 'openapi', null));
    roomListens(dom.created[0]);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(first.current).toEqual({ kind: 'gave-up' });
    expect(same.current).toEqual({ kind: 'gave-up' });
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    expect(asked(dom.created[1]).map((message) => message.text)).toEqual(['reads']);
    answer(dom.created[1], asked(dom.created[1])[0].runId);
    await settle();
    expect(other.current).toMatchObject({ kind: 'findings' });
  });

  it('goes on to another text that waited behind the run', async () => {
    const first = watch(client.check(TAB, 'hangs', 'openapi', null));
    const behind = watch(client.check(TAB, 'reads', 'openapi', null));
    roomListens(dom.created[0]);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(first.current).toEqual({ kind: 'gave-up' });
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    answer(dom.created[1], asked(dom.created[1])[0].runId);
    await settle();
    expect(behind.current).toMatchObject({ kind: 'findings' });
  });
});

describe('createRulesFrameClient — the rules file by itself', () => {
  const RULES = 'rules:\n  house-owner:\n    given: $.info\n    then:\n      function: checkOwner\n';
  const REFUSED = { kind: 'refused', refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 4 }] };

  it('posts the rules text alone once the room listens, and answers how the file stands', async () => {
    const outcome = watch(client.checkRulesFile(TAB, RULES));
    expect(dom.created).toHaveLength(1);
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    expect(frame.contentWindow.posted).toHaveLength(1);
    expect(asked(frame)).toEqual([]);
    const [posted] = askedOfRulesFile(frame);
    expect(frame.contentWindow.posted[0]).toEqual({ type: RULES_FILE_ASK, runId: posted.runId, rules: RULES });

    answerRulesFile(frame, posted.runId, REFUSED);
    await settle();
    expect(outcome.current).toEqual(REFUSED);
  });

  it('answers a file that reads, and the room’s failure in its sentence', async () => {
    const reads = watch(client.checkRulesFile(TAB, 'extends: spectral:oas\n'));
    const fails = watch(client.checkRulesFile('tab-b', RULES));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    answerRulesFile(frame, askedOfRulesFile(frame)[0].runId);
    await settle();
    expect(reads.current).toEqual({ kind: 'read' });
    dom.dispatch(frame.contentWindow, {
      type: RULES_FILE_RESULT,
      runId: askedOfRulesFile(frame)[1].runId,
      ok: false,
      error: 'Refused to evaluate a string as JavaScript',
    });
    await settle();
    expect(fails.current).toEqual({ kind: 'failed', error: 'Refused to evaluate a string as JavaScript' });
  });

  it('takes only a rules file’s result for its run, and none that says no rules file was given', async () => {
    const outcome = watch(client.checkRulesFile(TAB, RULES));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    const { runId } = askedOfRulesFile(frame)[0];
    answer(frame, runId, [FINDING]);
    answerRulesFile(frame, runId, { kind: 'none' });
    answerRulesFile(frame, 'run-of-another-day');
    dom.dispatch({}, { type: RULES_FILE_RESULT, runId, ok: true, rulesFile: { kind: 'read' } });
    await settle();
    expect(outcome.current).toBeNull();
    answerRulesFile(frame, runId);
    await settle();
    expect(outcome.current).toEqual({ kind: 'read' });
  });

  it('does not take a rules file’s result for a text’s run', async () => {
    const outcome = watch(client.check(TAB, 'openapi: 3.1.0\n', 'openapi', RULES));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    const { runId } = asked(frame)[0];
    answerRulesFile(frame, runId);
    await settle();
    expect(outcome.current).toBeNull();
    answer(frame, runId);
    await settle();
    expect(outcome.current).toMatchObject({ kind: 'findings' });
  });

  it('takes its turn among the texts, one run at a time, in the order the askers began to wait', async () => {
    const text = watch(client.check('tab-a', 'a1', 'openapi', null));
    const file = watch(client.checkRulesFile('rules-tab', RULES));
    const later = watch(client.check('tab-b', 'b1', 'openapi', null));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    expect(frame.contentWindow.posted).toHaveLength(1);

    answer(frame, asked(frame)[0].runId);
    await settle();
    expect(text.current).toMatchObject({ kind: 'findings' });
    expect(askedOfRulesFile(frame).map((message) => message.rules)).toEqual([RULES]);
    expect(asked(frame).map((message) => message.text)).toEqual(['a1']);

    answerRulesFile(frame, askedOfRulesFile(frame)[0].runId);
    await settle();
    expect(file.current).toEqual({ kind: 'read' });
    expect(asked(frame).map((message) => message.text)).toEqual(['a1', 'b1']);
    answer(frame, asked(frame)[1].runId);
    await settle();
    expect(later.current).toMatchObject({ kind: 'findings' });
  });

  it("lets a newer rules text take the place of the same asker's waiting one, and of no other asker's", async () => {
    void client.check('tab-a', 'a1', 'openapi', null);
    const first = watch(client.checkRulesFile('rules-tab', 'rules: {}\n'));
    const waitingText = watch(client.check('tab-b', 'b1', 'openapi', null));
    const second = watch(client.checkRulesFile('rules-tab', RULES));
    await settle();
    expect(first.current).toEqual({ kind: 'superseded' });
    expect(waitingText.current).toBeNull();

    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    answer(frame, asked(frame)[0].runId);
    await settle();
    // The rules file's tab kept its turn, ahead of the text that began to wait after it.
    expect(askedOfRulesFile(frame).map((message) => message.rules)).toEqual([RULES]);
    answerRulesFile(frame, askedOfRulesFile(frame)[0].runId);
    await settle();
    expect(second.current).toEqual({ kind: 'read' });
  });

  it('gives a rules file up when no answer comes, and does not ask about the same text again', async () => {
    const outcome = watch(client.checkRulesFile(TAB, RULES));
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(outcome.current).toEqual({ kind: 'gave-up' });
    expect(frame.removed).toBe(true);

    expect(await client.checkRulesFile('tab-b', RULES)).toEqual({ kind: 'gave-up' });
    expect(dom.created).toHaveLength(1);
    // Another rules text was never tried.
    void client.checkRulesFile(TAB, `${RULES}# mended\n`);
    expect(dom.created).toHaveLength(2);
  });

  it('still checks a text under a rules file given up by itself, and the file by itself under a text given up', async () => {
    const file = watch(client.checkRulesFile(TAB, RULES));
    roomListens(dom.created[0]);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(file.current).toEqual({ kind: 'gave-up' });

    const text = watch(client.check(TAB, 'hangs', 'openapi', RULES));
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    expect(asked(dom.created[1])[0]).toMatchObject({ text: 'hangs', rules: RULES });
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(text.current).toEqual({ kind: 'gave-up' });

    const other = 'extends: spectral:asyncapi\n';
    const hung = watch(client.check(TAB, 'hangs', 'openapi', other));
    roomListens(dom.created[2]);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(hung.current).toEqual({ kind: 'gave-up' });
    void client.checkRulesFile(TAB, other);
    expect(dom.created).toHaveLength(4);
  });

  it('reads the rules file again when a person asks', async () => {
    const hung = watch(client.checkRulesFile(TAB, RULES));
    roomListens(dom.created[0]);
    await settle();
    await vi.advanceTimersByTimeAsync(GIVE_UP_AFTER_MS);
    expect(hung.current).toEqual({ kind: 'gave-up' });

    const outcome = watch(client.checkRulesFileAgain(TAB, RULES));
    expect(dom.created).toHaveLength(2);
    roomListens(dom.created[1]);
    await settle();
    expect(askedOfRulesFile(dom.created[1]).map((message) => message.rules)).toEqual([RULES]);
    answerRulesFile(dom.created[1], askedOfRulesFile(dom.created[1])[0].runId, REFUSED);
    await settle();
    expect(outcome.current).toEqual(REFUSED);
    // It answered this time, so it is asked like any rules text from here on.
    void client.checkRulesFile(TAB, RULES);
    await settle();
    expect(askedOfRulesFile(dom.created[1])).toHaveLength(2);
  });
});

describe('createRulesFrameClient — the frame with no text to check', () => {
  async function checkOnce(frame: FakeIframe, text: string): Promise<void> {
    const before = asked(frame).length;
    void client.check(TAB, text, 'openapi', null);
    await settle();
    answer(frame, asked(frame)[before].runId);
    await settle();
  }

  it('leaves after a while with no text, and the next text mounts it afresh', async () => {
    void client.check(TAB, 'first', 'openapi', null);
    const [frame] = dom.created;
    roomListens(frame);
    await settle();
    answer(frame, asked(frame)[0].runId);
    await settle();

    await vi.advanceTimersByTimeAsync(IDLE_CLOSE_MS - 1);
    expect(frame.removed).toBe(false);
    await checkOnce(frame, 'second');
    // The while is counted from the last text answered.
    await vi.advanceTimersByTimeAsync(IDLE_CLOSE_MS - 1);
    expect(frame.removed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(frame.removed).toBe(true);

    void client.check(TAB, 'third', 'openapi', null);
    expect(dom.created).toHaveLength(2);
  });
});
