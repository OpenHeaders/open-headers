/**
 * Process-level diagnostics — the server's part of what the desktop
 * app's main process installs: an uncaught throw and an unhandled
 * rejection are logged, one line each with the stack in it, and the
 * server keeps serving. With no listener either one ends the process,
 * and not every throw can be caught where it starts: a runtime's own
 * event handler (its recursive folder watch on Linux, when a file takes
 * a watched folder's name) throws outside any call of ours.
 *
 * A line the log pipes cannot take is dropped here too. A pipe closed
 * at its reading end, or a full disk behind a redirect, fails every
 * write as an event of the pipe; unheard, that event is an uncaught
 * throw, whose own line fails the same way, without end. Nowhere is
 * left to say it.
 */

import type { HostLogger } from '@openheaders/core/logger';

const SCOPE = 'process';

/** One of the two pipes the server's log lines are written to. */
export interface LogPipe {
  on(event: 'error', listener: (error: Error) => void): unknown;
}

/** What of `process` is listened to — `process` in the server, a stand-in in a unit test. */
export interface ProcessFaults {
  on(event: 'uncaughtException', listener: (error: Error) => void): unknown;
  on(event: 'unhandledRejection', listener: (reason: unknown) => void): unknown;
  readonly stdout: LogPipe;
  readonly stderr: LogPipe;
}

/** The stack where the thrown value has one — the logger's own rendering of an error is its name and message. */
const withStack = (thrown: unknown): unknown =>
  thrown instanceof Error && thrown.stack !== undefined ? thrown.stack : thrown;

export function installProcessDiagnostics(log: HostLogger, proc: ProcessFaults = process): void {
  proc.stdout.on('error', () => undefined);
  proc.stderr.on('error', () => undefined);
  proc.on('uncaughtException', (error) => log.error(SCOPE, 'uncaughtException', withStack(error)));
  proc.on('unhandledRejection', (reason) => log.error(SCOPE, 'unhandledRejection', withStack(reason)));
}
