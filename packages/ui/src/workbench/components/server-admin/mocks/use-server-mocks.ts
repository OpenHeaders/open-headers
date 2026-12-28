/**
 * The Mocks page's model: what the server says of its mocks — whether
 * it has an address for them, and every mock that runs — each line
 * named by the server's own workspaces and users. It is read when the
 * page opens and again whenever the server says that what runs changed;
 * an answer an older read outlives is dropped. Stop is the server's own
 * verb, written at once, and the list is read again after it whatever
 * came of it.
 */

import { hostBridge, type ServerMocksWire } from '@openheaders/core/bridge';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useServerDirectory } from '../use-server-directory';
import type { MockLine } from './mock-line';

export type MockStop = { readonly ok: true } | { readonly ok: false; readonly error: string };

export interface ServerMocksModel {
  /** Null until the server's mocks, its workspaces and its users are read. */
  lines: readonly MockLine[] | null;
  /** Whether the server has an address for mocks: with none it takes no mock. */
  hasAddress: boolean;
  stop(line: MockLine): Promise<MockStop>;
}

const NOTHING_SAID: ServerMocksWire = { address: null, stated: false, mocks: [] };

export function useServerMocks(): ServerMocksModel {
  const { users, workspaceOf, serverWorkspaces } = useServerDirectory(true);
  const [said, setSaid] = useState<ServerMocksWire | null>(null);
  const asked = useRef(0);

  const read = useCallback(async (): Promise<void> => {
    asked.current += 1;
    const turn = asked.current;
    const answer = await hostBridge.call('oh.daemon.mocks.list').catch(() => NOTHING_SAID);
    if (asked.current === turn) setSaid(answer);
  }, []);

  useEffect(() => {
    void read();
  }, [read]);

  useEffect(() => hostBridge.subscribe('runningMocksChanged', () => void read()), [read]);

  const lines = useMemo(
    () =>
      said === null || users === null || serverWorkspaces === null
        ? null
        : said.mocks.map(
            (mock): MockLine => ({
              mock,
              workspace: workspaceOf(mock.workspaceId),
              user:
                mock.valuesBy === undefined ? undefined : users.find((user) => user.userId === mock.valuesBy?.userId),
            }),
          ),
    [said, users, serverWorkspaces, workspaceOf],
  );

  const stop = useCallback(
    async (line: MockLine): Promise<MockStop> => {
      const { workspaceId, mockUid } = line.mock;
      try {
        const answer = await hostBridge.call('oh.daemon.mocks.stop', { workspaceId, mockUid });
        return answer.ok ? { ok: true } : { ok: false, error: answer.error };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      } finally {
        await read();
      }
    },
    [read],
  );

  return { lines, hasAddress: said !== null && said.address !== null, stop };
}
