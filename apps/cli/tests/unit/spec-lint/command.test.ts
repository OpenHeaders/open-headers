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
 *
 * Its rules file: the check is made with the one `--ruleset` names or
 * the checked file's workspace has; every report says whose rules
 * checked the file; a refused rules file fails the check with the
 * built-in findings listed under its refusals; and a rules file that
 * cannot be read is a usage error with nothing asked and no report.
 *
 * A Protobuf or GraphQL file: told by the file's name, or by the text
 * of an introspection result, and checked by its own reader alone — the
 * one file, no import followed, no rules asked; its workspace's rules
 * file is not looked for, and a named one is read and said nothing of.
 */

import type { RuleFinding } from '@openheaders/spec-rules/finding';
import type { RulesProcessCheckOutcome } from '@openheaders/spec-rules/node/rules-process-client';
import type { RulesFileRefusal, RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';
import { describe, expect, it, vi } from 'vitest';
import { exitCodeFor, OperationFailedError, UsageError } from '../../../src/exit-codes';
import type { RulesAsk } from '../../../src/spec-lint/check';
import { commandSpecLint, type SpecLintDeps } from '../../../src/spec-lint/command';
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

const HOUSE_TITLE: RuleFinding = {
  rule: 'house-title',
  grade: 'warning',
  message: 'The title must end with Service',
  span: { start: { line: 2, character: 9 }, end: { line: 2, character: 18 } },
};

const HOUSE_RULES: CheckRulesFile = { path: '.spectral.yaml', text: 'extends: spectral:oas\n' };

const BANANA_KEY: RulesFileRefusal = { reason: 'unknown-key', about: 'banana', line: 1 };

function answering(outcome: RulesProcessCheckOutcome) {
  return vi.fn<RulesAsk>(async () => outcome);
}

function found(findings: RuleFinding[], rulesFile: RulesFileStanding = { kind: 'none' }): RulesProcessCheckOutcome {
  return { kind: 'findings', findings, leftOut: 0, rulesFile };
}

function holding(text: string): (file: string) => Promise<string> {
  return async () => text;
}

/** A check of `text` made with `rulesFile` (none unless said), the rules answering `outcome`. */
function checking(text: string, outcome: RulesProcessCheckOutcome, rulesFile: CheckRulesFile | null = null) {
  return {
    readText: vi.fn(holding(text)),
    rulesFile: vi.fn<NonNullable<SpecLintDeps['rulesFile']>>(async () => rulesFile),
    askRules: answering(outcome),
  };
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
    const deps = checking(NOTES, found([]));
    expect(await commandSpecLint(['notes.yaml'], deps)).toEqual(['notes.yaml — no problems · built-in rules']);
    expect(deps.askRules).toHaveBeenCalledExactlyOnceWith(NOTES, 'openapi', null);
  });

  it('prints warnings and still ends well', async () => {
    expect(await commandSpecLint(['specs/notes.yaml'], checking(NOTES, found([NO_CONTACT])))).toEqual([
      'specs/notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
      'specs/notes.yaml — 1 warning · built-in rules',
    ]);
  });

  it('fails on an error-grade problem, its lines and its count printed first', async () => {
    const failure = await failureOf(commandSpecLint(['notes.yaml'], checking(NOTES, found([BAD_STATUS, NO_CONTACT]))));
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(failure).toMatchObject({
      message: '1 error in notes.yaml',
      stdout: [
        'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
        'notes.yaml:9:9 error oas3-schema Property "200" is not expected to be here.',
        'notes.yaml — 1 error · 1 warning · built-in rules',
      ],
    });
    expect(exitCodeFor(failure)).toBe(1);
  });

  it("fails on a text its reader stopped on, with the reader's error and the rules not asked", async () => {
    const deps = checking('swagger: "1.2"\npaths: {}\n', found([]));
    const failure = await failureOf(commandSpecLint(['old.yaml'], deps));
    expect(failure).toMatchObject({
      message: '1 error in old.yaml',
      stdout: [
        "old.yaml error Swagger 1.2 documents aren't supported — the oldest version read is 2.0; convert the document and re-import.",
        'old.yaml — 1 error',
      ],
    });
    expect(deps.askRules).not.toHaveBeenCalled();
  });

  it('fails where the rules were given up, and counts nothing', async () => {
    const failure = await failureOf(commandSpecLint(['notes.yaml'], checking(NOTES, { kind: 'gave-up' })));
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(failure).toMatchObject({ message: 'the rules did not finish on this text in 60 s', stdout: [] });
    expect(exitCodeFor(failure)).toBe(1);
  });

  it('fails where the rules could not run, in the first line of why', async () => {
    const deps = checking(NOTES, { kind: 'failed', error: "The rules' process did not start: spawn ENOENT\nmore" });
    const failure = await failureOf(commandSpecLint(['notes.yaml'], deps));
    expect(failure).toMatchObject({
      message: "the rules could not run: The rules' process did not start: spawn ENOENT",
      stdout: [],
    });
    expect(exitCodeFor(failure)).toBe(1);
  });

  it('checks an AsyncAPI file against its own rules', async () => {
    const deps = checking(EVENTS, found([]));
    await commandSpecLint(['events.yaml'], deps);
    expect(deps.askRules).toHaveBeenCalledExactlyOnceWith(EVENTS, 'asyncapi', null);
  });

  it('checks a file without the byte-order mark at its start, so a column is the one an editor shows', async () => {
    const deps = checking(`﻿${NOTES}`, found([NO_CONTACT]));
    const lines = await commandSpecLint(['notes.yaml'], deps);
    expect(deps.askRules).toHaveBeenCalledExactlyOnceWith(NOTES, 'openapi', null);
    expect(lines[0]).toBe('notes.yaml:2:6 warning info-contact Info object must have "contact" object.');
  });

  it('takes a file that cannot be read as a usage error, and asks nothing', async () => {
    const deps = checking(NOTES, found([]));
    const readText = async (): Promise<string> => {
      throw new Error("ENOENT: no such file or directory, open 'missing.yaml'");
    };
    const failure = await failureOf(commandSpecLint(['missing.yaml'], { ...deps, readText }));
    expect(failure).toBeInstanceOf(UsageError);
    expect(failure).toMatchObject({
      message: "cannot read missing.yaml: ENOENT: no such file or directory, open 'missing.yaml'",
    });
    expect(exitCodeFor(failure)).toBe(2);
    expect(deps.rulesFile).not.toHaveBeenCalled();
    expect(deps.askRules).not.toHaveBeenCalled();
  });

  it("wants one file, and no flag but its rules file's and its report's", async () => {
    const deps = checking(NOTES, found([]));
    for (const argv of [
      [],
      ['a.yaml', 'b.yaml'],
      ['notes.yaml', '--bail'],
      ['notes.yaml', '--ruleset'],
      ['notes.yaml', '--ruleset', '--json'],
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
      message: 'usage: oh spec lint <file> [--ruleset <file>] [--reporter human|json|junit] [--output <file>]',
    });
    expect(await failureOf(commandSpecLint(['notes.yaml', '--reporter', 'tap'], deps))).toMatchObject({
      message: "--reporter must be 'human', 'json', or 'junit'",
    });
    expect(deps.readText).not.toHaveBeenCalled();
    expect(deps.rulesFile).not.toHaveBeenCalled();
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

interface End {
  name: string;
  outcome: RulesProcessCheckOutcome;
  rulesFile?: CheckRulesFile;
  exitCode: number;
  verdict: string | null;
}

/** The checks a reporter must not change the end of: what the rules answer, and the exit code it ends with. */
const ENDS: readonly End[] = [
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
  {
    name: "warnings alone under a rules file's rules",
    outcome: found([HOUSE_TITLE], { kind: 'read' }),
    rulesFile: HOUSE_RULES,
    exitCode: 0,
    verdict: null,
  },
  {
    name: 'a rules file refused, the built-in rules finding nothing',
    outcome: found([], { kind: 'refused', refusals: [BANANA_KEY] }),
    rulesFile: HOUSE_RULES,
    exitCode: 1,
    verdict: 'the spec rules .spectral.yaml were refused (1 reason)',
  },
];

describe('commandSpecLint, its reporters', () => {
  it('prints the json report under --json and under --reporter json, the same text', async () => {
    const deps = checking(NOTES, found([NO_CONTACT]));
    const lines = await commandSpecLint(['notes.yaml', '--json'], deps);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toEqual({
      file: 'notes.yaml',
      ok: true,
      rules: 'ran',
      rulesFile: null,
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
    const deps = checking(NOTES, found([NO_CONTACT]));
    const [xml] = await commandSpecLint(['notes.yaml', '--json', '--reporter', 'junit'], deps);
    expect(xml).toMatch(/^<\?xml /);
    expect(await commandSpecLint(['notes.yaml', '--json', '--reporter', 'human'], deps)).toEqual([
      'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
      'notes.yaml — 1 warning · built-in rules',
    ]);
  });

  it('prints the junit report with the time the check took', async () => {
    const deps = { ...checking(NOTES, found([BAD_STATUS, NO_CONTACT])), now: clock() };
    const failure = await failureOf(commandSpecLint(['notes.yaml', '--reporter', 'junit'], deps));
    expect(failure).toMatchObject({ message: '1 error in notes.yaml', stdout: [NOTES_JUNIT] });
  });

  it('fails a check with an error after its json report, which says so itself', async () => {
    const deps = checking(NOTES, found([BAD_STATUS, NO_CONTACT]));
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
    const deps = { ...checking(events, { kind: 'gave-up' }), now: clock() };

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
    const deps = checking('swagger: "1.2"\npaths: {}\n', found([]));
    const failure = await failureOf(commandSpecLint(['old.yaml', '--json'], deps));
    expect(JSON.parse(printedBy(failure))).toMatchObject({
      ok: false,
      rules: 'not-asked',
      counts: { error: 1, warning: 0, information: 0, hint: 0 },
    });
    expect(deps.askRules).not.toHaveBeenCalled();
  });

  describe.each(ENDS)('$name', ({ outcome, rulesFile, exitCode, verdict }) => {
    it.each(['human', 'json', 'junit'] as const)(
      'ends the same under the %s reporter, printed or written',
      async (reporter) => {
        const deps = checking(NOTES, outcome, rulesFile);
        for (const flags of [[], ['--output', 'report.out']]) {
          const run = commandSpecLint(['notes.yaml', '--reporter', reporter, ...flags], { ...deps, ...outputs() });
          const failure = await failureOf(run);
          expect(failure === null ? 0 : exitCodeFor(failure)).toBe(exitCode);
          expect(failure instanceof Error ? failure.message : null).toBe(verdict);
        }
      },
    );

    it('says ok in its json report exactly where it ends well', async () => {
      const told = outputs();
      const deps = { ...checking(NOTES, outcome, rulesFile), ...told };
      await failureOf(commandSpecLint(['notes.yaml', '--json', '--output', 'report.json'], deps));
      expect(JSON.parse(told.written.get('report.json') ?? '').ok).toBe(exitCode === 0);
    });
  });
});

// ── --output ────────────────────────────────────────────────────────

describe('commandSpecLint, --output', () => {
  it('writes the report to the file, prints nothing, and says the count and where the report went', async () => {
    const told = outputs();
    const deps = { ...checking(NOTES, found([NO_CONTACT])), ...told };
    expect(await commandSpecLint(['notes.yaml', '--output', 'out/lint.txt'], deps)).toEqual([]);
    expect([...told.written]).toEqual([
      [
        'out/lint.txt',
        'notes.yaml:2:6 warning info-contact Info object must have "contact" object.\n' +
          'notes.yaml — 1 warning · built-in rules\n',
      ],
    ]);
    expect(told.said).toEqual(['notes.yaml — 1 warning · built-in rules', 'human report written to out/lint.txt']);
  });

  it('writes the report of a failing check first, then fails with the verdict alone', async () => {
    const told = outputs();
    const deps = { ...checking(NOTES, found([BAD_STATUS, NO_CONTACT])), now: clock(), ...told };
    const run = commandSpecLint(['notes.yaml', '--reporter', 'junit', '--output', 'lint.xml'], deps);
    const failure = await failureOf(run);
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(failure).toMatchObject({ message: '1 error in notes.yaml' });
    expect(failure).toHaveProperty('stdout', undefined);
    expect(exitCodeFor(failure)).toBe(1);
    expect([...told.written]).toEqual([['lint.xml', `${NOTES_JUNIT}\n`]]);
    expect(told.said).toEqual([
      'notes.yaml — 1 error · 1 warning · built-in rules',
      'junit report written to lint.xml',
    ]);
  });

  it('writes a json report that parses, with one line end after it', async () => {
    const told = outputs();
    const deps = { ...checking(NOTES, found([])), ...told };
    expect(await commandSpecLint(['notes.yaml', '--json', '--output', 'lint.json'], deps)).toEqual([]);
    const text = told.written.get('lint.json') ?? '';
    expect(text.endsWith('}\n')).toBe(true);
    expect(JSON.parse(text)).toMatchObject({ file: 'notes.yaml', ok: true, problems: [] });
    expect(told.said).toEqual(['notes.yaml — no problems · built-in rules', 'json report written to lint.json']);
  });

  it('counts nothing on the error stream where the rules brought no answer, and still writes the report', async () => {
    const told = outputs();
    const deps = { ...checking(NOTES, { kind: 'gave-up' }), ...told };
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
    const deps = { ...checking(NOTES, found([BAD_STATUS])), writeText, say: (line: string) => said.push(line) };
    const failure = await failureOf(commandSpecLint(['notes.yaml', '--json', '--output', 'out/lint.json'], deps));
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
    const deps = { ...checking(NOTES, found([])), readText, ...told };
    const failure = await failureOf(commandSpecLint(['missing.yaml', '--json', '--output', 'lint.json'], deps));
    expect(exitCodeFor(failure)).toBe(2);
    expect(told.written.size).toBe(0);
    expect(told.said).toEqual([]);
  });
});

// ── The rules file ──────────────────────────────────────────────────

describe('commandSpecLint, its rules file', () => {
  it('asks for the rules file of the checked file, with the one --ruleset names or none', async () => {
    const deps = checking(NOTES, found([]));
    await commandSpecLint(['specs/notes.yaml'], deps);
    expect(deps.rulesFile).toHaveBeenLastCalledWith('specs/notes.yaml', undefined);
    await commandSpecLint(['specs/notes.yaml', '--ruleset', 'house/rules.yaml'], deps);
    expect(deps.rulesFile).toHaveBeenLastCalledWith('specs/notes.yaml', 'house/rules.yaml');
    await commandSpecLint(['--ruleset=house/rules.yaml', 'specs/notes.yaml'], deps);
    expect(deps.rulesFile).toHaveBeenLastCalledWith('specs/notes.yaml', 'house/rules.yaml');
  });

  it("hands the rules the rules file's text, and says its rules checked the file", async () => {
    const deps = checking(NOTES, found([HOUSE_TITLE], { kind: 'read' }), HOUSE_RULES);
    expect(await commandSpecLint(['notes.yaml'], deps)).toEqual([
      'notes.yaml:3:10 warning house-title The title must end with Service',
      'notes.yaml — 1 warning · spec rules .spectral.yaml',
    ]);
    expect(deps.askRules).toHaveBeenCalledExactlyOnceWith(NOTES, 'openapi', 'extends: spectral:oas\n');
  });

  it("fails a check whose rules file was refused, its refusals first and the built-in rules' findings under them", async () => {
    const calls: RulesFileRefusal = { reason: 'given', about: 'call', line: 4 };
    const deps = checking(NOTES, found([NO_CONTACT], { kind: 'refused', refusals: [BANANA_KEY, calls] }), HOUSE_RULES);
    const failure = await failureOf(commandSpecLint(['notes.yaml'], deps));
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(failure).toMatchObject({
      message: 'the spec rules .spectral.yaml were refused (2 reasons)',
      stdout: [
        '.spectral.yaml:2 refused "banana" is not a key spec rules may hold here',
        '.spectral.yaml:5 refused A filter in this given calls something, which spec rules may not',
        'notes.yaml:2:6 warning info-contact Info object must have "contact" object.',
        'notes.yaml — 1 warning · built-in rules, spec rules refused',
      ],
    });
    expect(exitCodeFor(failure)).toBe(1);
  });

  it('says a refused rules file before the errors the built-in rules found', async () => {
    const deps = checking(NOTES, found([BAD_STATUS], { kind: 'refused', refusals: [BANANA_KEY] }), HOUSE_RULES);
    const failure = await failureOf(commandSpecLint(['notes.yaml'], deps));
    expect(failure).toMatchObject({ message: 'the spec rules .spectral.yaml were refused (1 reason)' });
    expect(failure).toHaveProperty('stdout.2', 'notes.yaml — 1 error · built-in rules, spec rules refused');
  });

  it('names the rules file in the json and the junit reports, a refused one with its refusals', async () => {
    const read = checking(NOTES, found([HOUSE_TITLE], { kind: 'read' }), HOUSE_RULES);
    const [json] = await commandSpecLint(['notes.yaml', '--json'], read);
    expect(JSON.parse(json)).toMatchObject({
      ok: true,
      rules: 'ran',
      rulesFile: { path: '.spectral.yaml', standing: 'read', refusals: [] },
    });
    const [xml] = await commandSpecLint(['notes.yaml', '--reporter', 'junit'], read);
    expect(xml).toContain('<properties><property name="rulesFile" value=".spectral.yaml"/></properties>');

    const refused = checking(NOTES, found([], { kind: 'refused', refusals: [BANANA_KEY] }), HOUSE_RULES);
    const failedJson = await failureOf(commandSpecLint(['notes.yaml', '--json'], refused));
    expect(JSON.parse(printedBy(failedJson))).toMatchObject({
      ok: false,
      rules: 'ran',
      rulesFile: {
        path: '.spectral.yaml',
        standing: 'refused',
        refusals: [{ line: 2, reason: 'unknown-key', message: '"banana" is not a key spec rules may hold here' }],
      },
    });
    const failedXml = printedBy(await failureOf(commandSpecLint(['notes.yaml', '--reporter', 'junit'], refused)));
    expect(failedXml).toContain('tests="1" failures="0" errors="1"');
    expect(failedXml).toContain('<error message="the spec rules .spectral.yaml were refused (1 reason)">');
  });

  it("writes a refused rules file's report first, and says the count with whose rules on the error stream", async () => {
    const told = outputs();
    const deps = {
      ...checking(NOTES, found([NO_CONTACT], { kind: 'refused', refusals: [BANANA_KEY] }), HOUSE_RULES),
      ...told,
    };
    const failure = await failureOf(commandSpecLint(['notes.yaml', '--output', 'lint.txt'], deps));
    expect(failure).toMatchObject({ message: 'the spec rules .spectral.yaml were refused (1 reason)' });
    expect(told.written.get('lint.txt')).toBe(
      '.spectral.yaml:2 refused "banana" is not a key spec rules may hold here\n' +
        'notes.yaml:2:6 warning info-contact Info object must have "contact" object.\n' +
        'notes.yaml — 1 warning · built-in rules, spec rules refused\n',
    );
    expect(told.said).toEqual([
      'notes.yaml — 1 warning · built-in rules, spec rules refused',
      'human report written to lint.txt',
    ]);
  });

  it('takes a rules file that cannot be read as a usage error: nothing is asked and no report is made', async () => {
    const told = outputs();
    const deps = {
      ...checking(NOTES, found([])),
      rulesFile: async (): Promise<CheckRulesFile | null> => {
        throw new UsageError('cannot read the spec rules house.yaml: ENOENT: no such file or directory');
      },
      ...told,
    };
    const run = commandSpecLint(['notes.yaml', '--ruleset', 'house.yaml', '--json', '--output', 'lint.json'], deps);
    const failure = await failureOf(run);
    expect(failure).toBeInstanceOf(UsageError);
    expect(failure).toMatchObject({
      message: 'cannot read the spec rules house.yaml: ENOENT: no such file or directory',
    });
    expect(exitCodeFor(failure)).toBe(2);
    expect(deps.askRules).not.toHaveBeenCalled();
    expect(told.written.size).toBe(0);
    expect(told.said).toEqual([]);
  });

  it('names the rules file of a text its reader stopped on, with nothing said of it', async () => {
    const deps = checking('swagger: "1.2"\npaths: {}\n', found([]), HOUSE_RULES);
    const failure = await failureOf(commandSpecLint(['old.yaml', '--json'], deps));
    expect(JSON.parse(printedBy(failure))).toMatchObject({
      rules: 'not-asked',
      rulesFile: { path: '.spectral.yaml', standing: 'not-asked', refusals: [] },
    });
    expect(deps.askRules).not.toHaveBeenCalled();
  });
});

// ── A Protobuf or GraphQL file ──────────────────────────────────────

const NOTES_PROTO = 'syntax = "proto3";\n\nmessage Note {\n  string id = 1;\n}\n';

const BROKEN_PROTO = 'syntax = "proto3";\n\nmessage Note {\n  string id = 1\n  string title = 2;\n}\n';

const IMPORTING_PROTO = `syntax = "proto3";

package notes.v1;

import "common/paging.proto";

message ListNotesRequest {
  common.Paging paging = 1;
}
`;

const NOTES_SDL = 'type Query {\n  notes: [String!]!\n}\n';

const TWICE_SDL = `type Note {
  id: ID!
}

type Note {
  title: String!
}

extend type Ghost {
  id: ID!
}

type Query {
  notes: [Note!]!
}
`;

const INTROSPECTION = '{\n  "__schema": { "types": [] }\n}\n';

const INTROSPECTION_NO_TYPES = '{\n  "data": { "__schema": { "types": "none" } }\n}\n';

describe('commandSpecLint, a Protobuf or GraphQL file', () => {
  it("checks a Protobuf file with its own reader, told by the file's name, and asks no rules", async () => {
    const clean = checking(NOTES_PROTO, found([]));
    expect(await commandSpecLint(['notes.proto'], clean)).toEqual(['notes.proto — no problems']);
    expect(clean.askRules).not.toHaveBeenCalled();

    const broken = checking(BROKEN_PROTO, found([]));
    const failure = await failureOf(commandSpecLint(['specs/NOTES.PROTO'], broken));
    expect(failure).toBeInstanceOf(OperationFailedError);
    expect(failure).toMatchObject({
      message: '1 error in specs/NOTES.PROTO',
      stdout: [
        'specs/NOTES.PROTO:5:3 error Expected `;` but found `string` at line 5, column 3.',
        'specs/NOTES.PROTO — 1 error',
      ],
    });
    expect(exitCodeFor(failure)).toBe(1);
    expect(broken.askRules).not.toHaveBeenCalled();
  });

  it('follows no import of a Protobuf file: the one file is read, and reads', async () => {
    const deps = checking(IMPORTING_PROTO, found([]));
    expect(await commandSpecLint(['notes.proto'], deps)).toEqual(['notes.proto — no problems']);
    expect(deps.readText).toHaveBeenCalledExactlyOnceWith('notes.proto');
  });

  it('checks a GraphQL schema with its own reader, every problem at its place', async () => {
    const clean = checking(NOTES_SDL, found([]));
    expect(await commandSpecLint(['schema.graphql'], clean)).toEqual(['schema.graphql — no problems']);

    const twice = checking(TWICE_SDL, found([]));
    const failure = await failureOf(commandSpecLint(['schema.gql'], twice));
    expect(failure).toMatchObject({
      message: '2 errors in schema.gql',
      stdout: [
        'schema.gql:5:6 error Type `Note` is defined more than once.',
        'schema.gql:9:13 error Cannot extend type `Ghost` — it is not defined.',
        'schema.gql — 2 errors',
      ],
    });
    expect(exitCodeFor(failure)).toBe(1);
    expect(twice.askRules).not.toHaveBeenCalled();
  });

  it('checks a GraphQL introspection result, told by its text under any name', async () => {
    const clean = checking(INTROSPECTION, found([]));
    expect(await commandSpecLint(['specs/shop/index.json'], clean)).toEqual(['specs/shop/index.json — no problems']);
    expect(clean.askRules).not.toHaveBeenCalled();

    const failure = await failureOf(commandSpecLint(['index.json'], checking(INTROSPECTION_NO_TYPES, found([]))));
    expect(failure).toMatchObject({
      message: '1 error in index.json',
      stdout: ['index.json error Introspection: `__schema.types` is not a list.', 'index.json — 1 error'],
    });
  });

  it("takes the file's name over its text: the reader the name picks says what the text is not", async () => {
    const deps = checking(NOTES, found([NO_CONTACT]));
    const failure = await failureOf(commandSpecLint(['notes.proto'], deps));
    expect(failure).toMatchObject({
      message: '1 error in notes.proto',
      stdout: ['notes.proto:1:1 error Unknown declaration `openapi` at line 1, column 1.', 'notes.proto — 1 error'],
    });
    expect(deps.askRules).not.toHaveBeenCalled();
  });

  it.each([
    ['notes.proto', NOTES_PROTO],
    ['schema.graphql', NOTES_SDL],
    ['index.json', INTROSPECTION],
  ])("does not look for the workspace's rules file of %s, which has no rules", async (file, text) => {
    const deps = checking(text, found([]), HOUSE_RULES);
    const [json] = await commandSpecLint([file, '--json'], deps);
    expect(deps.rulesFile).not.toHaveBeenCalled();
    expect(JSON.parse(json)).toEqual({
      file,
      ok: true,
      rules: 'not-asked',
      rulesFile: null,
      counts: { error: 0, warning: 0, information: 0, hint: 0 },
      problems: [],
    });
  });

  it('still reads a rules file that is named, and says nothing was asked of it', async () => {
    const named: CheckRulesFile = { path: 'house.yaml', text: 'extends: spectral:oas\n' };
    const deps = checking(NOTES_PROTO, found([]), named);
    const [json] = await commandSpecLint(['notes.proto', '--ruleset', 'house.yaml', '--json'], deps);
    expect(deps.rulesFile).toHaveBeenCalledExactlyOnceWith('notes.proto', 'house.yaml');
    expect(JSON.parse(json)).toMatchObject({
      ok: true,
      rules: 'not-asked',
      rulesFile: { path: 'house.yaml', standing: 'not-asked', refusals: [] },
    });
    expect(deps.askRules).not.toHaveBeenCalled();

    const schema = checking(NOTES_SDL, found([]), named);
    expect(await commandSpecLint(['schema.graphql', '--ruleset=house.yaml'], schema)).toEqual([
      'schema.graphql — no problems',
    ]);
    expect(schema.rulesFile).toHaveBeenCalledExactlyOnceWith('schema.graphql', 'house.yaml');
  });

  it('takes a named rules file that cannot be read as a usage error for such a file too', async () => {
    const deps = {
      ...checking(NOTES_PROTO, found([])),
      rulesFile: async (): Promise<CheckRulesFile | null> => {
        throw new UsageError('cannot read the spec rules house.yaml: ENOENT: no such file or directory');
      },
    };
    const failure = await failureOf(commandSpecLint(['notes.proto', '--ruleset', 'house.yaml'], deps));
    expect(failure).toBeInstanceOf(UsageError);
    expect(exitCodeFor(failure)).toBe(2);
  });

  it("still looks for the workspace's rules file of an AsyncAPI file, and of an OpenAPI text that does not read", async () => {
    const events = checking(EVENTS, found([]));
    await commandSpecLint(['events.yaml'], events);
    expect(events.rulesFile).toHaveBeenCalledExactlyOnceWith('events.yaml', undefined);

    const stopped = checking('openapi: 3.1.0\ninfo:\n  title: "Notes\n', found([]));
    await failureOf(commandSpecLint(['notes.yaml'], stopped));
    expect(stopped.rulesFile).toHaveBeenCalledExactlyOnceWith('notes.yaml', undefined);
  });
});
