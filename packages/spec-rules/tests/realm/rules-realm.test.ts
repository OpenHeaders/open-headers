/**
 * The rules' room — it says it listens once it does, checks a text its
 * parent posts, with the rules text posted beside it, and answers under
 * that run's name with how the check stood to the rules file, takes a text from no
 * other window and nothing that is not a text to check, loads the
 * engine on the first text and once, answers a failure as that text's
 * failure and goes on, and answers texts in the order they came. With
 * the built-in engine a text whose aliases unfold past the bound is
 * that text's failure too. Asked about the rules file alone, it reads
 * that text and checks none: it answers how the file stands under a
 * result of its own, in the same turns as the texts. The page is a
 * minimal fake — the package runs no jsdom.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpecLint } from '../../src/engine/lint';
import { SPEC_UNFOLDS_TOO_FAR_MESSAGE } from '../../src/engine/spec-text-size';
import type { RuleFinding } from '../../src/finding';
import {
  RULES_FILE_ASK,
  RULES_FILE_RESULT,
  RULES_LINT,
  RULES_READY,
  RULES_RESULT,
  type RulesFileAskMessage,
  type RulesLintMessage,
} from '../../src/protocol';
import { mountRulesRealm, type RulesEngine } from '../../src/realm/rules-realm';
import { readRulesResult } from '../../src/received-findings';
import { readRulesFileResult } from '../../src/received-rules-file-result';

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

function lint(runId: string, text = 'openapi: 3.1.0\n', rules: string | null = null): RulesLintMessage {
  return { type: RULES_LINT, runId, format: 'openapi', text, rules };
}

/** What a check answers when no rules file came with the text. */
function found(findings: RuleFinding[] = []): SpecLint {
  return { findings, rulesFile: { kind: 'none' } };
}

function rulesFile(runId: string, rules = 'extends: spectral:oas\n'): RulesFileAskMessage {
  return { type: RULES_FILE_ASK, runId, rules };
}

