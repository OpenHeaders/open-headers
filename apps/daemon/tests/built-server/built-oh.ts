/**
 * The built command line (`apps/cli/dist/cli.js`) run against a host as
 * a person at a terminal runs it: one command, its exit code and the
 * lines it printed. It reads none of the caller's `OH_` variables nor a
 * runner's `FORCE_COLOR` (it outranks `NO_COLOR`, and Node says so in a
 * line of its own), keeps its config in a scratch folder of its own and
 * reports nothing outward.
 *
 * Requires `pnpm --filter @openheaders/cli build`; a suite skips on
 * `BUILT_OH` not being there.
 */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export const BUILT_OH = path.resolve(__dirname, '../../../cli/dist/cli.js');

export interface OhRun {
  /** Its exit code; `null` where a signal ended it. */
  exit: number | null;
  /** What it printed, on either stream: each line trimmed, none empty. */
  lines: string[];
}

export interface BuiltOh {
  /** One command against the host at `origin`, as the bearer of `token`. */
  run(origin: string, token: string, ...command: string[]): Promise<OhRun>;
  /** The scratch folder removed. */
  remove(): void;
}

export function builtOh(): BuiltOh {
  const home = mkdtempSync(path.join(os.tmpdir(), 'oh-built-oh-'));
  const inherited = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('OH_') && name !== 'FORCE_COLOR'),
  );
  return {
    run: (origin, token, ...command) =>
      new Promise<OhRun>((resolve, reject) => {
        const child = spawn(process.execPath, [BUILT_OH, ...command], {
          env: {
            ...inherited,
            HOME: home,
            USERPROFILE: home,
            APPDATA: path.join(home, 'AppData', 'Roaming'),
            XDG_CONFIG_HOME: path.join(home, '.config'),
            NO_COLOR: '1',
            OH_DAEMON_URL: origin,
            OH_TOKEN: token,
            OH_TELEMETRY: '0',
            OH_NO_UPDATE_CHECK: '1',
          },
        });
        const printed: string[] = [];
        for (const stream of [child.stdout, child.stderr]) {
          stream.on('data', (chunk: Buffer) => printed.push(chunk.toString()));
        }
        child.once('error', reject);
        child.once('close', (exit) => {
          const lines = printed
            .join('')
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line !== '');
          resolve({ exit, lines });
        });
      }),
    remove: () => rmSync(home, { recursive: true, force: true }),
  };
}
