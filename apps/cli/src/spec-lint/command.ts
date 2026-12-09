/**
 * `oh spec lint <file>` — an OpenAPI, AsyncAPI, Protobuf or GraphQL file
 * checked on this machine, with no server: what the file's tab lists in
 * the app (`./check`), said in the format asked for (`./reporters`). The
 * file is read as UTF-8, and a byte-order mark at its start is no part
 * of its text: an editor counts no column for one, and a place counted
 * with it lands one short. What the file is, is told from its name and
 * its text (`./told-format`).
 *
 * The check is made with a rules file where there is one
 * (`./rules-file`): `--ruleset <file>` names it, else it is the rules
 * file of the workspace the checked file is in, else the built-in rules
 * check the file alone. A report says whose rules checked the file.
 *
 * A Protobuf or GraphQL file has no rules: the app's own reader checks
 * it alone, the one file as its tab reads it, with no import followed.
 * Its workspace's rules file is not looked for, so one that cannot be
 * read ends no check that would not have used it; a named one is read as
 * for any file, and a report says nothing was asked of it.
 *
 * `--reporter human|json|junit` picks the format (`--json` is the json
 * reporter), as on `oh run`; `--output <file>` writes the report to a
 * file and leaves the output stream empty, with the line that counts
 * the problems and where the report went on the error stream.
 *
 * Exit codes, the pipeline's contract, the same whatever the format: 0
 * where the file has no problem or none graver than a warning; 1 where
 * it has an error-grade problem, where its rules file was refused, or
 * where the rules brought no answer (given up, or could not run) — the
 * report is printed or written first, then the verdict; 2 for a file or
 * a rules file that cannot be read, a report that cannot be written or
 * a wrong argument.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { ruledFormatOf } from '@openheaders/spec-rules/rule-problems';
import { OperationFailedError, UsageError } from '../exit-codes';
import { type Reporter, reporterFor } from '../reporter-choice';
import { checkSpecText, type RulesAsk, rulesBroughtNoAnswer } from './check';
import { askOwnRulesRoom, RULES_GIVE_UP_AFTER_MS } from './own-rules-room';
import { type SpecLintReport, specLintVerdict } from './report';
import { specLintReportLines, specLintSummaryLine } from './reporters';
import { type CheckRulesFile, rulesFileOfCheck } from './rules-file';
import { toldSpecFormat } from './told-format';

const SPEC_LINT_USAGE = 'usage: oh spec lint <file> [--ruleset <file>] [--reporter human|json|junit] [--output <file>]';

const BYTE_ORDER_MARK = 0xfeff;

export interface SpecLintDeps {
  readText?: (file: string) => Promise<string>;
  /** The rules file a check of `file` is made with; `named` is the one the person named, if any. */
  rulesFile?: (file: string, named: string | undefined) => Promise<CheckRulesFile | null>;
  askRules?: RulesAsk;
  writeText?: (file: string, text: string) => Promise<void>;
  /** One line to the error stream. */
  say?: (line: string) => void;
  now?: () => number;
}

interface SpecLintAsk {
  file: string;
  ruleset?: string;
  reporter: Reporter;
  output?: string;
}

function readUtf8(file: string): Promise<string> {
  return readFile(file, 'utf8');
}

function writeUtf8(file: string, text: string): Promise<void> {
  return writeFile(file, text, 'utf8');
}

function sayOnErrorStream(line: string): void {
  process.stderr.write(`${line}\n`);
}

function why(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function parseSpecLintArgs(argv: readonly string[]): SpecLintAsk {
  let values: { json?: boolean; reporter?: string; output?: string; ruleset?: string };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({
      args: [...argv],
      options: {
        json: { type: 'boolean' },
        reporter: { type: 'string' },
        output: { type: 'string' },
        ruleset: { type: 'string' },
      },
      allowPositionals: true,
    }));
  } catch (err) {
    throw new UsageError(why(err));
  }
  const [file, extra] = positionals;
  if (file === undefined || extra !== undefined) throw new UsageError(SPEC_LINT_USAGE);
  const reporter = reporterFor(values.reporter, values.json === true);
  return {
    file,
    reporter,
    ...(values.ruleset !== undefined ? { ruleset: values.ruleset } : {}),
    ...(values.output !== undefined ? { output: values.output } : {}),
  };
}

export async function commandSpecLint(argv: readonly string[], deps: SpecLintDeps = {}): Promise<string[]> {
  const { file, ruleset, reporter, output } = parseSpecLintArgs(argv);

  let fileText: string;
  try {
    fileText = await (deps.readText ?? readUtf8)(file);
  } catch (err) {
    throw new UsageError(`cannot read ${file}: ${why(err)}`);
  }
  const text = fileText.charCodeAt(0) === BYTE_ORDER_MARK ? fileText.slice(1) : fileText;
  const format = toldSpecFormat(file, text);
  const rulesFileLookedFor = ruleset !== undefined || ruledFormatOf(format) !== null;
  const rulesFile = rulesFileLookedFor ? await (deps.rulesFile ?? rulesFileOfCheck)(file, ruleset) : null;

  const now = deps.now ?? Date.now;
  const startedAt = now();
  const check = await checkSpecText(text, format, rulesFile, deps.askRules ?? askOwnRulesRoom);
  const report: SpecLintReport = {
    file,
    text,
    problems: check.problems,
    rules: check.rules,
    rulesFile: check.rulesFile,
    rulesGiveUpAfterMs: RULES_GIVE_UP_AFTER_MS,
    startedAt,
    durationMs: now() - startedAt,
  };
  const lines = specLintReportLines(reporter, report);
  const verdict = specLintVerdict(report);

  if (output === undefined) {
    if (verdict !== null) throw new OperationFailedError(verdict, lines);
    return lines;
  }

  try {
    await (deps.writeText ?? writeUtf8)(output, `${lines.join('\n')}\n`);
  } catch (err) {
    throw new UsageError(`cannot write ${output}: ${why(err)}`);
  }
  const say = deps.say ?? sayOnErrorStream;
  if (!rulesBroughtNoAnswer(report.rules)) say(specLintSummaryLine(report));
  say(`${reporter} report written to ${output}`);
  if (verdict !== null) throw new OperationFailedError(verdict);
  return [];
}
