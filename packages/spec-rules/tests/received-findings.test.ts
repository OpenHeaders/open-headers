/**
 * What comes up from the rules' room is read as a stranger's text: a
 * value of another shape is no result, a result is bounded before a
 * page holds it, and nothing a surface would act on survives in a
 * sentence. A result of findings says how the check stood to the
 * workspace's rules file, or it is no result.
 */

import { describe, expect, it } from 'vitest';
import type { RuleFinding } from '../src/finding';
import { RULES_LINT, RULES_RESULT, readLintMessage } from '../src/protocol';
import { MAX_FINDINGS, MAX_MESSAGE_LENGTH, MAX_RULE_LENGTH, readRulesResult } from '../src/received-findings';

const finding: RuleFinding = {
  rule: 'operation-operationId',
  grade: 'warning',
  message: 'Operation must have "operationId".',
  span: { start: { line: 8, character: 4 }, end: { line: 8, character: 7 } },
};

function result(findings: unknown): Record<string, unknown> {
  return { type: RULES_RESULT, runId: 'run-1', ok: true, findings, rulesFile: { kind: 'none' } };
}

describe('readRulesResult', () => {
  it('reads a result of findings', () => {
    expect(readRulesResult(result([finding, { ...finding, span: null }]))).toEqual({
      runId: 'run-1',
      outcome: { ok: true, findings: [finding, { ...finding, span: null }], leftOut: 0, rulesFile: { kind: 'none' } },
    });
  });

  it('reads how the check stood to the rules file beside the findings', () => {
    const refused = { kind: 'refused', refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 9 }] };
    expect(readRulesResult({ ...result([finding]), rulesFile: refused })?.outcome).toEqual({
      ok: true,
      findings: [finding],
      leftOut: 0,
      rulesFile: refused,
    });
  });

  it('reads a result of failure as one plain sentence', () => {
    expect(
      readRulesResult({ type: RULES_RESULT, runId: 'run-1', ok: false, error: 'the rules\u001b[31m stopped' }),
    ).toEqual({ runId: 'run-1', outcome: { ok: false, error: 'the rules[31m stopped' } });
  });

  it.each([
    ['nothing', null],
    ['a string', 'spec-rules.result'],
    ['another message', { type: 'script.result', result: { executionId: 'exec-1' } }],
    ['a result with no run', { type: RULES_RESULT, ok: true, findings: [], rulesFile: { kind: 'none' } }],
    ['findings with no word of the rules file', { type: RULES_RESULT, runId: 'run-1', ok: true, findings: [] }],
    ['a rules file standing of its own', { ...result([]), rulesFile: { kind: 'trusted' } }],
    ['a run name longer than any the page gives', { ...result([]), runId: 'r'.repeat(65) }],
    ['findings that are no list', result({ length: 1 })],
    ['a finding with a grade of its own', result([{ ...finding, grade: 'fatal' }])],
    ['a finding with no sentence', result([{ ...finding, message: undefined }])],
    [
      'a place before the text',
      result([{ ...finding, span: { start: { line: -1, character: 0 }, end: finding.span?.end } }]),
    ],
    [
      'a place that is no whole number',
      result([{ ...finding, span: { start: { line: 1.5, character: 0 }, end: finding.span?.end } }]),
    ],
  ])('takes %s for no result', (_name, data) => {
    expect(readRulesResult(data)).toBeNull();
  });

  it('keeps only what a finding is made of', () => {
    const read = readRulesResult(result([{ ...finding, html: '<img src=x>', onclick: 'alert(1)' }]));
    expect(read?.outcome).toEqual({ ok: true, findings: [finding], leftOut: 0, rulesFile: { kind: 'none' } });
  });

  it('cuts a sentence and a rule name to their bounds and drops control characters', () => {
    const read = readRulesResult(
      result([{ ...finding, rule: `r\u0007${'x'.repeat(500)}`, message: `::add-mask::\u001b[2J${'m'.repeat(5000)}` }]),
    );
    if (read === null || !read.outcome.ok) throw new Error('no result read');
    const [cut] = read.outcome.findings;
    expect(cut.rule).toBe(`r${'x'.repeat(MAX_RULE_LENGTH - 2)}`);
    expect(cut.message.startsWith('::add-mask::[2Jmmm')).toBe(true);
    expect(cut.message.length).toBeLessThanOrEqual(MAX_MESSAGE_LENGTH);
  });

  it('keeps the first findings a page holds and counts the rest', () => {
    const many = Array.from({ length: MAX_FINDINGS + 25 }, () => finding);
    const read = readRulesResult(result(many));
    if (read === null || !read.outcome.ok) throw new Error('no result read');
    expect(read.outcome.findings).toHaveLength(MAX_FINDINGS);
    expect(read.outcome.leftOut).toBe(25);
  });

  it('keeps as many findings as its caller says, and every one for a caller with no bound', () => {
    const many = Array.from({ length: MAX_FINDINGS + 25 }, (_, at) => ({ ...finding, rule: `rule-${at}` }));
    const three = readRulesResult(result(many), 3);
    if (three === null || !three.outcome.ok) throw new Error('no result read');
    expect(three.outcome.findings.map(({ rule }) => rule)).toEqual(['rule-0', 'rule-1', 'rule-2']);
    expect(three.outcome.leftOut).toBe(MAX_FINDINGS + 22);

    const all = readRulesResult(result(many), Number.POSITIVE_INFINITY);
    if (all === null || !all.outcome.ok) throw new Error('no result read');
    expect(all.outcome.findings).toHaveLength(MAX_FINDINGS + 25);
    expect(all.outcome.leftOut).toBe(0);
  });
});

describe('readLintMessage', () => {
  it('reads a text to check, with the rules text beside it or none', () => {
    const message = { type: RULES_LINT, runId: 'run-1', format: 'openapi', text: 'openapi: 3.1.0', rules: null };
    expect(readLintMessage(message)).toEqual(message);
    const withRules = { ...message, rules: 'extends: spectral:oas\n' };
    expect(readLintMessage(withRules)).toEqual(withRules);
  });

  it.each([
    ['another message', { type: 'script.execute', request: { executionId: 'exec-1', source: '1;' } }],
    ['a format with no rules', { type: RULES_LINT, runId: 'run-1', format: 'protobuf', text: '', rules: null }],
    [
      'a text that is no text',
      { type: RULES_LINT, runId: 'run-1', format: 'openapi', text: ['openapi: 3.1.0'], rules: null },
    ],
    ['a text with no word of the rules file', { type: RULES_LINT, runId: 'run-1', format: 'openapi', text: '' }],
    [
      'a rules file that is no text',
      { type: RULES_LINT, runId: 'run-1', format: 'openapi', text: '', rules: { extends: 'spectral:oas' } },
    ],
  ])('takes %s for nothing to check', (_name, data) => {
    expect(readLintMessage(data)).toBeNull();
  });
});
