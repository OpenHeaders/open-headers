/**
 * A spec's text checked as its tab checks it: the app's own readers
 * first; the rules asked only of a text that reads and of a format that
 * has rules; the problems in the tab's order, without the spots a
 * generated collection would not keep; and how the rules stand said
 * beside what the readers found — not asked, answered, or ended with no
 * answer.
 *
 * Its rules file: the rules are asked with the file's text or with
 * none; how the check stood to the file comes back under the name a
 * report gives it — read, refused with the built-in findings listed, or
 * nothing said of it; and a word on a rules file that is not of this
 * ask is no answer.
 */

import type { RuleFinding } from '@openheaders/spec-rules/finding';
import type { RulesProcessCheckOutcome } from '@openheaders/spec-rules/node/rules-process-client';
import type { RulesFileRefusal, RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';
import { describe, expect, it, vi } from 'vitest';
import {
  checkSpecText,
  RULES_ANSWERED_ANOTHER_ASK,
  type RulesAsk,
  rulesBroughtNoAnswer,
} from '../../../src/spec-lint/check';
import type { CheckRulesFile } from '../../../src/spec-lint/rules-file';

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

const HOUSE_RULES: CheckRulesFile = { path: '../.spectral.yaml', text: 'extends: spectral:oas\n' };

const BANANA_KEY: RulesFileRefusal = { reason: 'unknown-key', about: 'banana', line: 1 };

function answering(outcome: RulesProcessCheckOutcome) {
  return vi.fn<RulesAsk>(async () => outcome);
}

function found(findings: RuleFinding[], rulesFile: RulesFileStanding = { kind: 'none' }): RulesProcessCheckOutcome {
  return { kind: 'findings', findings, leftOut: 0, rulesFile };
}

describe('checkSpecText', () => {
  it('asks the rules of a text that reads, with the text and the rules its format has', async () => {
    const askRules = answering(found([]));
    expect(await checkSpecText(NOTES, 'openapi-3.1', null, askRules)).toEqual({
      problems: [],
      rules: { kind: 'ran' },
      rulesFile: null,
    });
    expect(askRules).toHaveBeenCalledExactlyOnceWith(NOTES, 'openapi', null);

    const askOfEvents = answering(found([]));
    await checkSpecText(OLD_EVENTS, 'asyncapi', null, askOfEvents);
    expect(askOfEvents).toHaveBeenCalledExactlyOnceWith(OLD_EVENTS, 'asyncapi', null);
  });

  it("lists the rules' findings as problems, the whole document's first and the rest by place", async () => {
    const { problems } = await checkSpecText(
      NOTES,
      'openapi-3.1',
      null,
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
    const stopped = await checkSpecText('openapi: 3.1.0\ninfo:\n  title: "Notes\n', 'openapi-3.1', null, askRules);
    expect(stopped.rules).toEqual({ kind: 'not-asked' });
    expect(stopped.problems).toEqual([expect.objectContaining({ severity: 'error', source: 'text' })]);

    const swagger = await checkSpecText('swagger: "2.0"\npaths: {}\n', 'openapi-3.1', null, askRules);
    expect(swagger.rules).toEqual({ kind: 'not-asked' });
    expect(swagger.problems).toEqual([expect.objectContaining({ severity: 'error', source: 'document', place: null })]);
    expect(askRules).not.toHaveBeenCalled();
  });

  it('does not ask the rules of a format that has none', async () => {
    const askRules = answering(found([NO_CONTACT]));
    expect(await checkSpecText('syntax = "proto3";\n', 'protobuf', null, askRules)).toEqual({
      problems: [],
      rules: { kind: 'not-asked' },
      rulesFile: null,
    });
    expect(askRules).not.toHaveBeenCalled();
  });

  it('leaves what a generated collection would not keep out of a check the rules ran', async () => {
    const { problems } = await checkSpecText(NO_PATHS, 'openapi-3.1', null, answering(found([NO_CONTACT])));
    expect(problems.map((problem) => problem.source)).toEqual([{ rule: 'info-contact' }]);
  });

  it("keeps what the readers found of a document that reads, before the rules' findings", async () => {
    const { problems } = await checkSpecText(OLD_EVENTS, 'asyncapi', null, answering(found([NO_CONTACT])));
    expect(problems.map((problem) => problem.source)).toEqual(['document', { rule: 'info-contact' }]);
    expect(problems[0]).toMatchObject({ severity: 'warning', place: null });
  });

  it("says how the rules ended where they brought no answer, beside the readers' problems", async () => {
    expect(await checkSpecText(OLD_EVENTS, 'asyncapi', null, answering({ kind: 'gave-up' }))).toEqual({
      problems: [expect.objectContaining({ source: 'document' })],
      rules: { kind: 'gave-up' },
      rulesFile: null,
    });
    expect(
      await checkSpecText(
        NO_PATHS,
        'openapi-3.1',
        null,
        answering({ kind: 'failed', error: 'The check was stopped.' }),
      ),
    ).toEqual({ problems: [], rules: { kind: 'failed', error: 'The check was stopped.' }, rulesFile: null });
  });

  it('tells rules that brought no answer from rules that answered and rules that were not asked', () => {
    expect(rulesBroughtNoAnswer({ kind: 'gave-up' })).toBe(true);
    expect(rulesBroughtNoAnswer({ kind: 'failed', error: 'The check was stopped.' })).toBe(true);
    expect(rulesBroughtNoAnswer({ kind: 'ran' })).toBe(false);
    expect(rulesBroughtNoAnswer({ kind: 'not-asked' })).toBe(false);
  });
});

describe('checkSpecText, its rules file', () => {
  it("asks the rules with the rules file's text, and says its rules checked the text under the name a report gives it", async () => {
    const askRules = answering(found([NO_CONTACT], { kind: 'read' }));
    const check = await checkSpecText(NOTES, 'openapi-3.1', HOUSE_RULES, askRules);
    expect(askRules).toHaveBeenCalledExactlyOnceWith(NOTES, 'openapi', 'extends: spectral:oas\n');
    expect(check.rules).toEqual({ kind: 'ran' });
    expect(check.rulesFile).toEqual({ path: '../.spectral.yaml', standing: 'read' });
    expect(check.problems.map((problem) => problem.source)).toEqual([{ rule: 'info-contact' }]);
  });

  it('says a refused rules file with every refusal, beside the findings of the built-in rules', async () => {
    const askRules = answering(found([BAD_EXAMPLE], { kind: 'refused', refusals: [BANANA_KEY] }));
    const check = await checkSpecText(NOTES, 'openapi-3.1', HOUSE_RULES, askRules);
    expect(check.rules).toEqual({ kind: 'ran' });
    expect(check.rulesFile).toEqual({ path: '../.spectral.yaml', standing: 'refused', refusals: [BANANA_KEY] });
    expect(check.problems.map((problem) => problem.source)).toEqual([{ rule: 'oas3-valid-media-example' }]);
  });

  it('says nothing was said of the rules file where the rules were not asked or brought no answer', async () => {
    const unsaid = { path: '../.spectral.yaml', standing: 'not-asked' };
    const askRules = answering(found([], { kind: 'read' }));
    const stopped = await checkSpecText('swagger: "2.0"\npaths: {}\n', 'openapi-3.1', HOUSE_RULES, askRules);
    expect(stopped).toMatchObject({ rules: { kind: 'not-asked' }, rulesFile: unsaid });
    expect(askRules).not.toHaveBeenCalled();

    const givenUp = await checkSpecText(NOTES, 'openapi-3.1', HOUSE_RULES, answering({ kind: 'gave-up' }));
    expect(givenUp).toMatchObject({ rules: { kind: 'gave-up' }, rulesFile: unsaid });
  });

  it('takes a word on a rules file that was not handed as no answer, and lists no finding of it', async () => {
    for (const said of [{ kind: 'read' }, { kind: 'refused', refusals: [BANANA_KEY] }] satisfies RulesFileStanding[]) {
      expect(await checkSpecText(NOTES, 'openapi-3.1', null, answering(found([NO_CONTACT], said)))).toEqual({
        problems: [],
        rules: { kind: 'failed', error: RULES_ANSWERED_ANOTHER_ASK },
        rulesFile: null,
      });
    }
  });

  it('takes no word on the rules file that was handed as no answer: built-in findings are never said to be its own', async () => {
    const check = await checkSpecText(NOTES, 'openapi-3.1', HOUSE_RULES, answering(found([NO_CONTACT])));
    expect(check).toEqual({
      problems: [],
      rules: { kind: 'failed', error: RULES_ANSWERED_ANOTHER_ASK },
      rulesFile: { path: '../.spectral.yaml', standing: 'not-asked' },
    });
  });
});
