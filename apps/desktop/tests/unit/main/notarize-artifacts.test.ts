/**
 * Behavior of `scripts/build/notarize-artifacts.js` around Apple's notary
 * service: an upload and a wait as two calls, a dropped wait taken up again
 * by the submission's id, and a staple only for an accepted submission.
 * Run as a child process against a stand-in `xcrun` on the PATH; Apple's
 * service is never reached.
 */

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = path.resolve(__dirname, '../../../scripts/build/notarize-artifacts.js');

const FAKE_XCRUN = `#!/bin/sh
echo "$1 $2 $3" >> "$OH_TEST_CALLS"
case "$1 $2" in
  "notarytool submit")
    echo 'Successfully uploaded file'
    echo '{"id":"sub-1","message":"Successfully uploaded file"}'
    ;;
  "notarytool wait")
    n=$(cat "$OH_TEST_WAITS" 2>/dev/null || echo 0)
    n=$((n + 1))
    echo "$n" > "$OH_TEST_WAITS"
    if [ "$n" -le "$OH_TEST_DROPS" ]; then
      echo 'Error: The Internet connection appears to be offline.' >&2
      exit 69
    fi
    echo 'Current status: In Progress...'
    echo "{\\"id\\":\\"sub-1\\",\\"status\\":\\"$OH_TEST_STATUS\\"}"
    [ "$OH_TEST_STATUS" = Accepted ] || exit 1
    ;;
  "notarytool log") echo '{"issues":[]}' ;;
esac
`;

const RUNNER = `
Object.defineProperty(process, 'platform', { value: 'darwin' });
const hook = require(process.argv[1]);
const run = process.env.OH_TEST_MODE === 'wait'
  ? hook.waitForSubmission('sub-1', 0)
  : hook.default({ artifactPaths: process.argv.slice(2) });
run.then(
  (result) => process.stdout.write(JSON.stringify({ result })),
  (error) => { process.stderr.write(error.message); process.exit(1); },
);
`;

let workDir: string | null = null;

afterEach(() => {
  if (workDir) rmSync(workDir, { recursive: true, force: true });
  workDir = null;
});

function run(options: { mode: 'wait' | 'hook'; drops: number; status: string; artifacts?: string[] }) {
  workDir = mkdtempSync(path.join(tmpdir(), 'oh-notarize-'));
  const xcrun = path.join(workDir, 'xcrun');
  writeFileSync(xcrun, FAKE_XCRUN);
  chmodSync(xcrun, 0o755);
  const calls = path.join(workDir, 'calls.txt');
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: `${workDir}${path.delimiter}${process.env.PATH}`,
    APPLE_ID: 'john.doe@openheaders.io',
    APPLE_APP_SPECIFIC_PASSWORD: 'app-password',
    APPLE_TEAM_ID: 'TEAM123',
    OH_TEST_CALLS: calls,
    OH_TEST_WAITS: path.join(workDir, 'waits.txt'),
    OH_TEST_DROPS: String(options.drops),
    OH_TEST_STATUS: options.status,
    OH_TEST_MODE: options.mode,
  };
  delete env.CSC_IDENTITY_AUTO_DISCOVERY;
  const child = spawnSync(process.execPath, ['-e', RUNNER, SCRIPT, ...(options.artifacts ?? [])], {
    encoding: 'utf8',
    env,
  });
  const called = existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n') : [];
  return { status: child.status, stdout: child.stdout, stderr: child.stderr, called };
}

describe.skipIf(process.platform === 'win32')('notarize-artifacts', () => {
  it('takes a dropped wait up again by the submission id until Apple answers', () => {
    const result = run({ mode: 'wait', drops: 2, status: 'Accepted' });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({ result: 'Accepted' });
    expect(result.called).toEqual(['notarytool wait sub-1', 'notarytool wait sub-1', 'notarytool wait sub-1']);
  });

  it('gives up after five waits that end without an answer', () => {
    const result = run({ mode: 'wait', drops: 9, status: 'Accepted' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('The wait for notarization sub-1 ended 5 times');
    expect(result.called).toHaveLength(5);
  });

  it('uploads, waits and staples a dmg Apple accepts', () => {
    const result = run({
      mode: 'hook',
      drops: 0,
      status: 'Accepted',
      artifacts: ['/dist/OpenHeaders.dmg', '/dist/OpenHeaders.zip'],
    });

    expect(result.status).toBe(0);
    expect(result.called).toEqual([
      'notarytool submit /dist/OpenHeaders.dmg',
      'notarytool wait sub-1',
      'stapler staple /dist/OpenHeaders.dmg',
    ]);
  });

  it('fails on a submission Apple did not accept, with its log read and nothing stapled', () => {
    const result = run({ mode: 'hook', drops: 0, status: 'Invalid', artifacts: ['/dist/OpenHeaders.dmg'] });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Notarization of /dist/OpenHeaders.dmg ended Invalid (submission sub-1)');
    expect(result.called).toEqual([
      'notarytool submit /dist/OpenHeaders.dmg',
      'notarytool wait sub-1',
      'notarytool log sub-1',
    ]);
  });
});
