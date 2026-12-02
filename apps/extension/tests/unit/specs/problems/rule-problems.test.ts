/**
 * The rules' findings as problems — a finding's line and character
 * become a place in the text that was checked, its rule's name the
 * problem's source and its grade the severity; a spot past the end of
 * its line or of the text is held to the end; rows come out top to
 * bottom with a finding of the whole document first. Only an OpenAPI
 * or AsyncAPI text has rules.
 */

import type { RuleFinding } from '@openheaders/spec-rules/finding';
import { ruledFormatOf, ruleProblems } from '@openheaders/ui/workbench/components/specs/problems/rule-problems';
import { specProblemRule } from '@openheaders/ui/workbench/components/specs/problems/spec-problem';
import { describe, expect, it } from 'vitest';

const TEXT = 'openapi: 3.1.0\ninfo:\n  title: Notes API\npaths: {}\n';

function finding(overrides: Partial<RuleFinding> = {}): RuleFinding {
  return {
    rule: 'info-contact',
    grade: 'warning',
    message: 'Info object must have "contact" object.',
    span: { start: { line: 1, character: 0 }, end: { line: 2, character: 18 } },
    ...overrides,
  };
}

describe('ruledFormatOf', () => {
  it('names the rules of an OpenAPI or AsyncAPI spec and none for the other formats', () => {
    expect(ruledFormatOf('openapi-3.0')).toBe('openapi');
    expect(ruledFormatOf('openapi-3.1')).toBe('openapi');
    expect(ruledFormatOf('asyncapi')).toBe('asyncapi');
    expect(ruledFormatOf('protobuf')).toBeNull();
    expect(ruledFormatOf('graphql')).toBeNull();
  });
});

describe('ruleProblems', () => {
  it('places a finding in the text it was found in, under its rule and its grade', () => {
    const [problem] = ruleProblems(TEXT, [finding()]);
    expect(problem).toEqual({
      severity: 'warning',
      source: { rule: 'info-contact' },
      message: 'Info object must have "contact" object.',
      place: { start: 15, end: 39, line: 2 },
    });
    expect(TEXT.slice(15, 39)).toBe('info:\n  title: Notes API');
    expect(specProblemRule(problem)).toBe('info-contact');
  });

  it('keeps each of the four grades', () => {
    const grades = (['error', 'warning', 'information', 'hint'] as const).map((grade) => finding({ grade }));
    expect(ruleProblems(TEXT, grades).map((problem) => problem.severity)).toEqual([
      'error',
      'warning',
      'information',
      'hint',
    ]);
  });

  it('gives no place to a finding of the whole document', () => {
    const [problem] = ruleProblems(TEXT, [finding({ rule: 'oas3-schema', span: null })]);
    expect(problem.place).toBeNull();
    expect(specProblemRule(problem)).toBe('oas3-schema');
  });

  it('holds a spot past the end of its line to the end of that line', () => {
    const [problem] = ruleProblems(TEXT, [
      finding({ span: { start: { line: 1, character: 2 }, end: { line: 1, character: 400 } } }),
    ]);
    expect(problem.place).toEqual({ start: 17, end: 20, line: 2 });
    expect(TEXT.slice(17, 20)).toBe('fo:');
  });

  it('holds a spot past the end of the text to the end of the text', () => {
    const [problem] = ruleProblems(TEXT, [
      finding({ span: { start: { line: 90, character: 4 }, end: { line: 95, character: 0 } } }),
    ]);
    expect(problem.place).toEqual({ start: TEXT.length, end: TEXT.length, line: 5 });
  });

  it('never ends a place before it starts', () => {
    const [problem] = ruleProblems(TEXT, [
      finding({ span: { start: { line: 2, character: 2 }, end: { line: 0, character: 3 } } }),
    ]);
    expect(problem.place).toEqual({ start: 23, end: 23, line: 3 });
  });

  it('lists a finding of the whole document first, then the others top to bottom', () => {
    const problems = ruleProblems(TEXT, [
      finding({ rule: 'third', span: { start: { line: 3, character: 0 }, end: { line: 3, character: 5 } } }),
      finding({ rule: 'second', span: { start: { line: 0, character: 0 }, end: { line: 0, character: 7 } } }),
      finding({ rule: 'first', span: null }),
    ]);
    expect(problems.map(specProblemRule)).toEqual(['first', 'second', 'third']);
  });

  it('reads a text with no line break as one line', () => {
    const [problem] = ruleProblems('{"openapi":"3.1.0"}', [
      finding({ span: { start: { line: 0, character: 1 }, end: { line: 0, character: 10 } } }),
    ]);
    expect(problem.place).toEqual({ start: 1, end: 10, line: 1 });
  });
});
