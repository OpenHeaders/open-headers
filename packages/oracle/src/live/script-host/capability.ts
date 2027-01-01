/**
 * Host script capability — the seam through which a host's shell hands
 * the executors a script runtime for pre-request / post-response
 * scripts and the live sessions' hooks. ONE registry for every host
 * that runs scripts in its own context: the desktop app registers its
 * two brokers at boot (Safe over the hidden sandboxed renderer,
 * Developer over the full-Node worker), a server run from Node its
 * Safe rooms (`./room-runs`), the served web tab its Safe sandbox
 * iframe; a host that registers nothing (the SEA single binary) keeps
 * every send and chain step scriptless — the honest "scripts don't run
 * here" posture.
 *
 * The capability speaks the same contract as the extension's offscreen
 * host: `runScript` never throws for the callers wired here (the
 * runner builders below fold transport faults into a failed
 * `ScriptExecutionResult`), and `hostContext` selects the host-API
 * tier — `'interactive'` (a user's workbench Send) gets the full
 * `oh.*` surface, `'chain'` (a workflow step with `runScripts: true`)
 * gets the read-only tier enforced by the host's broker.
 *
 * Mode gate: the per-workspace script execution mode is HOST-LOCAL
 * (`OH.scriptExecutionModes` — a synced workspace must never carry
 * Developer mode onto another device). The gate consults the slot for
 * one dispatch alone: a person's send or session from this host's own
 * window. WHO ASKED is stated by the door the ask came through
 * (`asker.ts`), never by the workspace its frame names: another host's
 * send and a script's own send run Safe or not at all whatever the
 * slot says, and chain steps stay Safe regardless of it — the strict
 * contract and read-only tier are about unattended scheduling, not
 * just trust. A `'developer'` slot value without a registered
 * Developer runtime falls back to Safe, and the recorded mode says so
 * honestly.
 */

import type { ScriptExecutionMode, ScriptExecutionResult, ScriptRunGround } from '@openheaders/core/scripts';
import { DEFAULT_SCRIPT_EXECUTION_MODE, readScriptExecutionMode } from '@openheaders/core/scripts';
import type { RunScriptOptions } from '@openheaders/core/scripts/broker';
import { hostStorage, OH } from '../../storage';
import type { SessionScriptHost, StepScriptRunner } from '../request-exec/script-hooks';
import { askerRidesScriptModeSetting, type ExecuteAsker } from './asker';

/** One script execution the host's broker runs — the broker's own
 *  option shape: an HTTP one-shot, or one hook call of a live session. */
export type HostScriptRunOptions = RunScriptOptions;

export interface HostScriptCapability {
  /** The trust posture this runtime provides. The sandboxed-renderer
   *  broker is `'safe'`; the full-runtime `utilityProcess` worker is
   *  `'developer'`. */
  mode: ScriptExecutionMode;
  runScript(opts: HostScriptRunOptions): Promise<ScriptExecutionResult>;
  /** A live session settled — release its runtime context (the
   *  broker's `endSession`). */
  endSession(sessionId: string): void;
}

/** The host's registered runtimes, keyed by the mode each provides. A
 *  host may register Safe alone (every dispatch runs Safe) or both. A
 *  Developer-only registration is rejected at install: Safe is the
 *  fallback every non-interactive dispatch depends on. */
export type HostScriptCapabilities = Partial<Record<ScriptExecutionMode, HostScriptCapability>>;

let capabilities: HostScriptCapabilities = {};

/** Install (or clear, with `null`) the host's script runtimes. Each
 *  host's composition root calls this once at boot; tests swap fakes;
 *  a runtime-less distribution never calls. */
export function setHostScriptCapabilities(next: HostScriptCapabilities | null): void {
  if (next?.developer && !next.safe) {
    throw new Error('script capabilities: a Developer runtime requires a Safe runtime to fall back to');
  }
  capabilities = next ?? {};
}

export function getHostScriptCapability(
  mode: ScriptExecutionMode = DEFAULT_SCRIPT_EXECUTION_MODE,
): HostScriptCapability | null {
  return capabilities[mode] ?? null;
}

/**
 * Read the host-local per-workspace mode slot. Absent slot / entry /
 * unknown value = `'safe'`. Shipped ahead of the chooser UI so it has
 * somewhere to write; a storage fault reads as the safe default.
 */
export async function readScriptExecutionModeSlot(workspaceId: string | null): Promise<ScriptExecutionMode> {
  try {
    const modes = await hostStorage.get(OH.scriptExecutionModes);
    return readScriptExecutionMode(modes, workspaceId);
  } catch {
    return DEFAULT_SCRIPT_EXECUTION_MODE;
  }
}

export interface ResolvedScriptRunner {
  runner: StepScriptRunner;
  /** The mode the run will actually execute under — recorded on the
   *  executed-run snapshot, never re-read from live settings. */
  mode: ScriptExecutionMode;
}

/**
 * One dispatch as the gate reads it: a send or a session someone asked
 * for through a door, which says who asked; or a step of a workflow or
 * a suite, under the read-only tier, which no asker changes.
 */
