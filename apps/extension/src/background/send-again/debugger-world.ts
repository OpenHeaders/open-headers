/**
 * Send again, by the debugger — the one fixed function run where a request
 * was made, for the two places the browser names by no document id while a
 * debugger captures the tab: a frame inside the page, and a dedicated worker.
 *
 * Each is reached through its own world, as the debugger lists the tab's
 * worlds now. A frame is held to the loader its row names: a frame keeps its
 * id while it loads another document, and that document made no request of
 * the row's. A worker is its target: once it has ended, nothing answers.
 *
 * Every way a run can fail — no such world, another loader, a session that
 * went away mid-call, a throw — is a rejection: the caller says the place is
 * gone, and nothing is sent anywhere else.
 */

import { type JsContext, splitJsContextKey } from '@openheaders/core/js-contexts';
import type { FuncInjection } from '@openheaders/rule-engine/content-scripts';
import type { RawFrameTreeNode, RawGetFrameTree } from '../correlator-host/cdp-raw-payloads';
import type { CdpSessionSender } from '../correlator-host/cdp-session-sender';

export interface DebuggerWorldDeps {
  /** The worlds the debugger lists on the tab now. */
  contextsOf(tabId: number): readonly JsContext[];
  /** The session a dedicated worker of the tab is watched on, by the worker's target. */
  workerSessionOf(tabId: number, targetId: string): string | undefined;
  sender: CdpSessionSender;
}

export interface DebuggerWorldRunner {
  /** Run in the main world of a frame, where the frame still shows the loader given. */
  runInFrame(tabId: number, frameId: string, loaderId: string, injection: FuncInjection): Promise<unknown>;
  /** Run in the dedicated worker with the target given. */
  runInWorker(tabId: number, workerTargetId: string, injection: FuncInjection): Promise<unknown>;
}

interface World {
  readonly sessionKey: string;
  readonly contextId: number;
}

/** The latest world listed that `matches`: a frame that loaded again lists its new one last. */
function latestWorld(contexts: readonly JsContext[], matches: (context: JsContext, world: World) => boolean): World {
  for (let at = contexts.length - 1; at >= 0; at--) {
    const context = contexts[at];
    const world = context?.isDefault ? splitJsContextKey(context.contextKey) : null;
    if (context && world && matches(context, world)) return world;
  }
  throw new Error('the debugger lists no such world');
}

function loaderOf(node: RawFrameTreeNode | undefined, frameId: string): string | undefined {
  if (node === undefined) return undefined;
  if (node.frame?.id === frameId) return node.frame.loaderId;
  for (const child of node.childFrames ?? []) {
    const loaderId = loaderOf(child, frameId);
    if (loaderId !== undefined) return loaderId;
  }
  return undefined;
}

export function createDebuggerWorldRunner(deps: DebuggerWorldDeps): DebuggerWorldRunner {
  const call = async (tabId: number, world: World, injection: FuncInjection): Promise<unknown> => {
    const answer = (await deps.sender.sendOnSession(tabId, world.sessionKey, 'Runtime.callFunctionOn', {
      functionDeclaration: String(injection.func),
      executionContextId: world.contextId,
      arguments: injection.args.map((value) => ({ value })),
      awaitPromise: true,
      returnByValue: true,
    })) as { result?: { value?: unknown }; exceptionDetails?: object } | undefined;
    if (answer?.exceptionDetails) throw new Error('the function threw');
    return answer?.result?.value;
  };

  return {
    async runInFrame(tabId, frameId, loaderId, injection) {
      // The world is read before the loader: a document that arrives between the two fails one of them.
      const world = latestWorld(
        deps.contextsOf(tabId),
        (context) => context.frameId === frameId && (context.targetKind === 'page' || context.targetKind === 'iframe'),
      );
      const tree = (await deps.sender.sendOnSession(tabId, world.sessionKey, 'Page.getFrameTree')) as
        | RawGetFrameTree
        | undefined;
      if (loaderOf(tree?.frameTree, frameId) !== loaderId) throw new Error('the frame shows another document');
      return call(tabId, world, injection);
    },

    async runInWorker(tabId, workerTargetId, injection) {
      const sessionKey = deps.workerSessionOf(tabId, workerTargetId);
      if (sessionKey === undefined) throw new Error('no such worker is watched');
      const world = latestWorld(
        deps.contextsOf(tabId),
        (context, at) => context.targetKind === 'worker' && at.sessionKey === sessionKey,
      );
      return call(tabId, world, injection);
    },
  };
}
