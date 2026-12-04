/**
 * `oh spec lint <file>` — its lines and its ends: a file with no
 * problem or with warnings alone returns its lines (exit 0); an
 * error-grade problem, rules given up and rules that could not run
 * print the lines and fail (exit 1); a file that cannot be read and a
 * wrong argument are usage errors (exit 2). A byte-order mark is no
 * part of the text that is checked.
 *
 * Its reporters: `--json` and `--reporter` pick the format and change
 * no end; a failing check's report is printed, or written by
 * `--output`, before the failure; `--output` leaves the output stream
 * empty and says the count and where the report went.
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

  it("wants one file, and no flag but its report's", async () => {
    const readText = vi.fn(holding(NOTES));
    const deps = { readText, askRules: answering(found([])) };
    for (const argv of [
      [],
      ['a.yaml', 'b.yaml'],
      ['notes.yaml', '--bail'],
      ['notes.yaml', '--reporter'],
      ['notes.yaml', '--reporter', 'tap'],
      ['notes.yaml', '--output'],
      ['notes.yaml', '--output', '--json'],
    ]) {
      const failure = await failureOf(commandSpecLint(argv, deps));
      expect(failure).toBeInstanceOf(UsageError);
      expect(exitCodeFor(failure)).toBe(2);
    }
    expect(await failureOf(commandSpecLint([], deps))).toMatchObject({
      message: 'usage: oh spec lint <file> [--reporter human|json|junit] [--output <file>]',
    });
    expect(await failureOf(commandSpecLint(['notes.yaml', '--reporter', 'tap'], deps))).toMatchObject({
      message: "--reporter must be 'human', 'json', or 'junit'",
    });
    expect(readText).not.toHaveBeenCalled();
    expect(deps.askRules).not.toHaveBeenCalled();
  });
});

// ── The reporters ───────────────────────────────────────────────────

const STARTED_AT = 1_753_000_000_000;

/** A clock that says when the check began, then 1.25 s later. */
function clock(): () => number {
  const ticks = [STARTED_AT, STARTED_AT + 1_250];
  return () => ticks.shift() ?? STARTED_AT + 1_250;
}

const NOTES_JUNIT = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<testsuite name="notes.yaml" tests="2" failures="1" time="1.250" timestamp="2025-07-20T08:26:40.000Z">',
  '    <testcase name="info-contact 2:6" classname="notes.yaml" time="0.000"><system-out>notes.yaml:2:6 warning ' +
    'info-contact Info object must have &quot;contact&quot; object.</system-out></testcase>',
  '    <testcase name="oas3-schema 9:9" classname="notes.yaml" time="0.000"><failure type="error" ' +
    'message="Property &quot;200&quot; is not expected to be here.">notes.yaml:9:9 error oas3-schema ' +
    'Property &quot;200&quot; is not expected to be here.</failure></testcase>',
  '</testsuite>',
].join('\n');

/** The one document a failed run printed before it failed. */
function printedBy(failure: unknown): string {
  if (!(failure instanceof OperationFailedError)) throw new Error('the run did not end as a failed operation');
  const [document, ...more] = failure.stdout ?? [];
  if (document === undefined || more.length > 0) throw new Error('the run did not print one document');
  return document;
}

/** What a run of the command wrote to files and said on the error stream. */
function outputs() {
  const written = new Map<string, string>();
  const said: string[] = [];
  return {
    written,
    said,
    writeText: async (file: string, text: string): Promise<void> => {
      written.set(file, text);
    },
    say: (line: string): void => {
      said.push(line);
    },
  };
}

/** The checks a reporter must not change the end of: what the rules answer, and the exit code it ends with. */
const ENDS: readonly { name: string; outcome: RulesProcessCheckOutcome; exitCode: number; verdict: string | null }[] = [
  { name: 'a clean file', outcome: found([]), exitCode: 0, verdict: null },
  { name: 'warnings alone', outcome: found([NO_CONTACT]), exitCode: 0, verdict: null },
  { name: 'an error', outcome: found([BAD_STATUS, NO_CONTACT]), exitCode: 1, verdict: '1 error in notes.yaml' },
  {
    name: 'rules given up',
    outcome: { kind: 'gave-up' },
    exitCode: 1,
    verdict: 'the rules did not finish on this text in 60 s',
  },
  {
    name: 'rules that could not run',
    outcome: { kind: 'failed', error: 'Out of memory' },
    exitCode: 1,
    verdict: 'the rules could not run: Out of memory',
  },
];

