/**
 * A host's scripts, each run in a room — what stands between the host's
 * script capability (`./capability`) and the rooms' own runs, for a host
 * whose scripts run in the engine's room and no longer behind a
 * transport (`./broker`, which the hosts not yet moved keep).
 *
 * The rooms are the host's to open: it hands in its runs over the
 * answerer made here ({@link RoomScriptRunsDeps.openRuns}), on threads
 * where it has them and on its own thread where it has none. Nothing of
 * a room is imported here, and no platform is named.
 *
 * What is said here is the host's side of every run, the same on every
 * host:
 *
 *   • which run it is: the id is made here, goes on the result, and is
 *     the id of every `oh.*` call the run makes. The room states it on
 *     each call from the run the host started, never from the call's
 *     text;
 *   • under which terms: the run is open in the ledger
 *     (`@openheaders/core/scripts/execution-ledger`) from the moment it
 *     is handed over until it is answered, with its tier, the variable
 *     scope its send resolved under and the ground it stands on (the
 *     workspace its send ran in, the person it was run for). A call
 *     under a run that is not open is refused, and so is a write or a
 *     send from a workflow's run; the script reads why;
 *   • what answers: an admitted call goes to the host's `oh.*`
 *     servicing as it is. A refusal the servicing means is its answer,
 *     in its own words. What it throws is an accident inside the host:
 *     it is noted in the host's log and let through as it was thrown,
 *     never made an answer here, so the call is the room's to word, in
 *     its one fixed sentence, and none of the host's words cross;
 *   • what `oh.require` resolves: the script packages of the workspace
 *     the run stands in, read when the run starts.
 *
 * A room rejects no run: whatever happened in one is a result.
 */

import { hostLogger as logger } from '@openheaders/core/logger';
import type {
  HttpScriptExecution,
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptPackageModule,
  SessionScriptExecution,
} from '@openheaders/core/scripts';
import type { ScriptHostRequestHandler } from '@openheaders/core/scripts/broker';
import { createExecutionLedger } from '@openheaders/core/scripts/execution-ledger';
import type { HostScriptRunOptions } from './capability';
import { listRunScriptPackages } from './run-script-packages';

const SCOPE = 'script-host';

/** Answers one `oh.*` request of a run in a room. A throw is a call the host could not answer. */
export type RoomAnswerer = (request: ScriptHostRequest) => Promise<ScriptHostResponse>;

/** A host's runs in rooms, as the room's unit gives them. None rejects. */
export interface RoomRuns {
  /** One one-shot script, in a room of its own. */
  oneShot(request: HttpScriptExecution): Promise<ScriptExecutionResult>;
  /** One hook of a live session, in that session's room. */
  hook(request: SessionScriptExecution): Promise<ScriptExecutionResult>;
  /** The session ended: its room is let go of. */
  sessionEnded(sessionId: string): void;
  /** Lets every room go. */
  close(): void;
}

export interface RoomScriptRunsDeps {
  /** Opens the host's runs, every `oh.*` call of theirs answered by `answer`. Called once. */
  openRuns(answer: RoomAnswerer): RoomRuns;
  /** The host's `oh.*` servicing, asked for an admitted call under its run's variable scope and on its ground. */
  handleHostRequest: ScriptHostRequestHandler;
  /** Workspace script packages for `oh.require`. Defaults to those of the run's workspace, off the sync cache. */
  listScriptPackages?: (workspaceId: string | null) => ScriptPackageModule[];
}

/** What a host registers as its script capability, and lets go of at shutdown. */
export interface RoomScriptRuns {
  runScript(opts: HostScriptRunOptions): Promise<ScriptExecutionResult>;
  /** The session settled: its room is let go of. A session that ran no hook has none. */
  endSession(sessionId: string): void;
  /** Lets every room go. A run still out, and every run after, reads what the rooms say of a host that closed. */
  dispose(): void;
}

/** What the host's log is told of an accident: where it was thrown, when it says. */
function detailOf(accident: unknown): string {
  return accident instanceof Error ? (accident.stack ?? accident.message) : String(accident);
}

export function createRoomScriptRuns(deps: RoomScriptRunsDeps): RoomScriptRuns {
  const ledger = createExecutionLedger();
  const listScriptPackages = deps.listScriptPackages ?? listRunScriptPackages;
  let started = 0;

  const runs = deps.openRuns(async (request) => {
    const admission = ledger.admit(request);
    if (!admission.admitted) return admission.response;
    try {
      return await deps.handleHostRequest(request, admission.scope, admission.ground);
    } catch (accident) {
      logger.error(SCOPE, `${request.op} of run ${request.executionId} failed inside the host: ${detailOf(accident)}`);
      throw accident;
    }
  });

  function nextExecutionId(): string {
    started += 1;
    // The moment is part of the id, so two runs of the host never share one through the counter starting over.
    return `exec-${Date.now().toString(36)}-${started}`;
  }

  return {
    async runScript(opts) {
      const executionId = nextExecutionId();
      if (opts.source.trim() === '') {
        // No script is no run: no room is opened for it.
        return { executionId, succeeded: true, assertions: [], consoleLog: [], durationMs: 0 };
      }
      const packages = listScriptPackages(opts.ground?.workspaceId ?? null);
      const base = {
        executionId,
        source: opts.source,
        timeoutMs: opts.timeoutMs,
        packages: packages.length > 0 ? packages : undefined,
      };
      ledger.open(executionId, { hostContext: opts.hostContext, scope: opts.scope, ground: opts.ground });
      try {
        return 'hook' in opts
          ? await runs.hook({ ...base, kind: opts.kind, sessionId: opts.sessionId, hook: opts.hook })
          : await runs.oneShot({ ...base, kind: opts.kind, request: opts.request, response: opts.response });
      } finally {
        ledger.close(executionId);
      }
    },
    endSession(sessionId) {
      runs.sessionEnded(sessionId);
    },
    dispose() {
      runs.close();
    },
  };
}
