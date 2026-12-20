/**
 * Process diagnostics — an uncaught throw and an unhandled rejection
 * are one error line each, the stack in the line, and nothing ends the
 * process; a write the log pipes refuse is taken and logs nothing.
 */

import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';

import { createDaemonLogger } from '../../src/logger';
import { installProcessDiagnostics } from '../../src/process-diagnostics';

/** A stand-in for `process`: the diagnostics register on it, never on the test runner's own. */
function install() {
  const out: string[] = [];
  const err: string[] = [];
  const log = createDaemonLogger({
    level: 'info',
    writeOut: (line) => out.push(line),
    writeErr: (line) => err.push(line),
  });
  const proc = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() });
  installProcessDiagnostics(log, proc);
  return { proc, out, err };
}

describe('process-diagnostics', () => {
  it('logs an uncaught throw as one error line that holds its stack', () => {
    const { proc, out, err } = install();
    const thrown = new TypeError('x is not a function');
    proc.emit('uncaughtException', thrown);

    expect(out).toEqual([]);
    expect(err).toHaveLength(1);
    expect(err[0]).toContain('ERROR [process] uncaughtException TypeError: x is not a function');
    expect(err[0]).toContain((thrown.stack ?? '').replace(/\r?\n/g, '\\n'));
    expect(err[0]).not.toContain('\n');
  });

  it('logs an unhandled rejection, whatever was thrown', () => {
    const { proc, err } = install();
    proc.emit('unhandledRejection', new Error('refused'));
    proc.emit('unhandledRejection', 'a string reason');
    proc.emit('unhandledRejection', { code: 'E_PEER' });

    expect(err).toHaveLength(3);
    expect(err[0]).toContain('ERROR [process] unhandledRejection Error: refused\\n');
    expect(err[1]).toMatch(/ERROR \[process\] unhandledRejection a string reason$/);
    expect(err[2]).toMatch(/ERROR \[process\] unhandledRejection \{"code":"E_PEER"\}$/);
  });

  it.each(['stdout', 'stderr'] as const)('takes a write the %s pipe refuses, and logs nothing of it', (pipe) => {
    const { proc, out, err } = install();
    // An emitter with no listener for it throws its `error` event.
    expect(() => proc[pipe].emit('error', new Error('write EPIPE'))).not.toThrow();
    expect([out, err]).toEqual([[], []]);
  });
});
