/**
 * A gRPC, WebSocket, MQTT or GraphQL request no collection holds yet —
 * what a "+" that names no place opens. The request lives on its tab
 * until Save gives it a place: it is sent as it stands, and it keeps
 * the uid it was opened with, so what this device kept under that uid
 * (where it runs, what its server answered) is the saved request's too.
 */

import { toFolderName } from '@openheaders/core/utils';
import type { UnsavedRequest, WorkbenchTab } from './types';

/** No collection's path: no ancestor answers for a request that stands here. */
const UNSAVED_PARENT_PATH = 'requests/draft';

export function unsavedRequestPath(name: string, uid: string): string {
  return `${UNSAVED_PARENT_PATH}/${toFolderName(name, uid)}`;
}

/** Whether the tab shows a request no collection holds yet. */
export function isUnsavedRequestTab(tab: WorkbenchTab): boolean {
  return tab.unsavedRequest !== undefined;
}

/** The request under another name, at `path` where it is given a place. */
export function unsavedRequestAs(
  unsaved: UnsavedRequest,
  name: string,
  path: string = unsaved.request.path,
): UnsavedRequest {
  switch (unsaved.kind) {
    case 'grpc':
      return { kind: 'grpc', request: { ...unsaved.request, name, path } };
    case 'websocket':
      return { kind: 'websocket', request: { ...unsaved.request, name, path } };
    case 'mqtt':
      return { kind: 'mqtt', request: { ...unsaved.request, name, path } };
    case 'graphql':
      return { kind: 'graphql', request: { ...unsaved.request, name, path } };
  }
}
