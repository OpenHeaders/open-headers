/**
 * What a tool asks of whoever calls it (the Permissions plan, section 2)
 * — named in the tool's own definition and judged by the gate before the
 * handler runs, every ask on every workspace the call resolves.
 *
 * An ask names the capability its decision is audited and refused under
 * and, where the table of acts has a name for what the tool does, the
 * act the resolver is asked: the shape a channel's rule and a peer's
 * gate have. An act is a workspace's, judged on each workspace the call
 * resolves, or the server's — a new workspace — which names none. An ask
 * that names no act asks its capability: what is the host's own (its
 * list of workspaces, its traffic, its vault, its active workspace and
 * active environment).
 *
 * A writing tool lists every act its batches may ask at the door, so a
 * call is refused whole before it writes. The lists are not typed from
 * memory: a suite runs each writing tool against the engine and holds
 * its list to the batches it sent (`mcp-tool-asks`).
 *
 * A tool that names an act and sends no batch — a Stop, a send — has the
 * gate for its one judge: the same suite holds that it sends none.
 *
 * A tool whose arguments name what it does — a run, of a workflow or of
 * a collection — holds a reading of the call in place of one list. A
 * tool one argument adds to — a create that also activates — keeps its
 * list, with an ask of those calls alone.
 */

import type { Act, Capability, WorkspaceAct } from '@openheaders/core/identity';

/** What the resolver is asked for a call. */
export interface McpAsk {
  /** The name the decision is audited under and a refusal carries. */
  readonly capability: Capability;
  /** The act the resolver is asked; absent where the capability itself is asked. */
  readonly act?: Act;
}

export interface McpToolAsk extends McpAsk {
  /**
   * What is asked in this ask's place where the host is the caller's own
   * device for the workspace: its own person, on a workspace a back end
   * speaks for. What a person's own device does for them is outside the
   * table of acts, so the act is not asked of them there.
   */
  readonly onTheirOwnDevice?: McpAsk;
  /**
   * The calls this is asked of, read off their arguments as the handler
   * reads them; absent where every call is asked it.
   */
  readonly ofCallsThat?: (args: Record<string, unknown>) => boolean;
}

/** A tool's asks as its definition holds them: one list for every call, or a reading of a call's arguments. */
export type McpToolAsks = readonly McpToolAsk[] | ((args: Record<string, unknown>) => readonly McpToolAsk[]);

/** Is an ask one every call of its tool is asked, whatever its arguments. */
export function isAskedOfEveryCall(ask: McpToolAsk): boolean {
  return ask.ofCallsThat === undefined;
}

/** What one call is asked. */
export function asksOfCall(asks: McpToolAsks, args: Record<string, unknown>): readonly McpToolAsk[] {
  if (typeof asks === 'function') return asks(args);
  return asks.filter((ask) => ask.ofCallsThat === undefined || ask.ofCallsThat(args));
}

/** Asks of some calls alone: the ones whose arguments `asked` answers yes to. */
export function ofCallsThat(
  asked: (args: Record<string, unknown>) => boolean,
  asks: readonly McpToolAsk[],
): readonly McpToolAsk[] {
  return asks.map((ask) => ({ ...ask, ofCallsThat: asked }));
}

/** A read of a workspace, by the act the page's own channel for it asks. */
export function reads(act: WorkspaceAct): readonly McpToolAsk[] {
  return [{ capability: 'workspace.read', act }];
}

/** Writes to a workspace, by every act the tool's batches may ask at the door. */
export function writes(...acts: WorkspaceAct[]): readonly McpToolAsk[] {
  return acts.map((act) => ({ capability: 'workspace.write', act }));
}

export const READS_THE_WORKSPACE: readonly McpToolAsk[] = reads('workspace:read');

/**
 * A Stop of a workflow's going runs, by the act a page's Stop is offered
 * on. It cuts the runs and writes nothing: no batch asks for it at the
 * door, and it is audited as the write it stood under.
 */
export const STOPS_GOING_RUNS: readonly McpToolAsk[] = [{ capability: 'workspace.write', act: 'workflow:stop' }];

/**
 * A run of a workflow, by the acts a page's Run is offered on — what the
 * host writes when the run ends: the value it captured, and a draft
 * variable that value brought live.
 */
export const RUNS_A_WORKFLOW: readonly McpToolAsk[] = writes('workflow:run', 'workflow:update');

/**
 * A token got for a request, by the act a page's token buttons are
 * offered on: the token's own write asks it at the door.
 */
export const GETS_A_TOKEN: readonly McpToolAsk[] = writes('request:run');

/**
 * A send from this host — a request, or the requests of a collection or
 * a folder — by the act a server judges a page's send by: the host sends
 * for whoever calls. On the caller's own device it asks the read alone,
 * as their page's Send asks nothing of the table. A send writes nothing
 * as its caller: no batch asks for it at the door, and it is audited as
 * the write it stood under.
 */
export const SENDS_FROM_THIS_HOST: readonly McpToolAsk[] = [
  {
    capability: 'workspace.write',
    act: 'request:run',
    onTheirOwnDevice: { capability: 'workspace.read', act: 'workspace:read' },
  },
];

/**
 * A mock started or stopped at this host's door, by the act a server
 * judges a page's Start by. On the caller's own device it asks the read
 * alone: the desktop app runs a mock for whoever sits at it, as it sends
 * a request for them. It writes nothing as its caller: no batch asks for
 * it at the door, and it is audited as the write it stood under.
 */
export const RUNS_A_MOCK: readonly McpToolAsk[] = [
  {
    capability: 'workspace.write',
    act: 'mock:run',
    onTheirOwnDevice: { capability: 'workspace.read', act: 'workspace:read' },
  },
];

/**
 * A call a mock took, opened as it came — it shows what a caller sent —
 * by the act a server judges a page's open by, read alone on the
 * caller's own device as a mock's run is.
 */
export const OPENS_A_CALL_UNMASKED: readonly McpToolAsk[] = [
  {
    capability: 'workspace.write',
    act: 'mock:calls',
    onTheirOwnDevice: { capability: 'workspace.read', act: 'workspace:read' },
  },
];

/**
 * A new workspace, by the server's act a server judges a page's create
 * by, under the capability it audits one by. It names no workspace: none
 * is there before the create.
 */
export const CREATES_A_WORKSPACE: readonly McpToolAsk[] = [{ capability: 'workspace.create', act: 'workspace:create' }];

/** Which workspaces exist on the host: anyone admitted reads the list, and a row is its workspace's own. */
export const READS_THE_WORKSPACE_LIST: readonly McpToolAsk[] = [{ capability: 'workspace.list' }];

/**
 * Observed traffic is the host's, never a workspace's: a source is
 * armed, and read at a page, by who administers the host
 * (`oh.daemon.traffic.*`), and a tool's read asks the same.
 */
export const READS_OBSERVED_TRAFFIC: readonly McpToolAsk[] = [{ capability: 'daemon.admin' }];

/**
 * The host's own person alone, never widened by a role: what no grant
 * reaches — the vault's plaintext, the host's own active workspace and
 * active environment.
 */
export const THE_HOSTS_OWN_PERSON: readonly McpToolAsk[] = [{ capability: 'daemon.operator' }];
