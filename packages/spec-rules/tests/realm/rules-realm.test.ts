/**
 * The rules' room — it says it listens once it does, checks a text its
 * parent posts and answers under that run's name, takes a text from no
 * other window and nothing that is not a text to check, loads the
 * engine on the first text and once, answers a failure as that text's
 * failure and goes on, and answers texts in the order they came. With
 * the built-in engine a text whose aliases unfold past the bound is
 * that text's failure too. The page is a minimal fake — the package
 * runs no jsdom.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SPEC_UNFOLDS_TOO_FAR_MESSAGE } from '../../src/engine/spec-text-size';
import type { RuleFinding } from '../../src/finding';
import { RULES_LINT, RULES_READY, RULES_RESULT, type RulesLintMessage } from '../../src/protocol';
import { type LintSpecText, mountRulesRealm } from '../../src/realm/rules-realm';
import { readRulesResult } from '../../src/received-findings';

type MessageListener = (event: { source: unknown; data: unknown }) => void;

let toParent: unknown[];
let listeners: MessageListener[];
let parentWindow: { postMessage: (message: unknown, target: string) => void };

const FINDING: RuleFinding = {
  rule: 'info-contact',
  grade: 'warning',
  message: 'Info object must have "contact" object.',
  span: { start: { line: 1, character: 0 }, end: { line: 3, character: 16 } },
};

function lint(runId: string, text = 'openapi: 3.1.0\n'): RulesLintMessage {
  return { type: RULES_LINT, runId, format: 'openapi', text };
}

function deliver(source: unknown, data: unknown): void {
  for (const listener of listeners) listener({ source, data });
}

function results(): unknown[] {
  return toParent.filter((message) => message !== null && typeof message === 'object' && 'runId' in message);
}

async function answered(count: number): Promise<void> {
  await vi.waitFor(() => {
    expect(results()).toHaveLength(count);
  });
}

beforeEach(() => {
  toParent = [];
  listeners = [];
  parentWindow = { postMessage: (message) => toParent.push(message) };
  vi.stubGlobal('window', {
    parent: parentWindow,
    addEventListener: (type: string, listener: MessageListener) => {
      if (type === 'message') listeners.push(listener);
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('mountRulesRealm', () => {
  it('says it listens once it does, with no engine loaded', () => {
    const loadEngine = vi.fn(async (): Promise<LintSpecText> => async () => []);
    mountRulesRealm(loadEngine);
    expect(listeners).toHaveLength(1);
    expect(toParent).toEqual([{ type: RULES_READY }]);
    expect(loadEngine).not.toHaveBeenCalled();
  });

  it("checks its parent's text and answers under the run's name", async () => {
    const seen: Array<[string, string]> = [];
    mountRulesRealm(async () => async (text, format) => {
      seen.push([text, format]);
      return [FINDING];
    });
    deliver(parentWindow, { type: RULES_LINT, runId: 'run-7', format: 'asyncapi', text: 'asyncapi: 3.0.0\n' });
    await answered(1);
    expect(seen).toEqual([['asyncapi: 3.0.0\n', 'asyncapi']]);
    expect(results()).toEqual([{ type: RULES_RESULT, runId: 'run-7', ok: true, findings: [FINDING] }]);
  });

  it('takes a text from no other window, and nothing that is not a text to check', async () => {
    const lintText = vi.fn(async () => []);
    mountRulesRealm(async () => lintText);
    deliver({ postMessage: () => {} }, lint('from-a-frame-beside'));
    deliver(null, lint('from-nobody'));
    deliver(parentWindow, { type: RULES_LINT, runId: 'no-text', format: 'openapi' });
    deliver(parentWindow, { type: RULES_LINT, runId: 'no-rules', format: 'graphql', text: 'type Query' });
    deliver(parentWindow, 'spec-rules.lint');
    deliver(parentWindow, lint('run-1'));
    await answered(1);
    expect(lintText).toHaveBeenCalledTimes(1);
    expect(results()).toEqual([{ type: RULES_RESULT, runId: 'run-1', ok: true, findings: [] }]);
  });

  it('loads the engine on the first text and once', async () => {
    const loadEngine = vi.fn(async (): Promise<LintSpecText> => async () => []);
    mountRulesRealm(loadEngine);
    deliver(parentWindow, lint('run-1'));
    deliver(parentWindow, lint('run-2'));
    await answered(2);
    expect(loadEngine).toHaveBeenCalledTimes(1);
  });

  it('answers an engine that does not load as that text’s failure, and tries again with the next', async () => {
    const loadEngine = vi
      .fn<() => Promise<LintSpecText>>()
      .mockRejectedValueOnce(new Error('Refused to evaluate a string as JavaScript'))
      .mockResolvedValue(async () => [FINDING]);
    mountRulesRealm(loadEngine);
    deliver(parentWindow, lint('run-1'));
    deliver(parentWindow, lint('run-2'));
    await answered(2);
    expect(results()).toEqual([
      { type: RULES_RESULT, runId: 'run-1', ok: false, error: 'Refused to evaluate a string as JavaScript' },
      { type: RULES_RESULT, runId: 'run-2', ok: true, findings: [FINDING] },
    ]);
  });

  it('answers a check that throws as that text’s failure and goes on', async () => {
    mountRulesRealm(async () => async (text) => {
      if (text === 'bad') throw new Error('the rules stopped');
      return [];
    });
    deliver(parentWindow, lint('run-1', 'bad'));
    deliver(parentWindow, lint('run-2', 'good'));
    await answered(2);
    expect(results()).toEqual([
      { type: RULES_RESULT, runId: 'run-1', ok: false, error: 'the rules stopped' },
      { type: RULES_RESULT, runId: 'run-2', ok: true, findings: [] },
    ]);
  });

  it('answers texts one at a time, in the order they came', async () => {
    const release: Array<() => void> = [];
    const started: string[] = [];
    mountRulesRealm(async () => (text) => {
      started.push(text);
      return new Promise<RuleFinding[]>((resolve) => {
        release.push(() => resolve([]));
      });
    });
    deliver(parentWindow, lint('run-1', 'first'));
    deliver(parentWindow, lint('run-2', 'second'));
    await vi.waitFor(() => {
      expect(started).toEqual(['first']);
    });
    release[0]();
    await vi.waitFor(() => {
      expect(started).toEqual(['first', 'second']);
    });
    release[1]();
    await answered(2);
    expect(results().map((result) => readRulesResult(result)?.runId)).toEqual(['run-1', 'run-2']);
  });

  it('runs the built-in rules when it is handed no engine', async () => {
    mountRulesRealm();
    deliver(parentWindow, lint('run-1', 'openapi: 3.1.0\ninfo:\n  title: Notes API\n  version: 1.0.0\npaths: {}\n'));
    await vi.waitFor(
      () => {
        expect(results()).toHaveLength(1);
      },
      { timeout: 15_000 },
    );
    const outcome = readRulesResult(results()[0])?.outcome;
    expect(outcome?.ok).toBe(true);
    const rules = outcome?.ok ? outcome.findings.map((finding) => finding.rule) : [];
    expect(rules).toContain('info-contact');
  }, 20_000);

  it('answers a text whose aliases unfold past the bound as that text’s failure, and checks the next', async () => {
    const parts = Array.from({ length: 12 }, (_, level) => {
      const inner = level === 0 ? Array(6).fill('x') : Array(6).fill(`*l${level - 1}`);
      return `  l${level}: &l${level} [${inner.join(', ')}]`;
    });
    const head = 'openapi: 3.1.0\ninfo:\n  title: Notes API\n  version: 1.0.0\npaths: {}\n';
    mountRulesRealm();
    deliver(parentWindow, lint('run-1', `${head}x-notes:\n${parts.join('\n')}\n`));
    deliver(parentWindow, lint('run-2', head));
    await vi.waitFor(
      () => {
        expect(results()).toHaveLength(2);
      },
      { timeout: 15_000 },
    );
    expect(readRulesResult(results()[0])?.outcome).toEqual({ ok: false, error: SPEC_UNFOLDS_TOO_FAR_MESSAGE });
    expect(readRulesResult(results()[1])?.outcome.ok).toBe(true);
  }, 20_000);
});