/** An engine whose check is the case's own; a rules file asked about alone reads unless the case says how it stands. */
function engineWith(
  lintSpecText: RulesEngine['lintSpecText'] = async () => found(),
  rulesFileStanding: RulesEngine['rulesFileStanding'] = () => ({ kind: 'read' }),
): RulesEngine {
  return { lintSpecText, rulesFileStanding };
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
    const loadEngine = vi.fn(async () => engineWith());
    mountRulesRealm(loadEngine);
    expect(listeners).toHaveLength(1);
    expect(toParent).toEqual([{ type: RULES_READY }]);
    expect(loadEngine).not.toHaveBeenCalled();
  });

  it("checks its parent's text with the rules text beside it and answers under the run's name", async () => {
    const seen: Array<[string, string, string | null]> = [];
    mountRulesRealm(async () =>
      engineWith(async (text, format, rules) => {
        seen.push([text, format, rules]);
        return { findings: [FINDING], rulesFile: { kind: 'read' } };
      }),
    );
    deliver(parentWindow, {
      type: RULES_LINT,
      runId: 'run-7',
      format: 'asyncapi',
      text: 'asyncapi: 3.0.0\n',
      rules: 'extends: spectral:asyncapi\n',
    });
    await answered(1);
    expect(seen).toEqual([['asyncapi: 3.0.0\n', 'asyncapi', 'extends: spectral:asyncapi\n']]);
    expect(results()).toEqual([
      { type: RULES_RESULT, runId: 'run-7', ok: true, findings: [FINDING], rulesFile: { kind: 'read' } },
    ]);
  });

  it('takes a text from no other window, and nothing that is not a text to check', async () => {
    const lintText = vi.fn(async () => found());
    mountRulesRealm(async () => engineWith(lintText));
    deliver({ postMessage: () => {} }, lint('from-a-frame-beside'));
    deliver(null, lint('from-nobody'));
    deliver(parentWindow, { type: RULES_LINT, runId: 'no-text', format: 'openapi' });
    deliver(parentWindow, { type: RULES_LINT, runId: 'no-rules', format: 'graphql', text: 'type Query', rules: null });
    deliver(parentWindow, {
      type: RULES_LINT,
      runId: 'no-word-of-a-rules-file',
      format: 'openapi',
      text: 'openapi: 3.1.0\n',
    });
    deliver(parentWindow, 'spec-rules.lint');
    deliver(parentWindow, lint('run-1'));
    await answered(1);
    expect(lintText).toHaveBeenCalledTimes(1);
    expect(results()).toEqual([
      { type: RULES_RESULT, runId: 'run-1', ok: true, findings: [], rulesFile: { kind: 'none' } },
    ]);
  });

  it('loads the engine on the first text and once', async () => {
    const loadEngine = vi.fn(async () => engineWith());
    mountRulesRealm(loadEngine);
    deliver(parentWindow, lint('run-1'));
    deliver(parentWindow, lint('run-2'));
    await answered(2);
    expect(loadEngine).toHaveBeenCalledTimes(1);
  });

  it('answers an engine that does not load as that text’s failure, and tries again with the next', async () => {
    const loadEngine = vi
      .fn<() => Promise<RulesEngine>>()
      .mockRejectedValueOnce(new Error('Refused to evaluate a string as JavaScript'))
      .mockResolvedValue(engineWith(async () => found([FINDING])));
    mountRulesRealm(loadEngine);
    deliver(parentWindow, lint('run-1'));
    deliver(parentWindow, lint('run-2'));
    await answered(2);
    expect(results()).toEqual([
      { type: RULES_RESULT, runId: 'run-1', ok: false, error: 'Refused to evaluate a string as JavaScript' },
      { type: RULES_RESULT, runId: 'run-2', ok: true, findings: [FINDING], rulesFile: { kind: 'none' } },
    ]);
  });

  it('answers a check that throws as that text’s failure and goes on', async () => {
    mountRulesRealm(async () =>
      engineWith(async (text) => {
        if (text === 'bad') throw new Error('the rules stopped');
        return found();
      }),
    );
    deliver(parentWindow, lint('run-1', 'bad'));
    deliver(parentWindow, lint('run-2', 'good'));
    await answered(2);
    expect(results()).toEqual([
      { type: RULES_RESULT, runId: 'run-1', ok: false, error: 'the rules stopped' },
      { type: RULES_RESULT, runId: 'run-2', ok: true, findings: [], rulesFile: { kind: 'none' } },
    ]);
  });

  it('answers texts one at a time, in the order they came', async () => {
    const release: Array<() => void> = [];
    const started: string[] = [];
    mountRulesRealm(async () =>
      engineWith((text) => {
        started.push(text);
        return new Promise<SpecLint>((resolve) => {
          release.push(() => resolve(found()));
        });
      }),
    );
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

  it('checks a text against the rules file posted with it, and says a refused file beside the built-in findings', async () => {
    const text = 'openapi: 3.1.0\ninfo:\n  title: Notes API\n  version: 1.0.0\npaths: {}\n';
    const house =
      'rules:\n  house-owner:\n    given: $.info\n    then:\n      field: x-owner\n      function: truthy\n';
    mountRulesRealm();
    deliver(parentWindow, lint('run-1', text, house));
    deliver(parentWindow, lint('run-2', text, house.replace('truthy', 'checkOwner')));
    await vi.waitFor(
      () => {
        expect(results()).toHaveLength(2);
      },
      { timeout: 15_000 },
    );
    const [read, refused] = results().map((result) => readRulesResult(result)?.outcome);
    if (!read?.ok || !refused?.ok) throw new Error('a check failed');
    expect(read.rulesFile).toEqual({ kind: 'read' });
    expect(read.findings.map((finding) => finding.rule)).toEqual(['house-owner']);
    expect(refused.rulesFile).toEqual({
      kind: 'refused',
      refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 5 }],
    });
    expect(refused.findings.map((finding) => finding.rule)).toContain('info-contact');
  }, 20_000);
});

