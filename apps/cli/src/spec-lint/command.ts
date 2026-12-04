/**
 * `oh spec lint <file>` — an OpenAPI or AsyncAPI file checked on this
 * machine, with no server: what the file's tab lists in the app, as
 * lines (`./check`, `./lines`). The file is read as UTF-8, and a
 * byte-order mark at its start is no part of its text: an editor counts
 * no column for one, and a place counted with it lands one short.
 *
 * Exit codes, the pipeline's contract: 0 where the file has no problem
 * or none graver than a warning; 1 where it has an error-grade problem,
 * or where the rules brought no answer (given up, or could not run) —
 * the lines are printed first, then the verdict; 2 for a file that
 * cannot be read or a wrong argument.
 */

import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { countSpecProblems } from '@openheaders/core/spec-problems';
import { OperationFailedError, UsageError } from '../exit-codes';
import { checkSpecText, type RulesAsk } from './check';
import { errorsSentence, rulesEndSentence, specProblemLines, specSummaryLine } from './lines';
import { askOwnRulesRoom, RULES_GIVE_UP_AFTER_MS } from './own-rules-room';
import { toldSpecFormat } from './told-format';

const SPEC_LINT_USAGE = 'usage: oh spec lint <file>';

const BYTE_ORDER_MARK = 0xfeff;

export interface SpecLintDeps {
  readText?: (file: string) => Promise<string>;
  askRules?: RulesAsk;
}

function readUtf8(file: string): Promise<string> {
  return readFile(file, 'utf8');
}

export async function commandSpecLint(argv: readonly string[], deps: SpecLintDeps = {}): Promise<string[]> {
  let positionals: string[];
  try {
    ({ positionals } = parseArgs({ args: [...argv], options: {}, allowPositionals: true }));
  } catch (err) {
    throw new UsageError(err instanceof Error ? err.message : String(err));
  }
  const [file, extra] = positionals;
  if (file === undefined || extra !== undefined) throw new UsageError(SPEC_LINT_USAGE);

  let fileText: string;
  try {
    fileText = await (deps.readText ?? readUtf8)(file);
  } catch (err) {
    throw new UsageError(`cannot read ${file}: ${err instanceof Error ? err.message : String(err)}`);
  }
  const text = fileText.charCodeAt(0) === BYTE_ORDER_MARK ? fileText.slice(1) : fileText;

  const check = await checkSpecText(text, toldSpecFormat(text), deps.askRules ?? askOwnRulesRoom);
  const lines = specProblemLines(file, text, check.problems);
  if (check.rulesEnd !== null) {
    throw new OperationFailedError(rulesEndSentence(check.rulesEnd, RULES_GIVE_UP_AFTER_MS), lines);
  }
  lines.push(specSummaryLine(file, check.problems));
  const errors = countSpecProblems(check.problems, 'error');
  if (errors > 0) throw new OperationFailedError(errorsSentence(file, errors), lines);
  return lines;
}
