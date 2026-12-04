/**
 * A spec's text checked as its tab checks it: the app's own readers
 * first; the rules asked only of a text that reads and of a format that
 * has rules; the problems in the tab's order, without the spots a
 * generated collection would not keep; and how the rules stand said
 * beside what the readers found — not asked, answered, or ended with no
 * answer.
 */

import type { RuleFinding } from '@openheaders/spec-rules/finding';
import type { RulesProcessCheckOutcome } from '@openheaders/spec-rules/node/rules-process-client';
import { describe, expect, it, vi } from 'vitest';
import { checkSpecText, type RulesAsk, rulesBroughtNoAnswer } from '../../../src/spec-lint/check';

const NOTES = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
paths:
  /notes:
    get:
      responses:
        '200':
          description: The notes
`;

const NO_PATHS = 'openapi: 3.1.0\ninfo:\n  title: Notes API\n  version: 1.0.0\npaths: {}\n';

const OLD_EVENTS = 'asyncapi: 1.2.0\ninfo:\n  title: Notes events\n  version: 1.0.0\n';

const NO_CONTACT: RuleFinding = {
  rule: 'info-contact',
  grade: 'warning',
  message: 'Info object must have "contact" object.',
  span: { start: { line: 1, character: 5 }, end: { line: 3, character: 16 } },
};

const NO_SERVERS: RuleFinding = {
  rule: 'oas3-api-servers',
  grade: 'warning',
  message: 'OpenAPI "servers" must be present and non-empty array.',
  span: null,
};

const BAD_EXAMPLE: RuleFinding = {
  rule: 'oas3-valid-media-example',
  grade: 'error',
  message: '"id" property type must be string',
  span: { start: { line: 9, character: 10 }, end: { line: 9, character: 12 } },
};

function answering(outcome: RulesProcessCheckOutcome) {
  return vi.fn<RulesAsk>(async () => outcome);
}

function found(findings: RuleFinding[]): RulesProcessCheckOutcome {
  return { kind: 'findings', findings, leftOut: 0, rulesFile: { kind: 'none' } };
}

describe('checkSpecText', () => {
  it('asks the rules of a text that reads, with the text and the rules its format has', async () => {
    const askRules = answering(found([]));
    expect(await checkSpecText(NOTES, 'openapi-3.1', askRules)).toEqual({ problems: [], rules: { kind: 'ran' } });
    expect(askRules).toHaveBeenCalledExactlyOnceWith(NOTES, 'openapi');

    const askOfEvents = answering(found([]));
    await checkSpecText(OLD_EVENTS, 'asyncapi', askOfEvents);
    expect(askOfEvents).toHaveBeenCalledExactlyOnceWith(OLD_EVENTS, 'asyncapi');
  });

  it("lists the rules' findings as problems, the whole document's first and the rest by place", async () => {
    const { problems } = await checkSpecText(
      NOTES,
      'openapi-3.1',
      answering(found([BAD_EXAMPLE, NO_CONTACT, NO_SERVERS])),
    );
    expect(problems.map((problem) => [problem.severity, problem.source, problem.place?.line ?? null])).toEqual([
      ['warning', { rule: 'oas3-api-servers' }, null],
      ['warning', { rule: 'info-contact' }, 2],
      ['error', { rule: 'oas3-valid-media-example' }, 10],
    ]);
  });

  it('does not ask the rules of a text its reader stopped on, and lists what the reader said', async () => {
    const askRules = answering(found([NO_CONTACT]));
    const stopped = await checkSpecText('openapi: 3.1.0\ninfo:\n  title: "Notes\n', 'openapi-3.1', askRules);
    expect(stopped.rules).toEqual({ kind: 'not-asked' });
    expect(stopped.problems).toEqual([expect.objectContaining({ severity: 'error', source: 'text' })]);

    const swagger = await checkSpecText('swagger: "2.0"\npaths: {}\n', 'openapi-3.1', askRules);
    expect(swagger.rules).toEqual({ kind: 'not-asked' });
    expect(swagger.problems).toEqual([expect.objectContaining({ severity: 'error', source: 'document', place: null })]);
    expect(askRules).not.toHaveBeenCalled();
  });

  it('does not ask the rules of a format that has none', async () => {
    const askRules = answering(found([NO_CONTACT]));
    expect(await checkSpecText('syntax = "proto3";\n', 'protobuf', askRules)).toEqual({
      problems: [],
      rules: { kind: 'not-asked' },
    });
    expect(askRules).not.toHaveBeenCalled();
  });

  it('leaves what a generated collection would not keep out of a check the rules ran', async () => {
    const { problems } = await checkSpecText(NO_PATHS, 'openapi-3.1', answering(found([NO_CONTACT])));
    expect(problems.map((problem) => problem.source)).toEqual([{ rule: 'info-contact' }]);
  });

  it("keeps what the readers found of a document that reads, before the rules' findings", async () => {
    const { problems } = await checkSpecText(OLD_EVENTS, 'asyncapi', answering(found([NO_CONTACT])));
    expect(problems.map((problem) => problem.source)).toEqual(['document', { rule: 'info-contact' }]);
    expect(problems[0]).toMatchObject({ severity: 'warning', place: null });
  });

  it("says how the rules ended where they brought no answer, beside the readers' problems", async () => {
    expect(await checkSpecText(OLD_EVENTS, 'asyncapi', answering({ kind: 'gave-up' }))).toEqual({
      problems: [expect.objectContaining({ source: 'document' })],
      rules: { kind: 'gave-up' },
    });
    expect(
      await checkSpecText(NO_PATHS, 'openapi-3.1', answering({ kind: 'failed', error: 'The check was stopped.' })),
    ).toEqual({ problems: [], rules: { kind: 'failed', error: 'The check was stopped.' } });
  });

  it('tells rules that brought no answer from rules that answered and rules that were not asked', () => {
    expect(rulesBroughtNoAnswer({ kind: 'gave-up' })).toBe(true);
    expect(rulesBroughtNoAnswer({ kind: 'failed', error: 'The check was stopped.' })).toBe(true);
    expect(rulesBroughtNoAnswer({ kind: 'ran' })).toBe(false);
    expect(rulesBroughtNoAnswer({ kind: 'not-asked' })).toBe(false);
  });
});