describe('commandSpecLint, its reporters', () => {
  it('prints the json report under --json and under --reporter json, the same text', async () => {
    const deps = { readText: holding(NOTES), askRules: answering(found([NO_CONTACT])) };
    const lines = await commandSpecLint(['notes.yaml', '--json'], deps);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toEqual({
      file: 'notes.yaml',
      ok: true,
      rules: 'ran',
      counts: { error: 0, warning: 1, information: 0, hint: 0 },
      problems: [
        {
          line: 2,
          column: 6,
          grade: 'warning',
          rule: 'info-contact',
          message: 'Info object must have "contact" object.',
        },
      ],
    });
    expect(await commandSpecLint(['--reporter', 'json', 'notes.yaml'], deps)).toEqual(lines);
    expect(await commandSpecLint(['notes.yaml', '--reporter=json'], deps)).toEqual(lines);
  });

  it('takes the named reporter over --json', async () => {
    const deps = { readText: holding(NOTES), askRules: answering(found([NO_CONTACT])) };
    const [xml] = await commandSpecLint(['notes.yaml', '--json', '--reporter', 'junit'], deps);
    expect(xml).toMatch(/^<\?xml /);
    expect(await commandSpecLint(['notes.yaml', '--json', '--reporter', 'human'], deps)).toEqual([
      'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
      'notes.yaml — 1 warning',
    ]);
  });

  it('prints the junit report with the time the check took', async () => {
    const deps = { readText: holding(NOTES), askRules: answering(found([BAD_STATUS, NO_CONTACT])), now: clock() };
    const failure = await failureOf(commandSpecLint(['notes.yaml', '--reporter', 'junit'], deps));
    expect(failure).toMatchObject({ message: '1 error in notes.yaml', stdout: [NOTES_JUNIT] });
  });

  it('fails a check with an error after its json report, which says so itself', async () => {
    const deps = { readText: holding(NOTES), askRules: answering(found([BAD_STATUS, NO_CONTACT])) };
    const failure = await failureOf(commandSpecLint(['notes.yaml', '--json'], deps));
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(exitCodeFor(failure)).toBe(1);
    expect(JSON.parse(printedBy(failure))).toMatchObject({
      ok: false,
      rules: 'ran',
      counts: { error: 1, warning: 1, information: 0, hint: 0 },
    });
  });

  it('says in the report how the rules ended where they brought no answer, and fails after it', async () => {
    const events = 'asyncapi: 1.2.0\ninfo:\n  title: Notes events\n  version: 1.0.0\n';
    const deps = { readText: holding(events), askRules: answering({ kind: 'gave-up' }), now: clock() };

    const json = await failureOf(commandSpecLint(['events.yaml', '--json'], deps));
    expect(json).toMatchObject({ message: 'the rules did not finish on this text in 60 s' });
    expect(JSON.parse(printedBy(json))).toMatchObject({
      ok: false,
      rules: 'gave-up',
      counts: { error: 0, warning: 1, information: 0, hint: 0 },
      problems: [{ line: null, column: null, grade: 'warning', rule: null }],
    });

    const junit = await failureOf(commandSpecLint(['events.yaml', '--reporter', 'junit'], { ...deps, now: clock() }));
    const xml = printedBy(junit);
    expect(xml).toContain('<testsuite name="events.yaml" tests="2" failures="0" errors="1" time="1.250"');
    expect(xml).toContain('<error message="the rules did not finish on this text in 60 s"></error>');
  });

  it('says a text its reader stopped on with the rules not asked', async () => {
    const deps = { readText: holding('swagger: "2.0"\npaths: {}\n'), askRules: answering(found([])) };
    const failure = await failureOf(commandSpecLint(['old.yaml', '--json'], deps));
    expect(JSON.parse(printedBy(failure))).toMatchObject({
      ok: false,
      rules: 'not-asked',
      counts: { error: 1, warning: 0, information: 0, hint: 0 },
    });
    expect(deps.askRules).not.toHaveBeenCalled();
  });

  describe.each(ENDS)('$name', ({ outcome, exitCode, verdict }) => {
    it.each(['human', 'json', 'junit'] as const)(
      'ends the same under the %s reporter, printed or written',
      async (reporter) => {
        const deps = { readText: holding(NOTES), askRules: answering(outcome) };
        for (const flags of [[], ['--output', 'report.out']]) {
          const run = commandSpecLint(['notes.yaml', '--reporter', reporter, ...flags], { ...deps, ...outputs() });
          const failure = await failureOf(run);
          expect(failure === null ? 0 : exitCodeFor(failure)).toBe(exitCode);
          expect(failure instanceof Error ? failure.message : null).toBe(verdict);
        }
      },
    );

    it('says ok in its json report exactly where it ends well', async () => {
      const deps = { readText: holding(NOTES), askRules: answering(outcome) };
      const told = outputs();
      await failureOf(commandSpecLint(['notes.yaml', '--json', '--output', 'report.json'], { ...deps, ...told }));
      expect(JSON.parse(told.written.get('report.json') ?? '').ok).toBe(exitCode === 0);
    });
  });
});

