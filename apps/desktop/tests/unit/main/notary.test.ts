/**
 * The mac build's way to Apple's notary service (`scripts/build/notary.js`)
 * and the two hooks that take it: the .app after signing (`notarize.js`),
 * each pkg and dmg once they exist (`notarize-artifacts.js`). An upload and
 * a wait are two calls, a dropped wait is taken up again by the
 * submission's id, an upload and a staple that fail are made again, and a
 * staple is made only for an accepted submission.
 * Run as a child process against a stand-in `xcrun` and `ditto` on the
 * PATH; Apple's service is never reached.
 */

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPTS = path.resolve(__dirname, '../../../scripts/build');

const FAKE_XCRUN = `#!/bin/sh
echo "$1 $2 $3" >> "$OH_TEST_CALLS"
count() {
  n=$(cat "$OH_TEST_DIR/$1" 2>/dev/null || echo 0)
  n=$((n + 1))
  echo "$n" > "$OH_TEST_DIR/$1"
}
offline() {
  echo 'Error: The Internet connection appears to be offline.' >&2
  exit 69
}
case "$1 $2" in
  "notarytool submit")
    count uploads
    [ "$n" -le "$OH_TEST_UPLOAD_DROPS" ] && offline
    echo 'Successfully uploaded file'
    echo '{"id":"sub-1","message":"Successfully uploaded file"}'
    ;;
  "notarytool wait")
    count waits
    [ "$n" -le "$OH_TEST_WAIT_DROPS" ] && offline
    echo 'Current status: In Progress...'
    echo "{\\"id\\":\\"sub-1\\",\\"status\\":\\"$OH_TEST_STATUS\\"}"
    [ "$OH_TEST_STATUS" = Accepted ] || exit 1
    ;;
  "notarytool log") echo '{"issues":[]}' ;;
  "stapler staple")
    count staples
    [ "$n" -le "$OH_TEST_STAPLE_DROPS" ] && offline
    ;;
esac
exit 0
`;

const FAKE_DITTO = `#!/bin/sh
echo "ditto $5 in $(basename "$PWD")" >> "$OH_TEST_CALLS"
: > "$6"
`;

const RUNNER = `
Object.defineProperty(process, 'platform', { value: 'darwin' });
const [scripts, ...rest] = process.argv.slice(1);
const mode = process.env.OH_TEST_MODE;
const run =
  mode === 'wait' ? require(scripts + '/notary.js').waitForSubmission('sub-1', 0)
  : mode === 'notarize' ? require(scripts + '/notary.js').notarize(rest[0], rest[1], 0)
  : mode === 'artifacts' ? require(scripts + '/notarize-artifacts.js')({ artifactPaths: rest })
  : require(scripts + '/notarize.js')({
      appOutDir: rest[0],
      packager: {
        platform: 'mac',
        appInfo: { productFilename: 'OpenHeaders', info: { _configuration: { appId: 'io.openheaders' } } },
      },
    });
run.then(
  (result) => process.stdout.write(JSON.stringify({ result })),
  (error) => { process.stderr.write(error.message); process.exit(1); },
);
`;

interface Drops {
  upload?: number;
  wait?: number;
  staple?: number;
}

let workDir: string | null = null;

afterEach(() => {
  if (workDir) rmSync(workDir, { recursive: true, force: true });
  workDir = null;
});

function newWorkDir(): string {
  workDir = mkdtempSync(path.join(tmpdir(), 'oh-notary-test-'));
  return workDir;
}

function run(options: {
  mode: 'wait' | 'notarize' | 'artifacts' | 'app';
  status?: string;
  drops?: Drops;
  args?: string[];
}) {
  const dir = workDir ?? newWorkDir();
  for (const [name, script] of [
    ['xcrun', FAKE_XCRUN],
    ['ditto', FAKE_DITTO],
  ]) {
    writeFileSync(path.join(dir, name), script);
    chmodSync(path.join(dir, name), 0o755);
  }
  const calls = path.join(dir, 'calls.txt');
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: `${dir}${path.delimiter}${process.env.PATH}`,
    APPLE_ID: 'john.doe@openheaders.io',
    APPLE_APP_SPECIFIC_PASSWORD: 'app-password',
    APPLE_TEAM_ID: 'TEAM123',
    OH_TEST_DIR: dir,
    OH_TEST_CALLS: calls,
    OH_TEST_UPLOAD_DROPS: String(options.drops?.upload ?? 0),
    OH_TEST_WAIT_DROPS: String(options.drops?.wait ?? 0),
    OH_TEST_STAPLE_DROPS: String(options.drops?.staple ?? 0),
    OH_TEST_STATUS: options.status ?? 'Accepted',
    OH_TEST_MODE: options.mode,
  };
  delete env.CSC_IDENTITY_AUTO_DISCOVERY;
  const child = spawnSync(process.execPath, ['-e', RUNNER, SCRIPTS, ...(options.args ?? [])], {
    encoding: 'utf8',
    env,
  });
  const called = existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n') : [];
  return { status: child.status, stdout: child.stdout, stderr: child.stderr, called };
}

