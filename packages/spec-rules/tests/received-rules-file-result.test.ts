/**
 * The room's answer to an ask about the rules file alone, read as a
 * stranger's text: how the file stands or one plain sentence of
 * failure, a value of another shape no result at all — a text's result
 * and a standing that says no rules file was given among them — and a
 * refused file's refusals bounded as a check's are.
 */

import { describe, expect, it } from 'vitest';
import { RULES_FILE_ASK, RULES_FILE_RESULT, RULES_RESULT, readRulesFileAskMessage } from '../src/protocol';
import { MAX_MESSAGE_LENGTH } from '../src/received-findings';
import { MAX_RECEIVED_REFUSALS } from '../src/received-rules-file';
import { readRulesFileResult } from '../src/received-rules-file-result';
import type { RulesFileRefusal } from '../src/rules-file-refusal';

const refusal: RulesFileRefusal = { reason: 'unknown-function', about: 'checkOwner', line: 9 };

function result(rulesFile: unknown): Record<string, unknown> {
  return { type: RULES_FILE_RESULT, runId: 'run-1', ok: true, rulesFile };
}

describe('readRulesFileResult', () => {
  it('reads that the rules file reads', () => {
    expect(readRulesFileResult(result({ kind: 'read' }))).toEqual({
      runId: 'run-1',
      outcome: { ok: true, rulesFile: { kind: 'read' } },
    });
  });

  it('reads a refused file with its refusals', () => {
    const whole: RulesFileRefusal = { reason: 'too-large', about: null, line: null };
    expect(readRulesFileResult(result({ kind: 'refused', refusals: [whole, refusal] }))?.outcome).toEqual({
      ok: true,
      rulesFile: { kind: 'refused', refusals: [whole, refusal] },
    });
  });

  it('reads a result of failure as one plain sentence', () => {
    const read = readRulesFileResult({
      type: RULES_FILE_RESULT,
      runId: 'run-1',
      ok: false,
      error: `the reading\u001b[31m stopped${'!'.repeat(5000)}`,
    });
    if (read === null || read.outcome.ok) throw new Error('no failure read');
    expect(read.outcome.error.startsWith('the reading[31m stopped!')).toBe(true);
    expect(read.outcome.error.length).toBeLessThanOrEqual(MAX_MESSAGE_LENGTH);
  });

  it.each([
    ['nothing', null],
    ['a string', 'spec-rules.rules-file-result'],
    ["a text's result", { type: RULES_RESULT, runId: 'run-1', ok: true, findings: [], rulesFile: { kind: 'read' } }],
    ['a result with no run', { type: RULES_FILE_RESULT, ok: true, rulesFile: { kind: 'read' } }],
    ['a run name longer than any the page gives', { ...result({ kind: 'read' }), runId: 'r'.repeat(65) }],
    ['a result with no word of the rules file', { type: RULES_FILE_RESULT, runId: 'run-1', ok: true }],
    ['a standing that says no rules file was given', result({ kind: 'none' })],
    ['a standing of its own', result({ kind: 'trusted' })],
    ['a reason that is none of the list', result({ kind: 'refused', refusals: [{ ...refusal, reason: 'because' }] })],
    ['a failure with no sentence', { type: RULES_FILE_RESULT, runId: 'run-1', ok: false }],
  ])('takes %s for no result', (_name, data) => {
    expect(readRulesFileResult(data)).toBeNull();
  });

  it('keeps only what a result is made of', () => {
    const read = readRulesFileResult({
      ...result({ kind: 'refused', refusals: [{ ...refusal, html: '<img src=x>' }] }),
      findings: [{ rule: 'made-up' }],
    });
    expect(read).toEqual({
      runId: 'run-1',
      outcome: { ok: true, rulesFile: { kind: 'refused', refusals: [refusal] } },
    });
  });

  it('keeps the first refusals a page holds', () => {
    const many = Array.from({ length: MAX_RECEIVED_REFUSALS + 25 }, (_, line) => ({ ...refusal, line }));
    const read = readRulesFileResult(result({ kind: 'refused', refusals: many }));
    if (read === null || !read.outcome.ok || read.outcome.rulesFile.kind !== 'refused') {
      throw new Error('no refused file read');
    }
    expect(read.outcome.rulesFile.refusals).toHaveLength(MAX_RECEIVED_REFUSALS);
  });
});

describe('readRulesFileAskMessage', () => {
  it('reads a rules file to be read by itself', () => {
    const message = { type: RULES_FILE_ASK, runId: 'run-1', rules: 'extends: spectral:oas\n' };
    expect(readRulesFileAskMessage(message)).toEqual(message);
    expect(readRulesFileAskMessage({ ...message, rules: '' })).toEqual({ ...message, rules: '' });
  });

  it.each([
    ['another message', { type: 'script.execute', request: { executionId: 'exec-1', source: '1;' } }],
    ['a text to check', { type: 'spec-rules.lint', runId: 'run-1', format: 'openapi', text: '', rules: 'rules: {}\n' }],
    ['an ask with no rules file', { type: RULES_FILE_ASK, runId: 'run-1' }],
    ['a workspace that has none', { type: RULES_FILE_ASK, runId: 'run-1', rules: null }],
    ['a rules file that is no text', { type: RULES_FILE_ASK, runId: 'run-1', rules: { extends: 'spectral:oas' } }],
    ['an ask with no run', { type: RULES_FILE_ASK, rules: 'rules: {}\n' }],
  ])('takes %s for no rules file to read', (_name, data) => {
    expect(readRulesFileAskMessage(data)).toBeNull();
  });
});
