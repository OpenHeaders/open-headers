/**
 * Exit-code contract (the CI interface, the CLI plan §5): 0 success,
 * 1 operation failed, 2 usage error, 3 daemon unreachable or MCP
 * disabled, 4 auth or tier denial. Each non-zero class has a dedicated
 * error type; `exitCodeFor` is the single classification point. Outside
 * the five, an end by a signal `oh` heard, 128 + the signal's number:
 * 130 an interrupt, 143 a terminate, 129 a hang-up.
 */

export const EXIT_OK = 0;
export const EXIT_OPERATION_FAILED = 1;
export const EXIT_USAGE = 2;
export const EXIT_UNREACHABLE = 3;
export const EXIT_AUTH = 4;
/** 128 + SIGINT, the shell convention for an interrupt. */
export const EXIT_INTERRUPTED = 130;
/** 128 + SIGTERM. */
export const EXIT_TERMINATED = 143;
/** 128 + SIGHUP. */
export const EXIT_HUNG_UP = 129;

/** Caller mistake: unknown command, missing argument, bad flag. */
export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

/** The daemon is not there (connect failure) or its /mcp surface is disabled (404). */
export class UnreachableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnreachableError';
  }
}

/** Rejected token (HTTP 401) or a tier/capability denial from the policy gate. */
export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

/**
 * The call itself succeeded but the tool reported an unsuccessful
 * outcome as a value (a failed send/run). `stdout` carries the `--json`
 * payload so scripting keeps the machine contract alongside exit 1.
 */
export class OperationFailedError extends Error {
  readonly stdout?: readonly string[];
  constructor(message: string, stdout?: readonly string[]) {
    super(message);
    this.name = 'OperationFailedError';
    this.stdout = stdout;
  }
}

/**
 * The person interrupted the command while its call was in flight. The
 * call is dropped, which the host reads as the caller's own cancel.
 */
export class InterruptedError extends Error {
  constructor() {
    super('interrupted');
    this.name = 'InterruptedError';
  }
}

/** The ends `oh` hears while stoppable work goes (`./stop`). */
export type StopSignal = 'SIGINT' | 'SIGTERM' | 'SIGHUP';

const STOP_ENDS: Record<StopSignal, { exitCode: number; sentence: string }> = {
  SIGINT: { exitCode: EXIT_INTERRUPTED, sentence: 'interrupted' },
  SIGTERM: { exitCode: EXIT_TERMINATED, sentence: 'terminated' },
  SIGHUP: { exitCode: EXIT_HUNG_UP, sentence: 'hung up' },
};

/** A signal stopped the command while its work went: the work is ended and the exit is the signal's. */
export class StoppedError extends Error {
  readonly exitCode: number;
  constructor(signal: StopSignal) {
    super(STOP_ENDS[signal].sentence);
    this.name = 'StoppedError';
    this.exitCode = STOP_ENDS[signal].exitCode;
  }
}

export function exitCodeFor(err: unknown): number {
  if (err instanceof InterruptedError) return EXIT_INTERRUPTED;
  if (err instanceof StoppedError) return err.exitCode;
  if (err instanceof UsageError) return EXIT_USAGE;
  if (err instanceof UnreachableError) return EXIT_UNREACHABLE;
  if (err instanceof AuthError) return EXIT_AUTH;
  return EXIT_OPERATION_FAILED;
}
