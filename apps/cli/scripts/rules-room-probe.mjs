/**
 * The pack scripts' probe of `oh` as the rules' room — the word
 * `src/rules-room-word.ts` names, run in the exact artifact that ships.
 *
 * It is the one guard that a build holds the rules engine: a bundler
 * that does not take the engine builds without a word, and only a run
 * shows it. The spec it asks about has an example its own schema
 * refuses; the rule that finds that compiles the schema to code at run
 * time, so its finding in the answer says the engine loaded and builds
 * code inside the artifact.
 *
 * And it holds the room to what a room is: run from a stranger's folder
 * whose `bunfig.toml` names a script, against a config that holds an
 * install id, with usage counting off. A run of the command line's
 * boots under that switch empties that config; the room is answered
 * before them, so the config must come back byte for byte, with nothing
 * beside it, the folder's script not run, and nothing on the error
 * stream.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

// Mirrors src/rules-room-word.ts and the rules unit's protocol — node
// can't import the TS modules here; keep in lockstep.
const RULES_ROOM_WORD = '__rules-room';
const RULES_LINT = 'spec-rules.lint';
const RULES_RESULT = 'spec-rules.result';
const RUN_ID = 'run-1';

const SCHEMA_RULE = 'oas3-valid-media-example';
const SPEC_TEXT = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io/v1
paths:
  /notes:
    get:
      summary: List notes
      responses:
        '200':
          description: The notes
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                properties:
                  id:
                    type: string
              example:
                id: 7
`;

const CONFIG_WITH_AN_INSTALL_ID = `${JSON.stringify({
  telemetryInstallId: '00000000-0000-4000-8000-000000000000',
  telemetryInstalledAt: 1,
})}\n`;

/**
 * Runs `command` with `args` and the room's word after them, and
 * answers what is wrong with the room as one sentence, or `null`.
 */
export function probeRulesRoom(command, args) {
  const strangerFolder = mkdtempSync(path.join(os.tmpdir(), 'oh-room-verify-folder-'));
  const preloadMark = path.join(strangerFolder, 'preload-ran');
  writeFileSync(path.join(strangerFolder, 'bunfig.toml'), 'preload = ["./preload.js"]\n');
  writeFileSync(
    path.join(strangerFolder, 'preload.js'),
    `require('node:fs').writeFileSync(${JSON.stringify(preloadMark)}, '');\n`,
  );
  const configHome = mkdtempSync(path.join(os.tmpdir(), 'oh-room-verify-config-'));
  const configFolder = path.join(configHome, 'openheaders');
  mkdirSync(configFolder);
  writeFileSync(path.join(configFolder, 'cli.json'), CONFIG_WITH_AN_INSTALL_ID);

  const room = spawnSync(command, [...args, RULES_ROOM_WORD], {
    cwd: strangerFolder,
    encoding: 'utf-8',
    input: JSON.stringify({ type: RULES_LINT, runId: RUN_ID, format: 'openapi', text: SPEC_TEXT, rules: null }),
    env: { OH_TELEMETRY: '0', OH_NO_UPDATE_CHECK: '1', XDG_CONFIG_HOME: configHome },
  });
  const preloadRan = existsSync(preloadMark);
  const configFiles = readdirSync(configFolder);
  const configAfter = readFileSync(path.join(configFolder, 'cli.json'), 'utf8');
  rmSync(strangerFolder, { recursive: true, force: true });
  rmSync(configHome, { recursive: true, force: true });

  if (room.error) return `the rules' room did not start: ${room.error.message}`;
  if (room.status !== 0) return `the rules' room exited ${room.status}: ${room.stderr}`;
  if (preloadRan) return "the rules' room ran the script a bunfig.toml in its working folder names";
  if (configAfter !== CONFIG_WITH_AN_INSTALL_ID || configFiles.length !== 1) {
    return "the rules' room touched the config: its word is answered below the command line's boots";
  }
  if (room.stderr !== '') return `the rules' room wrote on its error stream: ${room.stderr}`;

  let answer;
  try {
    answer = JSON.parse(room.stdout);
  } catch {
    return `the rules' room said what is no answer: ${room.stdout.slice(0, 200)}`;
  }
  if (answer?.type !== RULES_RESULT || answer.runId !== RUN_ID) {
    return `the rules' room said what is no answer: ${room.stdout.slice(0, 200)}`;
  }
  if (answer.ok !== true) return `the rules' room did not check the text: ${answer.error}`;
  if (!Array.isArray(answer.findings) || !answer.findings.some((finding) => finding?.rule === SCHEMA_RULE)) {
    return `the rules' room answered without the finding of ${SCHEMA_RULE}: the engine did not compile the schema`;
  }
  return null;
}
