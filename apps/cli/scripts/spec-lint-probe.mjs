/**
 * The pack scripts' probe of `oh spec lint` — the command a person
 * types, run in the exact artifact that ships, on a spec with an
 * example its own schema refuses (`./probe-spec.mjs`).
 *
 * It is the one guard that a build starts ITSELF as the rules' room.
 * The command's check runs in a second process of the same build,
 * started by what the build's constant says it is (`src/build-kind.ts`,
 * `src/self-start.ts`): one executable with the word alone, a script
 * handed back to its Node. A constant that is wrong for an artifact
 * builds and answers every other probe; only the command, run inside
 * it, comes back without its findings.
 *
 * It passes with the command's whole contract on that spec: exit 1, the
 * schema rule's finding at its line and column, the line that counts
 * the problems last, and the verdict alone on the error stream.
 *
 * A red here stays offline: a room started wrongly is refused above the
 * command line's boots (`./rules-room-probe.mjs` holds that, and each
 * pack script runs it first), and the run's folder is a fresh one, so a
 * Node handed the word as a script finds none to run.
 */

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { SCHEMA_RULE, SCHEMA_RULE_PLACE, SPEC_TEXT } from './probe-spec.mjs';

const SPEC_FILE = 'notes.yaml';

/**
 * Runs `command` with `args` and `spec lint` on the probes' spec after
 * them, and answers what is wrong with the command as one sentence, or
 * `null`.
 */
export function probeSpecLint(command, args) {
  const folder = mkdtempSync(path.join(os.tmpdir(), 'oh-lint-verify-folder-'));
  writeFileSync(path.join(folder, SPEC_FILE), SPEC_TEXT);
  const configHome = mkdtempSync(path.join(os.tmpdir(), 'oh-lint-verify-config-'));

  const lint = spawnSync(command, [...args, 'spec', 'lint', SPEC_FILE], {
    cwd: folder,
    encoding: 'utf-8',
    env: { OH_TELEMETRY: '0', OH_NO_UPDATE_CHECK: '1', XDG_CONFIG_HOME: configHome },
  });
  rmSync(folder, { recursive: true, force: true });
  rmSync(configHome, { recursive: true, force: true });

  if (lint.error) return `oh spec lint did not start: ${lint.error.message}`;
  const verdict = lint.stderr.trim();
  const lines = lint.stdout.trimEnd().split('\n');
  if (!lines.some((line) => line.startsWith(`${SPEC_FILE}:${SCHEMA_RULE_PLACE} error ${SCHEMA_RULE} `))) {
    return (
      `oh spec lint (exit ${lint.status}) did not list the finding of ${SCHEMA_RULE} at ${SCHEMA_RULE_PLACE} — ` +
      `the build did not check the spec in a room of its own: ${verdict === '' ? 'nothing on its error stream' : verdict}`
    );
  }
  if (lint.status !== 1) return `oh spec lint exited ${lint.status} on a spec with an error, expected 1: ${verdict}`;
  if (!(lines.at(-1) ?? '').startsWith(`${SPEC_FILE} — 1 error · `)) {
    return `oh spec lint did not end its lines with the count of the problems: ${lines.at(-1)}`;
  }
  if (verdict !== `oh: 1 error in ${SPEC_FILE}`) return `oh spec lint said another verdict on its error stream: ${verdict}`;
  return null;
}