describe('mountRulesRealm — the rules file by itself', () => {
  const HOUSE_RULES =
    'rules:\n  house-owner:\n    given: $.info\n    then:\n      field: x-owner\n      function: truthy\n';

  it('says how a rules file stands under the run’s name, and checks no text', async () => {
    const lintText = vi.fn(async () => found());
    const read: string[] = [];
    mountRulesRealm(async () =>
      engineWith(lintText, (rules) => {
        read.push(rules);
        return { kind: 'refused', refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 5 }] };
      }),
    );
    deliver(parentWindow, rulesFile('run-3', HOUSE_RULES));
    await answered(1);
    expect(read).toEqual([HOUSE_RULES]);
    expect(lintText).not.toHaveBeenCalled();
    expect(results()).toEqual([
      {
        type: RULES_FILE_RESULT,
        runId: 'run-3',
        ok: true,
        rulesFile: { kind: 'refused', refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 5 }] },
      },
    ]);
  });

  it('takes a rules file from no other window, and nothing that is not one', async () => {
    const standing = vi.fn((): { kind: 'read' } => ({ kind: 'read' }));
    mountRulesRealm(async () => engineWith(undefined, standing));
    deliver({ postMessage: () => {} }, rulesFile('from-a-frame-beside'));
    deliver(parentWindow, { type: RULES_FILE_ASK, runId: 'no-rules-file' });
    deliver(parentWindow, { type: RULES_FILE_ASK, runId: 'a-workspace-with-none', rules: null });
    deliver(parentWindow, { type: RULES_FILE_ASK, rules: 'rules: {}\n' });
    deliver(parentWindow, 'spec-rules.rules-file');
    deliver(parentWindow, rulesFile('run-1'));
    await answered(1);
    expect(standing).toHaveBeenCalledTimes(1);
    expect(results()).toEqual([{ type: RULES_FILE_RESULT, runId: 'run-1', ok: true, rulesFile: { kind: 'read' } }]);
  });

  it('answers an engine that does not load, and a reading that throws, as that ask’s failure', async () => {
    const loadEngine = vi
      .fn<() => Promise<RulesEngine>>()
      .mockRejectedValueOnce(new Error('Refused to evaluate a string as JavaScript'))
      .mockResolvedValue(
        engineWith(undefined, (rules) => {
          if (rules === 'bad') throw new Error('the reading stopped');
          return { kind: 'read' };
        }),
      );
    mountRulesRealm(loadEngine);
    deliver(parentWindow, rulesFile('run-1'));
    deliver(parentWindow, rulesFile('run-2', 'bad'));
    deliver(parentWindow, rulesFile('run-3'));
    await answered(3);
    expect(results()).toEqual([
      { type: RULES_FILE_RESULT, runId: 'run-1', ok: false, error: 'Refused to evaluate a string as JavaScript' },
      { type: RULES_FILE_RESULT, runId: 'run-2', ok: false, error: 'the reading stopped' },
      { type: RULES_FILE_RESULT, runId: 'run-3', ok: true, rulesFile: { kind: 'read' } },
    ]);
  });

  it('takes its turn among the texts, in the order they came', async () => {
    const release: Array<() => void> = [];
    const order: string[] = [];
    mountRulesRealm(async () =>
      engineWith(
        (text) => {
          order.push(`text ${text}`);
          return new Promise<SpecLint>((resolve) => {
            release.push(() => resolve(found()));
          });
        },
        (rules) => {
          order.push(`rules file ${rules}`);
          return { kind: 'read' };
        },
      ),
    );
    deliver(parentWindow, lint('run-1', 'first'));
    deliver(parentWindow, rulesFile('run-2', 'second'));
    deliver(parentWindow, lint('run-3', 'third'));
    await vi.waitFor(() => {
      expect(order).toEqual(['text first']);
    });
    release[0]();
    await vi.waitFor(() => {
      expect(order).toEqual(['text first', 'rules file second', 'text third']);
    });
    release[1]();
    await answered(3);
    expect(results().map((result) => (readRulesResult(result) ?? readRulesFileResult(result))?.runId)).toEqual([
      'run-1',
      'run-2',
      'run-3',
    ]);
  });

  it('reads a rules file with the built-in engine as a check reads it, and says a refused one by its line', async () => {
    mountRulesRealm();
    deliver(parentWindow, rulesFile('run-1', HOUSE_RULES));
    deliver(parentWindow, rulesFile('run-2', HOUSE_RULES.replace('truthy', 'checkOwner')));
    await vi.waitFor(
      () => {
        expect(results()).toHaveLength(2);
      },
      { timeout: 15_000 },
    );
    expect(results().map((result) => readRulesFileResult(result)?.outcome)).toEqual([
      { ok: true, rulesFile: { kind: 'read' } },
      {
        ok: true,
        rulesFile: { kind: 'refused', refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 5 }] },
      },
    ]);
  }, 20_000);
});
