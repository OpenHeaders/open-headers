/**
 * The mock table — `oh mock <verb>` → one mock tool each, the same 1:1
 * catalog mapping as the other tables: the list (the daemon's read
 * tools), `start` and `stop` (what the daemon host answers on a port —
 * its execute opt-in), `calls` and `call` (its traffic-observation
 * opt-in). A mock is addressed by name or uid, like a request; a mock
 * that did not start is an in-band outcome the tool returns as a value,
 * classified here → exit 1.
 */

import type { CommandOptionValues, CommandSpec } from './command-spec';
import type { Connection } from './connection';
import { UsageError } from './exit-codes';
import { formatMockCall, formatMockCalls, formatMockStart, formatMockStop, formatMocks } from './format';
import { resolveEnvironmentTarget, resolveMockTarget } from './resolvers';

const MAX_PORT = 65_535;

/** A whole number a flag carries, `least` or more; absent when the flag is. */
function wholeNumber(flag: string, raw: string | boolean | undefined, least: number): number | undefined {
  if (raw === undefined) return undefined;
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isInteger(value) || value < least) {
    throw new UsageError(`--${flag} must be a whole number, ${least} or more`);
  }
  return value;
}

/** The one mock a verb names, by name or uid. */
function mockTarget(positionals: readonly string[], usage: string): { uid: string } {
  const [target, extra] = positionals;
  if (target === undefined || extra !== undefined) throw new UsageError(usage);
  return { uid: target };
}

function startArgs(positionals: readonly string[], values: CommandOptionValues): Record<string, unknown> {
  const usage = 'usage: oh mock start <name-or-uid> [--env <name-or-uid>] [--port <n>]';
  const port = wholeNumber('port', values.port, 0);
  if (port !== undefined && port > MAX_PORT) throw new UsageError(`--port must be at most ${MAX_PORT}`);
  return {
    ...mockTarget(positionals, usage),
    ...(typeof values.env === 'string' ? { environmentId: values.env } : {}),
    ...(port !== undefined ? { port } : {}),
  };
}

function callsArgs(positionals: readonly string[], values: CommandOptionValues): Record<string, unknown> {
  const usage =
    'usage: oh mock calls <name-or-uid> [--method <method>] [--status 2xx|3xx|4xx|5xx] [--path <text>] ' +
    '[--after <number>] [--limit <n>] [--offset <n>]';
  const afterSeq = wholeNumber('after', values.after, 0);
  const limit = wholeNumber('limit', values.limit, 1);
  const offset = wholeNumber('offset', values.offset, 0);
  return {
    ...mockTarget(positionals, usage),
    ...(typeof values.method === 'string' ? { method: values.method } : {}),
    ...(typeof values.status === 'string' ? { statusClass: values.status } : {}),
    ...(typeof values.path === 'string' ? { pathContains: values.path } : {}),
    ...(afterSeq !== undefined ? { afterSeq } : {}),
    ...(limit !== undefined ? { limit } : {}),
    ...(offset !== undefined ? { offset } : {}),
  };
}

function callArgs(positionals: readonly string[], values: CommandOptionValues): Record<string, unknown> {
  const [target, number, extra] = positionals;
  if (target === undefined || number === undefined || extra !== undefined || !/^[1-9]\d*$/.test(number)) {
    throw new UsageError('usage: oh mock call <name-or-uid> <number> [--unmasked]');
  }
  return { uid: target, seq: Number(number), ...(values.unmasked === true ? { unmasked: true } : {}) };
}

/** What a Start or a Stop answers where it took nothing: a fact and its sentence, in-band. */
interface MockRunOutcome {
  started?: boolean;
  stopped?: boolean;
  reason?: string;
  message?: string;
}

export const MOCK_COMMANDS: readonly CommandSpec[] = [
  {
    group: 'mock',
    verb: 'list',
    tool: 'mocks_list',
    summary: 'List the mocks of a workspace and which run on the daemon host',
    argsHelp: '',
    buildArgs: (positionals) => {
      if (positionals.length > 0) throw new UsageError(`unexpected argument: ${positionals[0]}`);
      return {};
    },
    format: formatMocks,
  },
  {
    group: 'mock',
    verb: 'start',
    tool: 'mocks_start',
    summary: 'Start a mock on the daemon host, or start it again (this computer only)',
    argsHelp: '<name-or-uid>',
    extraOptions: { env: { type: 'string' }, port: { type: 'string' } },
    buildArgs: startArgs,
    resolveArgs: async (args: Record<string, unknown>, conn: Connection) =>
      resolveMockTarget(await resolveEnvironmentTarget(args, conn), conn),
    checkFailure: (payload) => {
      const outcome = payload as MockRunOutcome;
      return outcome.started === false ? `not started — ${outcome.message ?? 'no detail'}` : undefined;
    },
    format: formatMockStart,
  },
  {
    group: 'mock',
    verb: 'stop',
    tool: 'mocks_stop',
    summary: 'Stop a mock that runs on the daemon host, whatever started it',
    argsHelp: '<name-or-uid>',
    buildArgs: (positionals) => mockTarget(positionals, 'usage: oh mock stop <name-or-uid>'),
    resolveArgs: resolveMockTarget,
    // A mock that does not run is stopped already; a host that runs none can stop nothing.
    checkFailure: (payload) => {
      const outcome = payload as MockRunOutcome;
      if (outcome.stopped !== false || outcome.reason === 'not-running') return undefined;
      return `not stopped — ${outcome.message ?? 'no detail'}`;
    },
    format: formatMockStop,
  },
  {
    group: 'mock',
    verb: 'calls',
    tool: 'mocks_calls',
    summary: 'List the calls a mock took since it started (never a header value or a body)',
    argsHelp: '<name-or-uid>',
    extraOptions: {
      method: { type: 'string' },
      status: { type: 'string' },
      path: { type: 'string' },
      after: { type: 'string' },
      limit: { type: 'string' },
      offset: { type: 'string' },
    },
    buildArgs: callsArgs,
    resolveArgs: resolveMockTarget,
    format: formatMockCalls,
  },
  {
    group: 'mock',
    verb: 'call',
    tool: 'mocks_call_get',
    summary: 'Open one call by its number (masked; --unmasked where the daemon host grants it)',
    argsHelp: '<name-or-uid> <n>',
    extraOptions: { unmasked: { type: 'boolean' } },
    buildArgs: callArgs,
    resolveArgs: resolveMockTarget,
    format: formatMockCall,
  },
];

export function findMockCommand(group: string | undefined, verb: string | undefined): CommandSpec | undefined {
  return MOCK_COMMANDS.find((spec) => spec.group === group && spec.verb === verb);
}