describe.skipIf(process.platform === 'win32')("the way to Apple's notary service", () => {
  it('takes a dropped wait up again by the submission id until Apple answers', () => {
    const result = run({ mode: 'wait', drops: { wait: 2 } });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({ result: 'Accepted' });
    expect(result.called).toEqual(['notarytool wait sub-1', 'notarytool wait sub-1', 'notarytool wait sub-1']);
  });

  it('gives up after five waits that end without an answer', () => {
    const result = run({ mode: 'wait', drops: { wait: 9 } });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("The wait for notarization sub-1 ended without Apple's answer, 5 times");
    expect(result.called).toHaveLength(5);
  });

  it('makes an upload that returned no id, and a staple that failed, again', () => {
    const result = run({
      mode: 'notarize',
      drops: { upload: 1, wait: 1, staple: 1 },
      args: ['/tmp/OpenHeaders.zip', '/dist/OpenHeaders.app'],
    });

    expect(result.status).toBe(0);
    expect(result.called).toEqual([
      'notarytool submit /tmp/OpenHeaders.zip',
      'notarytool submit /tmp/OpenHeaders.zip',
      'notarytool wait sub-1',
      'notarytool wait sub-1',
      'stapler staple /dist/OpenHeaders.app',
      'stapler staple /dist/OpenHeaders.app',
    ]);
  });

  it('gives up after three uploads that return no id, with nothing waited for', () => {
    const result = run({ mode: 'notarize', drops: { upload: 9 }, args: ['/dist/OpenHeaders.dmg'] });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('The upload of /dist/OpenHeaders.dmg');
    expect(result.stderr).toContain('returned no submission id, 3 times');
    expect(result.called).toEqual([
      'notarytool submit /dist/OpenHeaders.dmg',
      'notarytool submit /dist/OpenHeaders.dmg',
      'notarytool submit /dist/OpenHeaders.dmg',
    ]);
  });
});

describe.skipIf(process.platform === 'win32')('notarize-artifacts', () => {
  it('uploads, waits and staples a dmg Apple accepts', () => {
    const result = run({ mode: 'artifacts', args: ['/dist/OpenHeaders.dmg', '/dist/OpenHeaders.zip'] });

    expect(result.status).toBe(0);
    expect(result.called).toEqual([
      'notarytool submit /dist/OpenHeaders.dmg',
      'notarytool wait sub-1',
      'stapler staple /dist/OpenHeaders.dmg',
    ]);
  });

  it('fails on a submission Apple did not accept, with its log read and nothing stapled', () => {
    const result = run({ mode: 'artifacts', status: 'Invalid', args: ['/dist/OpenHeaders.dmg'] });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Notarization of /dist/OpenHeaders.dmg ended Invalid (submission sub-1)');
    expect(result.called).toEqual([
      'notarytool submit /dist/OpenHeaders.dmg',
      'notarytool wait sub-1',
      'notarytool log sub-1',
    ]);
  });
});

describe.skipIf(process.platform === 'win32')('notarize, the .app after signing', () => {
  function appOutDir(): { outDir: string; app: string } {
    const outDir = path.join(newWorkDir(), 'mac');
    const app = path.join(outDir, 'OpenHeaders.app');
    mkdirSync(app, { recursive: true });
    return { outDir, app };
  }

  it('zips the bundle, uploads the zip, waits, and staples the bundle itself', () => {
    const { outDir, app } = appOutDir();
    const result = run({ mode: 'app', args: [outDir] });

    expect(result.status).toBe(0);
    expect(result.called).toHaveLength(4);
    const [zipped, uploaded, waited, stapled] = result.called;
    expect(zipped).toBe('ditto OpenHeaders.app in mac');
    expect(uploaded).toMatch(/^notarytool submit .+[/]OpenHeaders\.zip$/);
    expect(waited).toBe('notarytool wait sub-1');
    expect(stapled).toBe(`stapler staple ${app}`);
    const zipPath = uploaded.slice('notarytool submit '.length);
    expect(existsSync(path.dirname(zipPath))).toBe(false);
  });

  it('fails on a bundle Apple did not accept, with nothing stapled and the zip removed', () => {
    const { outDir, app } = appOutDir();
    const result = run({ mode: 'app', status: 'Invalid', args: [outDir] });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`Notarization of ${app} ended Invalid (submission sub-1)`);
    expect(result.called.map((call) => call.split(' ').slice(0, 2).join(' '))).toEqual([
      'ditto OpenHeaders.app',
      'notarytool submit',
      'notarytool wait',
      'notarytool log',
    ]);
    const zipPath = result.called[1].slice('notarytool submit '.length);
    expect(existsSync(path.dirname(zipPath))).toBe(false);
  });
});
