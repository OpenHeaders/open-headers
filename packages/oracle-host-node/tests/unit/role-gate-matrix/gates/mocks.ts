/** The delegated mock plane, over this host's real door with nothing running. */

import {
  DELEGATE_MOCK_CALL_DETAIL_CHANNEL,
  DELEGATE_MOCK_CALLS_CHANNEL,
  DELEGATE_MOCK_LIST_CHANNEL,
  DELEGATE_MOCK_START_CHANNEL,
  DELEGATE_MOCK_STOP_CHANNEL,
} from '@openheaders/core/protocol';
import { createDelegatedMocksRpc } from '../../../../src/daemon/delegated-mocks-rpc';
import { createMockDoor } from '../../../../src/mock';
import { localPolicy } from '../../_mock-fixtures';
import type { Gate } from '../gate';
import { verdictOf } from '../verdict';

const A_MOCK = 'mock0001';

function channel(type: string, extra: Record<string, unknown> = {}): Gate {
  return async (rig) => {
    const door = createMockDoor({ policy: localPolicy, onChanged: () => {}, onCalls: () => {} });
    try {
      const plane = createDelegatedMocksRpc({ door });
      return verdictOf(
        await rig.judged(() => plane.dispatch({ type, workspaceId: rig.workspaceId, ...extra }, rig.peer)),
      );
    } finally {
      await door.dispose();
    }
  };
}

export const startAMock = channel(DELEGATE_MOCK_START_CHANNEL);
export const stopAMock = channel(DELEGATE_MOCK_STOP_CHANNEL, { mockUid: A_MOCK });
export const readWhatMocksRunHere = channel(DELEGATE_MOCK_LIST_CHANNEL);
export const readAMocksCalls = channel(DELEGATE_MOCK_CALLS_CHANNEL, { mockUid: A_MOCK });
export const openAMocksCall = channel(DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { mockUid: A_MOCK, seq: 1, view: 'masked' });
export const openAMocksCallRaw = channel(DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { mockUid: A_MOCK, seq: 1, view: 'raw' });
