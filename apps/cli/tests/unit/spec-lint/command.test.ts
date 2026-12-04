/**
 * `oh spec lint <file>` — its lines and its ends: a file with no
 * problem or with warnings alone returns its lines (exit 0); an
 * error-grade problem, rules given up and rules that could not run
 * print the lines and fail (exit 1); a file that cannot be read and a
 * wrong argument are usage errors (exit 2). A byte-order mark is no
 * part of the text that is checked.
 */

import type { RuleFinding } from '@openheaders/spec-rules/finding';
import type { RulesProcessCheckOutcome } from '@openheaders/spec-rules/node/rules-process-client';
import { describe, expect, it, vi } from 'vitest';
import { exitCodeFor, OperationFailedError, UsageError } from '../../../src/exit-codes';
import type { RulesAsk } from '../../../src/spec-lint/check';
import { commandSpecLint } from '../../../src/spec-lint/command';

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

const EVENTS = 'asyncapi: 3.0.0\ninfo:\n  title: Notes events\n  version: 1.0.0\n';

const NO_CONTACT: RuleFinding = {
  rule: 'info-contact',
  grade: 'warning',
  message: 'Info object must have "contact" object.',
  span: { start: { line: 1, character: 5 }, end: { line: 3, character: 16 } },
};

const BAD_STATUS: RuleFinding = {
  rule: 'oas3-schema',
  grade: 'error',
  message: 'Property "200" is not expected to be here.',
  span: { start: { line: 8, character: 8 }, end: { line: 8, character: 13 } },
};

function answering(outcome: RulesProcessCheckOutcome) {
  return vi.fn<RulesAsk>(async () => outcome);
}

function found(findings: RuleFinding[]): RulesProcessCheckOutcome {
  return { kind: 'findings', findings, leftOut: 0, rulesFile: { kind: 'none' } };
}

function holding(text: string): (file: string) => Promise<string> {
  return async () => text;
}

/** The failure a run of the command ends as. */
async function failureOf(run: Promise<string[]>): Promise<unknown> {
  return run.then(
    () => null,
    (failure: unknown) => failure,
  );
}

describe('commandSpecLint', () => {
  it('says a file with no problem has none', async () => {
    const askRules = answering(found([]));
    expect(await commandSpecLint(['notes.yaml'], { readText: holding(NOTES), askRules })).toEqual([
      'notes.yaml — no problems',
    ]);
    expect(askRules).toHaveBeenCalledExactlyOnceWith(NOTES, 'openapi');
  });

  it('prints warnings and still ends well', async () => {
    const deps = { readText: holding(NOTES), askRules: answering(found([NO_CONTACT])) };
    expect(await commandSpecLint(['specs/notes.yaml'], deps)).toEqual([
      'specs/notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
      'specs/notes.yaml — 1 warning',
    ]);
  });

  it('fails on an error-grade problem, its lines and its count printed first', async () => {
    const deps = { readText: holding(NOTES), askRules: answering(found([BAD_STATUS, NO_CONTACT])) };
    const failure = await failureOf(commandSpecLint(['notes.yaml'], deps));
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(failure).toMatchObject({
      message: '1 error in notes.yaml',
      stdout: [
        'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
        'notes.yaml:9:9 error oas3-schema Property "200" is not expected to be here.',
        'notes.yaml — 1 error · 1 warning',
      ],
    });
    expect(exitCodeFor(failure)).toBe(1);
  });

  it("fails on a text its reader stopped on, with the reader's error and the rules not asked", async () => {
    const askRules = answering(found([]));
    const failure = await failureOf(
      commandSpecLint(['old.yaml'], { readText: holding('swagger: "2.0"\npaths: {}\n'), askRules }),
    );
    expect(failure).toMatchObject({
      message: '1 error in old.yaml',
      stdout: [
        "old.yaml error Swagger 2.0 documents aren't supported yet — convert to OpenAPI 3.x and re-import.",
        'old.yaml — 1 error',
      ],
    });
    expect(askRules).not.toHaveBeenCalled();
  });

  it('fails where the rules were given up, and counts nothing', async () => {
    const deps = { readText: holding(NOTES), askRules: answering({ kind: 'gave-up' }) };
    const failure = await failureOf(commandSpecLint(['notes.yaml'], deps));
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(failure).toMatchObject({ message: 'the rules did not finish on this text in 60 s', stdout: [] });
    expect(exitCodeFor(failure)).toBe(1);
  });

  it('fails where the rules could not run, in the first line of why', async () => {
    const askRules = answering({ kind: 'failed', error: "The rules' process did not start: spawn ENOENT\nmore" });
    const failure = await failureOf(commandSpecLint(['notes.yaml'], { readText: holding(NOTES), askRules }));
    expect(failure).toMatchObject({
      message: "the rules could not run: The rules' process did not start: spawn ENOENT",
      stdout: [],
    });
    expect(exitCodeFor(failure)).toBe(1);
  });

  it('checks an AsyncAPI file against its own rules', async () => {
    const askRules = answering(found([]));
    await commandSpecLint(['events.yaml'], { readText: holding(EVENTS), askRules });
    expect(askRules).toHaveBeenCalledExactlyOnceWith(EVENTS, 'asyncapi');
  });

  it('checks a file without the byte-order mark at its start, so a column is the one an editor shows', async () => {
    const askRules = answering(found([NO_CONTACT]));
    const lines = await commandSpecLint(['notes.yaml'], { readText: holding(`﻿${NOTES}`), askRules });
    expect(askRules).toHaveBeenCalledExactlyOnceWith(NOTES, 'openapi');
    expect(lines[0]).toBe('notes.yaml:2:6 warning info-contact Info object must have "contact" object.');
  });

  it('takes a file that cannot be read as a usage error, and asks nothing', async () => {
    const askRules = answering(found([]));
    const readText = async (): Promise<string> => {
      throw new Error("ENOENT: no such file or directory, open 'missing.yaml'");
    };
    const failure = await failureOf(commandSpecLint(['missing.yaml'], { readText, askRules }));
    expect(failure).toBeInstanceOf(UsageError);
    expect(failure).toMatchObject({
      message: "cannot read missing.yaml: ENOENT: no such file or directory, open 'missing.yaml'",
    });
    expect(exitCodeFor(failure)).toBe(2);
    expect(askRules).not.toHaveBeenCalled();
  });

  it('wants one file and no flag', async () => {
    const deps = { readText: holding(NOTES), askRules: answering(found([])) };
    for (const argv of [[], ['a.yaml', 'b.yaml'], ['notes.yaml', '--json'], ['--reporter', 'junit', 'notes.yaml']]) {
      const failure = await failureOf(commandSpecLint(argv, deps));
      expect(failure).toBeInstanceOf(UsageError);
      expect(exitCodeFor(failure)).toBe(2);
    }
    expect(await failureOf(commandSpecLint([], deps))).toMatchObject({ message: 'usage: oh spec lint <file>' });
    expect(deps.askRules).not.toHaveBeenCalled();
  });
});
