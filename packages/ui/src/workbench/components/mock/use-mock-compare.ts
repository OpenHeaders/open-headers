/**
 * The running mock held against the saved one (the mocks plan, rulings A
 * and 24): two facts the place answers — whether the mock that runs is
 * the one saved, and whether the values its references resolve to are
 * the ones it was given.
 *
 * Nothing polls: over a wire the question carries values and the place
 * records it. It is asked when the tab meets a running mock, each time
 * the list of what runs was read again (a Start, an Update or a Refresh
 * from any surface), when the saved mock changed, and when the
 * environment switched. An answer that carries no fact leaves what the
 * tab holds.
 *
 * The question is a call of the mock's run, and a place that judges the
 * person refuses it to one who may not run a mock there: it is asked
 * only where it is offered, and nothing is held of it where it is not.
 */

import { hostBridge, type MockSameness } from '@openheaders/core/bridge';
import { useEffect, useState } from 'react';

export interface MockComparison {
  mock: MockSameness;
  values: MockSameness;
}

interface Held {
  key: string;
  facts: MockComparison;
}

export interface MockCompareMoment {
  /** When the run that goes on started; `null` while the mock does not run. */
  startedAt: number | null;
  /** How many times the list of what runs was read. */
  listReads: number;
  /** The mock as saved, as one text. */
  saved: string;
  environmentId: string | null;
  /** This surface is handing its own save to the running mock: the question waits for it. */
  handingOver: boolean;
  /** The place answers this person the question. */
  offered: boolean;
}

/**
 * The two facts of the run that goes on — `null` while the mock does not
 * run, until the place answered, and where the question is not offered.
 */
export function useMockCompare(
  workspaceId: string | null,
  mockUid: string,
  backendId: string | null,
  { startedAt, listReads, saved, environmentId, handingOver, offered }: MockCompareMoment,
): MockComparison | null {
  const [held, setHeld] = useState<Held | null>(null);
  const key = workspaceId === null || startedAt === null || !offered ? null : `${workspaceId} ${mockUid} ${startedAt}`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `listReads`, `saved` and `environmentId` are the events the question is asked on — the effect reads none of them.
  useEffect(() => {
    if (key === null || workspaceId === null || handingOver) return;
    let current = true;
    void hostBridge
      .call('compareMock', {
        workspaceId,
        mockUid,
        ...(backendId !== null ? { executionPlace: { backendId } } : {}),
      })
      .catch(() => null)
      .then((answer) => {
        // A mock that stopped meanwhile is told by the list; a call that got no fact tells nothing.
        if (!current || answer === null || answer.success !== true) return;
        setHeld({ key, facts: { mock: answer.mock, values: answer.values } });
      });
    return () => {
      current = false;
    };
  }, [key, workspaceId, mockUid, backendId, handingOver, listReads, saved, environmentId]);

  return held !== null && held.key === key ? held.facts : null;
}