export type ScriptDispatch =
  | {
      hostContext: 'interactive';
      workspaceId: string | null;
      asker: ExecuteAsker;
      actsFor?: string | null;
      /** The door's asker sits on another device — see `ScriptRunGround.offDevice`. */
      offDevice?: boolean;
    }
  | { hostContext: 'chain'; workspaceId: string | null };

/**
 * The ground a dispatch's runs stand on: the workspace it reads under,
 * the person its door named and whether they sit on another device. A
 * dispatch that names no workspace has none, and its runs fall to this
 * host's active one.
 */
function groundOf(dispatch: ScriptDispatch): ScriptRunGround | undefined {
  if (dispatch.workspaceId === null) return undefined;
  if (dispatch.hostContext !== 'interactive') return { workspaceId: dispatch.workspaceId, actsFor: null };
  return {
    workspaceId: dispatch.workspaceId,
    actsFor: dispatch.actsFor ?? null,
    ...(dispatch.offDevice === true ? { offDevice: true } : {}),
  };
}

/**
 * Resolve the script runner for one dispatch, or `null` when this host
 * has no script runtime. The mode slot is consulted for a person's own
 * send alone ({@link ScriptDispatch}, `asker.ts`); a chain step stays
 * Safe regardless of the slot — unattended scheduled runs must not
 * inherit a full-runtime opt-in made for hands-on work. A `'developer'`
 * slot without a registered Developer runtime resolves the Safe
 * capability, and the recorded mode says so honestly.
 */
export async function resolveScriptRunner(dispatch: ScriptDispatch): Promise<ResolvedScriptRunner | null> {
  const cap = await resolveCapability(dispatch);
  if (!cap) return null;
  const ground = groundOf(dispatch);
  return {
    mode: cap.mode,
    runner: (input) =>
      cap
        .runScript({
          kind: input.kind,
          source: input.source,
          request: input.request,
          response: input.response,
          hostContext: dispatch.hostContext,
          scope: input.scope,
          ground,
        })
        .catch(runtimeUnavailable),
  };
}

/**
 * Resolve the session script host for one live session, or `null`
 * when this host has no script runtime — the same mode gate as
 * {@link resolveScriptRunner}. A session a workflow run opened asks for
 * `'chain'`: Safe whatever the slot says, and the read-only tier on
 * every hook.
 */
export async function resolveSessionScriptHost(dispatch: ScriptDispatch): Promise<SessionScriptHost | null> {
  const cap = await resolveCapability(dispatch);
  if (!cap) return null;
  const ground = groundOf(dispatch);
  return {
    mode: cap.mode,
    run: (input) =>
      cap
        .runScript({
          kind: input.kind,
          source: input.source,
          sessionId: input.sessionId,
          hook: input.hook,
          hostContext: dispatch.hostContext,
          scope: input.scope,
          ground,
        })
        .catch(runtimeUnavailable),
    endSession: (sessionId) => cap.endSession(sessionId),
  };
}

/** What a door hands the execute routes' seams: the gate, asked as that door. */
export interface DoorScriptSeams {
  /** The request route's seam — a send's pre-request and post-response chain. */
  resolveScriptRunner(input: { workspaceId: string }): Promise<ResolvedScriptRunner | null>;
  /** The session and gRPC routes' seam — a session's hooks. */
  resolveScriptHost(input: { workspaceId: string }): Promise<SessionScriptHost | null>;
}

/**
 * The script seams of one door. The door states who asks through it
 * once, where it is built — and, where it lets in another host's
 * person, who that is (`actsFor`): a script's write is then theirs —
 * and whether they sit on another device (`offDevice`): a script's
 * reads and its own sends then reach no vault entry of this host. A
 * route asks the seam for the workspace a send reads under and never
 * learns who asked.
 */
export function scriptSeamsOf(asker: ExecuteAsker, actsFor: string | null = null, offDevice = false): DoorScriptSeams {
  return {
    resolveScriptRunner: ({ workspaceId }) =>
      resolveScriptRunner({ hostContext: 'interactive', workspaceId, asker, actsFor, offDevice }),
    resolveScriptHost: ({ workspaceId }) =>
      resolveSessionScriptHost({ hostContext: 'interactive', workspaceId, asker, actsFor, offDevice }),
  };
}

function ridesModeSetting(dispatch: ScriptDispatch): boolean {
  return dispatch.hostContext === 'interactive' && askerRidesScriptModeSetting(dispatch.asker);
}

async function resolveCapability(dispatch: ScriptDispatch): Promise<HostScriptCapability | null> {
  const requestedMode = ridesModeSetting(dispatch)
    ? await readScriptExecutionModeSlot(dispatch.workspaceId)
    : DEFAULT_SCRIPT_EXECUTION_MODE;
  return capabilities[requestedMode] ?? capabilities[DEFAULT_SCRIPT_EXECUTION_MODE] ?? null;
}

/** The port contract is "never throw" — a broker/transport fault
 *  surfaces as a failed script result, which the step runner turns
 *  into a run failure with the carrier message. */
function runtimeUnavailable(err: unknown): ScriptExecutionResult {
  return {
    executionId: 'script-runtime-unavailable',
    succeeded: false,
    error: {
      name: 'ScriptRuntimeError',
      message: err instanceof Error ? err.message : String(err),
    },
    assertions: [],
    consoleLog: [],
    durationMs: 0,
  };
}
