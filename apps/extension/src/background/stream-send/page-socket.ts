/**
 * The page's own open socket, reached by the debugger on its tab — or its own
 * open event stream, found and held the same way.
 *
 * A socket's row names its address and the session it was made on, never the
 * object. The object is found among what the session's main worlds made: each
 * world names the prototype its sockets have, the debugger lists what has it,
 * and one fixed function counts those that stand open at the address. Exactly
 * one across the worlds is the row's; none, or more than one, and nothing
 * says which object the row is. A message that carries an event is for an
 * event stream: the worlds are asked for the prototype of those instead.
 *
 * A find walks the page's memory once a world, so the socket found is held
 * for its row and the next message goes straight to it. What is held is let
 * go when it no longer answers or no longer stands open at its address — it
 * is then looked for once more — and with its tab's debugger. A socket that
 * closed and is never written to again stays held until then.
 */

import { type JsContext, splitJsContextKey } from '@openheaders/core/js-contexts';
import { SOCKET_SEND_FUNCTIONS, type SocketActConfig } from '@openheaders/rule-engine/content-scripts';
import type { CdpSessionSender } from '../correlator-host/cdp-session-sender';

export interface PageSocketDeps {
  /** The worlds the debugger lists on the tab now. */
  contextsOf(tabId: number): readonly JsContext[];
  sender: CdpSessionSender;
}

export type PageSocketOutcome = 'done' | 'socket-not-found' | 'several-sockets' | 'page-refused';

export interface PageSockets {
  /** Pass one message on the socket that stands open at its address among a session's main worlds, held under `rowId`. */
  act(tabId: number, sessionKey: string, rowId: string, config: SocketActConfig): Promise<PageSocketOutcome>;
  /** The tab's debugger has left, and everything it held with it. */
  forgetTab(tabId: number): void;
}

interface Held {
  readonly sessionKey: string;
  readonly objectId: string;
  readonly group: string;
}

interface CallAnswer {
  result?: { value?: unknown; objectId?: string };
  exceptionDetails?: object;
}

/** The main worlds the debugger lists on a session, by the browser's own id for each. */
function mainWorldsOf(contexts: readonly JsContext[], sessionKey: string): number[] {
  const worlds: number[] = [];
  for (const context of contexts) {
    const world = context.isDefault ? splitJsContextKey(context.contextKey) : null;
    if (world?.sessionKey === sessionKey) worlds.push(world.contextId);
  }
  return worlds;
}

export function createPageSockets(deps: PageSocketDeps): PageSockets {
  const held = new Map<number, Map<string, Held>>();
  let groups = 0;

  const call = (tabId: number, sessionKey: string, params: Record<string, unknown>): Promise<CallAnswer | undefined> =>
    deps.sender.sendOnSession(tabId, sessionKey, 'Runtime.callFunctionOn', params) as Promise<CallAnswer | undefined>;

  const release = (tabId: number, sessionKey: string, group: string): void => {
    void deps.sender
      .sendOnSession(tabId, sessionKey, 'Runtime.releaseObjectGroup', { objectGroup: group })
      .catch(() => undefined);
  };

  /** The list of what a world's sockets, or its event streams, are made of, and how many of them stand open at the address. */
  const openIn = async (
    tabId: number,
    sessionKey: string,
    contextId: number,
    eventStreams: boolean,
    url: string,
    group: string,
  ): Promise<{ listId: string; open: number } | undefined> => {
    const prototype = await call(tabId, sessionKey, {
      functionDeclaration: SOCKET_SEND_FUNCTIONS.prototype,
      arguments: [{ value: eventStreams }],
      executionContextId: contextId,
      returnByValue: false,
      objectGroup: group,
    });
    const prototypeId = prototype?.result?.objectId;
    if (prototype?.exceptionDetails || prototypeId === undefined) return undefined;
    const listed = (await deps.sender.sendOnSession(tabId, sessionKey, 'Runtime.queryObjects', {
      prototypeObjectId: prototypeId,
      objectGroup: group,
    })) as { objects?: { objectId?: string } } | undefined;
    const listId = listed?.objects?.objectId;
    if (listId === undefined) return undefined;
    const counted = await call(tabId, sessionKey, {
      objectId: listId,
      functionDeclaration: SOCKET_SEND_FUNCTIONS.openCount,
      arguments: [{ value: url }],
      returnByValue: true,
    });
    const open = counted?.result?.value;
    if (counted?.exceptionDetails || typeof open !== 'number' || !Number.isInteger(open) || open < 0) return undefined;
    return { listId, open };
  };

  const find = async (
    tabId: number,
    sessionKey: string,
    eventStreams: boolean,
    url: string,
  ): Promise<Held | 'socket-not-found' | 'several-sockets'> => {
    const looking = `oh-socket-find-${++groups}`;
    try {
      let open = 0;
      let listId: string | undefined;
      for (const contextId of mainWorldsOf(deps.contextsOf(tabId), sessionKey)) {
        // A world that goes away mid-look takes its sockets with it.
        const world = await openIn(tabId, sessionKey, contextId, eventStreams, url, looking).catch(() => undefined);
        if (world === undefined || world.open === 0) continue;
        open += world.open;
        listId = world.listId;
      }
      if (open === 0 || listId === undefined) return 'socket-not-found';
      if (open > 1) return 'several-sockets';
      const group = `oh-socket-${++groups}`;
      const picked = await call(tabId, sessionKey, {
        objectId: listId,
        functionDeclaration: SOCKET_SEND_FUNCTIONS.openOne,
        arguments: [{ value: url }],
        returnByValue: false,
        objectGroup: group,
      }).catch(() => undefined);
      const objectId = picked?.result?.objectId;
      if (picked?.exceptionDetails || objectId === undefined) {
        release(tabId, sessionKey, group);
        return 'socket-not-found';
      }
      return { sessionKey, objectId, group };
    } finally {
      release(tabId, sessionKey, looking);
    }
  };

  /** Whether the socket held took the message. What comes back is read as a stranger's word: it ran in the page. */
  const actOn = async (tabId: number, socket: Held, config: SocketActConfig): Promise<boolean> => {
    const answer = await call(tabId, socket.sessionKey, {
      objectId: socket.objectId,
      functionDeclaration: SOCKET_SEND_FUNCTIONS.act,
      arguments: [{ value: config }],
      returnByValue: true,
    }).catch(() => undefined);
    if (answer === undefined || answer.exceptionDetails) return false;
    const outcome = answer.result?.value;
    return typeof outcome === 'object' && outcome !== null && (outcome as { done?: unknown }).done === true;
  };

  return {
    async act(tabId, sessionKey, rowId, config) {
      let ofTab = held.get(tabId);
      if (ofTab === undefined) {
        ofTab = new Map();
        held.set(tabId, ofTab);
      }
      const kept = ofTab.get(rowId);
      if (kept !== undefined) {
        if (await actOn(tabId, kept, config)) return 'done';
        ofTab.delete(rowId);
        release(tabId, kept.sessionKey, kept.group);
      }
      const found = await find(tabId, sessionKey, config.event !== undefined, config.url);
      if (typeof found === 'string') return found;
      if (await actOn(tabId, found, config)) {
        ofTab.set(rowId, found);
        return 'done';
      }
      release(tabId, sessionKey, found.group);
      return 'page-refused';
    },

    forgetTab(tabId) {
      held.delete(tabId);
    },
  };
}