// ── --output ────────────────────────────────────────────────────────

describe('commandSpecLint, --output', () => {
  it('writes the report to the file, prints nothing, and says the count and where the report went', async () => {
    const told = outputs();
    const deps = { readText: holding(NOTES), askRules: answering(found([NO_CONTACT])), ...told };
    expect(await commandSpecLint(['notes.yaml', '--output', 'out/lint.txt'], deps)).toEqual([]);
    expect([...told.written]).toEqual([
      [
        'out/lint.txt',
        'notes.yaml:2:6 warning info-contact Info object must have "contact" object.\nnotes.yaml — 1 warning\n',
      ],
    ]);
    expect(told.said).toEqual(['notes.yaml — 1 warning', 'human report written to out/lint.txt']);
  });

  it('writes the report of a failing check first, then fails with the verdict alone', async () => {
    const told = outputs();
    const deps = { readText: holding(NOTES), askRules: answering(found([BAD_STATUS, NO_CONTACT])), now: clock() };
    const run = commandSpecLint(['notes.yaml', '--reporter', 'junit', '--output', 'lint.xml'], { ...deps, ...told });
    const failure = await failureOf(run);
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(failure).toMatchObject({ message: '1 error in notes.yaml' });
    expect(failure).toHaveProperty('stdout', undefined);
    expect(exitCodeFor(failure)).toBe(1);
    expect([...told.written]).toEqual([['lint.xml', `${NOTES_JUNIT}\n`]]);
    expect(told.said).toEqual(['notes.yaml — 1 error · 1 warning', 'junit report written to lint.xml']);
  });

  it('writes a json report that parses, with one line end after it', async () => {
    const told = outputs();
    const deps = { readText: holding(NOTES), askRules: answering(found([])), ...told };
    expect(await commandSpecLint(['notes.yaml', '--json', '--output', 'lint.json'], deps)).toEqual([]);
    const text = told.written.get('lint.json') ?? '';
    expect(text.endsWith('}\n')).toBe(true);
    expect(JSON.parse(text)).toMatchObject({ file: 'notes.yaml', ok: true, problems: [] });
    expect(told.said).toEqual(['notes.yaml — no problems', 'json report written to lint.json']);
  });

  it('counts nothing on the error stream where the rules brought no answer, and still writes the report', async () => {
    const told = outputs();
    const deps = { readText: holding(NOTES), askRules: answering({ kind: 'gave-up' }), ...told };
    const failure = await failureOf(commandSpecLint(['notes.yaml', '--json', '--output', 'lint.json'], deps));
    expect(failure).toMatchObject({ message: 'the rules did not finish on this text in 60 s' });
    expect(JSON.parse(told.written.get('lint.json') ?? '')).toMatchObject({ ok: false, rules: 'gave-up' });
    expect(told.said).toEqual(['json report written to lint.json']);
  });

  it('takes a report that cannot be written as a usage error, and says nothing of a report', async () => {
    const said: string[] = [];
    const writeText = async (): Promise<void> => {
      throw new Error("EACCES: permission denied, open 'out/lint.json'");
    };
    const deps = { readText: holding(NOTES), askRules: answering(found([BAD_STATUS])), writeText };
    const failure = await failureOf(
      commandSpecLint(['notes.yaml', '--json', '--output', 'out/lint.json'], {
        ...deps,
        say: (line) => said.push(line),
      }),
    );
    expect(failure).toBeInstanceOf(UsageError);
    expect(failure).toMatchObject({
      message: "cannot write out/lint.json: EACCES: permission denied, open 'out/lint.json'",
    });
    expect(exitCodeFor(failure)).toBe(2);
    expect(said).toEqual([]);
  });

  it('writes no report for a file that cannot be read', async () => {
    const told = outputs();
    const readText = async (): Promise<string> => {
      throw new Error("ENOENT: no such file or directory, open 'missing.yaml'");
    };
    const deps = { readText, askRules: answering(found([])), ...told };
    const failure = await failureOf(commandSpecLint(['missing.yaml', '--json', '--output', 'lint.json'], deps));
    expect(exitCodeFor(failure)).toBe(2);
    expect(told.written.size).toBe(0);
    expect(told.said).toEqual([]);
  });
});
