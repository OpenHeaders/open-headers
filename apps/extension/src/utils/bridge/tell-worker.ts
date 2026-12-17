/**
 * One message from a content script to the background, its answer not waited
 * for — the part of the bridge (`./index`) a script that runs in every page
 * can afford. It imports types and one accessor: what it pulls in is parsed
 * and run on every page the person opens.
 */

import type { BridgeRpcRequest, BridgeRpcType } from '@openheaders/core/bridge';
import { getBrowserAPI } from '@/types/browser';

export function tellWorker<K extends BridgeRpcType>(type: K, payload: BridgeRpcRequest<K>): void {
  try {
    const sent: Promise<unknown> | undefined = getBrowserAPI().runtime.sendMessage({ ...payload, type });
    sent?.catch(() => {
      /* the worker is stopped or reloading */
    });
  } catch {
    /* this extension is gone from the page: it was updated or removed */
  }
}
