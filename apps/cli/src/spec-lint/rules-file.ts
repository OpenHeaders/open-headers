/**
 * The rules file a check is made with (the specs UX plan, the rulings
 * of S5d4): the one a person names with `--ruleset`, else the one of
 * the workspace the checked file is in (`./rules-file-place`), else
 * none — the built-in rules alone.
 *
 * A named file that cannot be read, and a found one that stands and
 * cannot be, end the command as a file that cannot be read: the check
 * that would be made is not the one asked for, and no report is made of
 * it. A found file that is a link is not read through
 * (`./rules-file-text`) and is said the same way, with the way out — a
 * person who means it names it.
 *
 * A report names the file as the person would: a named one as typed, a
 * found one from the folder `oh` is run in.
 */

import * as nodePath from 'node:path';
import { UsageError } from '../exit-codes';
import { workspaceRulesFilePlace } from './rules-file-place';
import {
  type FoundRulesFileRead,
  type NamedRulesFileRead,
  readFoundRulesFile,
  readNamedRulesFile,
} from './rules-file-text';

export interface CheckRulesFile {
  /** The file as a report names it. */
  path: string;
  text: string;
}

export interface RulesFileDeps {
  place?: (file: string) => Promise<string | null>;
  readNamed?: (file: string) => Promise<NamedRulesFileRead>;
  readFound?: (file: string) => Promise<FoundRulesFileRead>;
  /** The folder `oh` is run in, and the platform's path functions. */
  cwd?: string;
  paths?: nodePath.PlatformPath;
}

function cannotRead(path: string, why: string): UsageError {
  return new UsageError(`cannot read the spec rules ${path}: ${why}`);
}

/**
 * @param file the spec file that is checked
 * @param named the rules file the person named, if any
 */
export async function rulesFileOfCheck(
  file: string,
  named: string | undefined,
  deps: RulesFileDeps = {},
): Promise<CheckRulesFile | null> {
  if (named !== undefined) {
    const read = await (deps.readNamed ?? readNamedRulesFile)(named);
    if (read.kind !== 'text') throw cannotRead(named, read.why);
    return { path: named, text: read.text };
  }

  const found = await (deps.place ?? workspaceRulesFilePlace)(file);
  if (found === null) return null;
  const path = (deps.paths ?? nodePath).relative(deps.cwd ?? process.cwd(), found);
  const read = await (deps.readFound ?? readFoundRulesFile)(found);
  switch (read.kind) {
    case 'text':
      return { path, text: read.text };
    case 'absent':
      return null;
    case 'link':
      throw new UsageError(`the spec rules ${path} are a link and are not read: name them with --ruleset`);
    case 'unread':
      throw cannotRead(path, read.why);
  }
}
