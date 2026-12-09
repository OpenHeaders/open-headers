/**
 * Running a mock from the extension (the mocks plan — a mock never runs
 * in the browser). The ten calls are answered by the engine's one
 * route: this worker reads the mock from its own copy of the workspace
 * and resolves its values, and hands both to the place a call names by
 * an explicit backend id, over that backend's wire. The worker has no
 * door of its own, so a call that names no place is answered as a host
 * that runs no mocks.
 */

import { createDelegatingMockDoor } from '@openheaders/oracle/live/mock-route/delegating-door';
import type { MockWayOut } from '@openheaders/oracle/live/mock-route/host';
import { handleMockRpc, MOCK_RPC_TYPES, type MockRpcType } from '@openheaders/oracle/live/mock-route/route';
import { delegatedMockWireFor } from '@openheaders/oracle/sync/client/delegated-wire-client';
import type { HandlerMap, MessageHandler } from '../types';

const placeDoor: MockWayOut = (backendId) => createDelegatingMockDoor(delegatedMockWireFor(backendId));

function mockHandler(type: MockRpcType): MessageHandler {
  return ({ message, respond }) => {
    handleMockRpc(type, message, null, placeDoor)
      .then((answer) => respond(answer))
      .catch((err: Error) => respond({ success: false, error: err.message }));
    return true;
  };
}

export const mockHandlers: HandlerMap = Object.fromEntries(MOCK_RPC_TYPES.map((type) => [type, mockHandler(type)]));
