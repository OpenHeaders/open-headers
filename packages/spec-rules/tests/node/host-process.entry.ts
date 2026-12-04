/**
 * A host as a process of its own, for what only a whole host shows:
 *
 *   ask <room program>                     asks, and prints the outcome on its output
 *   exit-early <room program> <pid file>   asks, and exits once the room has written its process id
 *
 * The room is a Node program handed as text.
 */

import { existsSync } from 'node:fs';
import { checkInRulesProcess } from '../../src/node/rules-process-client';

const [mode = '', roomProgram = '', pidFile = ''] = process.argv.slice(2);

const outcome = checkInRulesProcess(
  {
    command: process.execPath,
    args: ['--input-type=module', '--eval', roomProgram, pidFile],
    giveUpAfterMs: 60_000,
  },
  'openapi: 3.1.0\n',
  'openapi',
  null,
);

if (mode === 'exit-early') {
  const roomIsUp = setInterval(() => {
    if (!existsSync(pidFile)) return;
    clearInterval(roomIsUp);
    process.exit(0);
  }, 10);
} else {
  process.stdout.write(JSON.stringify(await outcome));
}
