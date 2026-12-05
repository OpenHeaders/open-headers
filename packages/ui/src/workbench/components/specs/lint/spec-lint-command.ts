/**
 * The command that checks a spec's file outside the app, as a person
 * types it — it rides raw in every language — and the line that runs it
 * on one spec's file from the workspace folder's root.
 *
 * A spec's path and its file's name are free text: a teammate, an import
 * or a pulled folder sets them, and the line is pasted into a shell. So
 * the line names the file only where its path is one plain, relative
 * word, as every path the app makes is: letters, digits, `.`, `_`, `-`
 * and `/`, no `-` first (a command reads it as an option), no `/` first
 * and no `..` part. Any other path is held back: the line carries the
 * command's own word for a file, which a shell refuses to run, and
 * nothing is quoted.
 */

export const SPEC_LINT_COMMAND = 'oh spec lint';

/** What stands for the file where its path is held back: the word of the command's own usage line. */
export const SPEC_LINT_FILE_PLACEHOLDER = '<file>';

export interface SpecLintCommandLine {
  line: string;
  /** Whether the line names the spec's own file; false where its path is held back. */
  namesFile: boolean;
}

const PLAIN_RELATIVE_PATH = /^[A-Za-z0-9._][A-Za-z0-9._/-]*$/;

function readsAsOnePlainWord(path: string): boolean {
  return PLAIN_RELATIVE_PATH.test(path) && !path.split('/').includes('..');
}

/**
 * @param specPath the spec's folder, from the workspace folder's root
 * @param rootFileName the spec's root file, under the name it is saved with
 */
export function specLintCommandLine(specPath: string, rootFileName: string): SpecLintCommandLine {
  const path = `${specPath}/${rootFileName}`;
  const namesFile = readsAsOnePlainWord(path);
  return { line: `${SPEC_LINT_COMMAND} ${namesFile ? path : SPEC_LINT_FILE_PLACEHOLDER}`, namesFile };
}
