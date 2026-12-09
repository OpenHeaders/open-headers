/**
 * The rules' room as a process — it reads the one ask on its input,
 * however it came in pieces, checks a text with the rules text beside
 * it or reads the rules file by itself, and writes one result under
 * that run's name; an engine that does not load and a check that throws
 * are that ask's failure; an input that is no ask is answered with
 * nothing and loads no engine. The streams are in-memory ones: the real
 * process is the client's suite.
 */

import { PassThrough, Readable } from 'node:stream';
import { text as textOf } from 'node:stream/consumers';
import { describe, expect, it, vi } from 'vitest';
import type { SpecLint } from '../../src/engine/lint';
import type { RuleFinding } from '../../src/finding';
import { answerOneAsk } from '../../src/node/rules-process-room';
import { RULES_FILE_ASK, RULES_FILE_RESULT, RULES_LINT, RULES_RESULT } from '../../src/protocol';
import type { RulesEngine, RulesEngineLoader } from '../../src/realm/rules-realm';

const FINDING: RuleFinding = {
  rule: 'info-contact',
  grade: 'warning',
  message: 'Info object must have "contact" object.',
  span: { start: { line: 1, character: 0 }, end: { line: 3, character: 16 } },
};

function found(findings: RuleFinding[] = []): SpecLint {
  return { findings, rulesFile: { kind: 'none' } };
}

function engineWith(
  lintSpecText: RulesEngine['lintSpecText'] = async () => found(),
  rulesFileStanding: RulesEngine['rulesFileStanding'] = () => ({ kind: 'read' }),
): RulesEngine {
  return { lintSpecText, rulesFileStanding };
}

/** What the room wrote for the input it was handed in these pieces; `null` when it wrote nothing. */
async function said(loadEngine: RulesEngineLoader, ...pieces: Buffer[]): Promise<unknown> {
  const output = new PassThrough();
  const written = textOf(output);
  await answerOneAsk(loadEngine, Readable.from(pieces), output);
  output.end();
  const text = await written;
  return text === '' ? null : JSON.parse(text);
}

function asJson(value: unknown): Buffer {
  return Buffer.from(JSON.stringify(value), 'utf8');
}

describe('answerOneAsk', () => {
  it("checks the text on its input with the rules text beside it and writes the result under the run's name", async () => {
    const seen: Array<[string, string, string | null]> = [];
    const loadEngine = async () =>
      engineWith(async (text, format, rules) => {
        seen.push([text, format, rules]);
        return { findings: [FINDING], rulesFile: { kind: 'read' } };
      });
    const ask = {
      type: RULES_LINT,
      runId: 'run-7',
      format: 'asyncapi',
      text: 'asyncapi: 3.0.0\n',
      rules: 'extends: spectral:asyncapi\n',
    };
    expect(await said(loadEngine, asJson(ask))).toEqual({
      type: RULES_RESULT,
      runId: 'run-7',
      ok: true,
      findings: [FINDING],
      rulesFile: { kind: 'read' },
    });
    expect(seen).toEqual([['asyncapi: 3.0.0\n', 'asyncapi', 'extends: spectral:asyncapi\n']]);
  });

  it('reads a rules file by itself, and checks no text', async () => {
    const lintText = vi.fn(async () => found());
    const loadEngine = async () =>
      engineWith(lintText, () => ({
        kind: 'refused',
        refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 5 }],
      }));
    expect(await said(loadEngine, asJson({ type: RULES_FILE_ASK, runId: 'run-3', rules: 'rules: {}\n' }))).toEqual({
      type: RULES_FILE_RESULT,
      runId: 'run-3',
      ok: true,
      rulesFile: { kind: 'refused', refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 5 }] },
    });
    expect(lintText).not.toHaveBeenCalled();
  });

  it('takes an ask that came in pieces, a character cut between two of them', async () => {
    const seen: string[] = [];
    const loadEngine = async () =>
      engineWith(async (text) => {
        seen.push(text);
        return found();
      });
    const whole = asJson({
      type: RULES_LINT,
      runId: 'run-1',
      format: 'openapi',
      text: 'title: Café ☕\n',
      rules: null,
    });
    const cut = whole.indexOf(Buffer.from('☕', 'utf8')) + 1;
    await said(loadEngine, whole.subarray(0, 9), whole.subarray(9, cut), whole.subarray(cut));
    expect(seen).toEqual(['title: Café ☕\n']);
  });

  it("answers an engine that does not load as that ask's failure", async () => {
    const loadEngine = async (): Promise<RulesEngine> => {
      throw new Error('Cannot find the engine');
    };
    const text = { type: RULES_LINT, runId: 'run-1', format: 'openapi', text: 'openapi: 3.1.0\n', rules: null };
    expect(await said(loadEngine, asJson(text))).toEqual({
      type: RULES_RESULT,
      runId: 'run-1',
      ok: false,
      error: 'Cannot find the engine',
    });
    expect(await said(loadEngine, asJson({ type: RULES_FILE_ASK, runId: 'run-2', rules: 'rules: {}\n' }))).toEqual({
      type: RULES_FILE_RESULT,
      runId: 'run-2',
      ok: false,
      error: 'Cannot find the engine',
    });
  });

  it("answers a check that throws, and a reading that throws, as that ask's failure", async () => {
    const loadEngine = async () =>
      engineWith(
        async () => {
          throw new Error('the rules stopped');
        },
        () => {
          throw new Error('the reading stopped');
        },
      );
    const text = { type: RULES_LINT, runId: 'run-1', format: 'openapi', text: 'openapi: 3.1.0\n', rules: null };
    expect(await said(loadEngine, asJson(text))).toEqual({
      type: RULES_RESULT,
      runId: 'run-1',
      ok: false,
      error: 'the rules stopped',
    });
    expect(await said(loadEngine, asJson({ type: RULES_FILE_ASK, runId: 'run-2', rules: 'rules: {}\n' }))).toEqual({
      type: RULES_FILE_RESULT,
      runId: 'run-2',
      ok: false,
      error: 'the reading stopped',
    });
  });

  it('answers an input that is no ask with nothing, and loads no engine for it', async () => {
    const loadEngine = vi.fn(async () => engineWith());
    expect(await said(loadEngine)).toBeNull();
    expect(await said(loadEngine, Buffer.from('not a message', 'utf8'))).toBeNull();
    expect(await said(loadEngine, asJson('spec-rules.lint'))).toBeNull();
    expect(await said(loadEngine, asJson({ type: RULES_LINT, runId: 'no-text', format: 'openapi' }))).toBeNull();
    expect(
      await said(
        loadEngine,
        asJson({ type: RULES_LINT, runId: 'no-rules', format: 'graphql', text: 'x', rules: null }),
      ),
    ).toBeNull();
    expect(
      await said(loadEngine, asJson({ type: RULES_FILE_ASK, runId: 'a-workspace-with-none', rules: null })),
    ).toBeNull();
    expect(loadEngine).not.toHaveBeenCalled();
  });
});
