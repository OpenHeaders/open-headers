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
 * the problems last and saying the built-in rules checked the file, and
 * the verdict alone on the error stream.
 *
 * Then the same spec is checked with a rules file (`--ruleset`): the
 * room is handed a second text there, and makes that file's rules
 * inside the artifact. It passes with the house rule's finding at its
 * line and column beside the built-in one, and the counting line saying
 * the rules file's rules checked the file.
 *
 * Then a Protobuf text that does not read and a GraphQL schema that
 * defines a type twice are checked: those formats have no rules, and the
 * app's own readers check them inside the artifact. Each passes with
 * the reader's error at its line and column, exit 1, and a counting
 * line that names no rules.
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
import {
  GRAPHQL_ERROR_PLACE,
  GRAPHQL_TEXT,
  HOUSE_RULE,
  HOUSE_RULE_PLACE,
  HOUSE_RULES_TEXT,
  PROTO_ERROR_PLACE,
  PROTO_TEXT,
  SCHEMA_RULE,
  SCHEMA_RULE_PLACE,
  SPEC_TEXT,
} from './probe-spec.mjs';

const SPEC_FILE = 'notes.yaml';
const RULES_FILE = 'house.yaml';
const PROTO_FILE = 'notes.proto';
const GRAPHQL_FILE = 'notes.graphql';

/** One run of `spec lint` on `file` in the probe's folder: its exit code, its lines and what it said on the error stream. */
function lintIn(folder, configHome, command, args, file, flags) {
  const lint = spawnSync(command, [...args, 'spec', 'lint', file, ...flags], {
    cwd: folder,
    encoding: 'utf-8',
    env: { OH_TELEMETRY: '0', OH_NO_UPDATE_CHECK: '1', XDG_CONFIG_HOME: configHome },
  });
  if (lint.error) return { fault: `oh spec lint did not start: ${lint.error.message}` };
  return { status: lint.status, verdict: lint.stderr.trim(), lines: lint.stdout.trimEnd().split('\n') };
}

function builtInRulesFault({ fault, status, verdict, lines }) {
  if (fault) return fault;
  if (!lines.some((line) => line.startsWith(`${SPEC_FILE}:${SCHEMA_RULE_PLACE} error ${SCHEMA_RULE} `))) {
    return (
      `oh spec lint (exit ${status}) did not list the finding of ${SCHEMA_RULE} at ${SCHEMA_RULE_PLACE} — ` +
      `the build did not check the spec in a room of its own: ${verdict === '' ? 'nothing on its error stream' : verdict}`
    );
  }
  if (status !== 1) return `oh spec lint exited ${status} on a spec with an error, expected 1: ${verdict}`;
  const last = lines.at(-1) ?? '';
  if (!last.startsWith(`${SPEC_FILE} — 1 error · `)) {
    return `oh spec lint did not end its lines with the count of the problems: ${last}`;
  }
  if (!last.endsWith(' · built-in rules')) return `oh spec lint did not say the built-in rules checked the file: ${last}`;
  if (verdict !== `oh: 1 error in ${SPEC_FILE}`) return `oh spec lint said another verdict on its error stream: ${verdict}`;
  return null;
}

function rulesFileFault({ fault, status, verdict, lines }) {
  if (fault) return fault;
  if (!lines.some((line) => line.startsWith(`${SPEC_FILE}:${HOUSE_RULE_PLACE} error ${HOUSE_RULE} `))) {
    return (
      `oh spec lint --ruleset (exit ${status}) did not list the finding of ${HOUSE_RULE} at ${HOUSE_RULE_PLACE} — ` +
      `the build did not check the spec against the rules file: ${verdict === '' ? 'nothing on its error stream' : verdict}`
    );
  }
  if (!lines.some((line) => line.startsWith(`${SPEC_FILE}:${SCHEMA_RULE_PLACE} error ${SCHEMA_RULE} `))) {
    return `oh spec lint --ruleset did not list the finding of ${SCHEMA_RULE}, a rule of the set the rules file extends`;
  }
  if (status !== 1) return `oh spec lint --ruleset exited ${status} on a spec with errors, expected 1: ${verdict}`;
  const last = lines.at(-1) ?? '';
  if (!last.startsWith(`${SPEC_FILE} — 2 errors · `) || !last.endsWith(` · rules file ${RULES_FILE}`)) {
    return `oh spec lint --ruleset did not end its lines with the count and the rules file: ${last}`;
  }
  if (verdict !== `oh: 2 errors in ${SPEC_FILE}`) {
    return `oh spec lint --ruleset said another verdict on its error stream: ${verdict}`;
  }
  return null;
}

/** What is wrong with a run on a text of a format that has no rules, whose own reader stops at `place`. */
function ownReaderFault({ fault, status, verdict, lines }, file, place) {
  if (fault) return fault;
  if (!lines.some((line) => line.startsWith(`${file}:${place} error `))) {
    return (
      `oh spec lint ${file} (exit ${status}) did not list its reader's error at ${place} — ` +
      `the build did not check the file with the reader its name picks: ${lines[0] ?? 'no line'}`
    );
  }
  if (status !== 1) return `oh spec lint ${file} exited ${status} on a text with an error, expected 1: ${verdict}`;
  const last = lines.at(-1) ?? '';
  if (last !== `${file} — 1 error`) {
    return `oh spec lint ${file} did not end its lines with the count alone, no rules named: ${last}`;
  }
  if (verdict !== `oh: 1 error in ${file}`) return `oh spec lint ${file} said another verdict on its error stream: ${verdict}`;
  return null;
}

/**
 * Runs `command` with `args` and `spec lint` after them: on the probes'
 * spec with the built-in rules and then with a rules file, then on a
 * Protobuf and a GraphQL text, and answers what is wrong with the
 * command as one sentence, or `null`.
 */
export function probeSpecLint(command, args) {
  const folder = mkdtempSync(path.join(os.tmpdir(), 'oh-lint-verify-folder-'));
  writeFileSync(path.join(folder, SPEC_FILE), SPEC_TEXT);
  writeFileSync(path.join(folder, RULES_FILE), HOUSE_RULES_TEXT);
  writeFileSync(path.join(folder, PROTO_FILE), PROTO_TEXT);
  writeFileSync(path.join(folder, GRAPHQL_FILE), GRAPHQL_TEXT);
  const configHome = mkdtempSync(path.join(os.tmpdir(), 'oh-lint-verify-config-'));

  const builtIn = lintIn(folder, configHome, command, args, SPEC_FILE, []);
  const withRulesFile = lintIn(folder, configHome, command, args, SPEC_FILE, ['--ruleset', RULES_FILE]);
  const protobuf = lintIn(folder, configHome, command, args, PROTO_FILE, []);
  const graphql = lintIn(folder, configHome, command, args, GRAPHQL_FILE, []);
  rmSync(folder, { recursive: true, force: true });
  rmSync(configHome, { recursive: true, force: true });

  return (
    builtInRulesFault(builtIn) ??
    rulesFileFault(withRulesFile) ??
    ownReaderFault(protobuf, PROTO_FILE, PROTO_ERROR_PLACE) ??
    ownReaderFault(graphql, GRAPHQL_FILE, GRAPHQL_ERROR_PLACE)
  );
}
