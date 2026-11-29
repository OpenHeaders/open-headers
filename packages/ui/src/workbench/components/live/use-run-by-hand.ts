/**
 * A workflow's run by hand, as a surface that starts and stops one sees
 * it (the workflow runs plan, Decisions log, S45): the run a person
 * started that is going in one environment — whichever surface started
 * it — and this surface's own press, known here before its first fact.
 *
 * Only a host that stops a run declares it; elsewhere there is never a
 * run to stop, and a press is only waited for.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { hasCapability } from '@openheaders/core/capabilities';
import { generateUid } from '@openheaders/core/utils';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { getKeptWorkflowRuns, type KeptWorkflowRun, subscribeWorkflowRuns } from '../../data/workflow-run-store';

/** The id of the run a person started that is going in an environment — `null` when none is. */
export function goingRunByHand(runs: readonly KeptWorkflowRun[], environmentId: string | null): string | null {
  const going = runs.find(
    ({ record }) => record.ended === null && record.trigger === 'manual' && record.environmentId === environmentId,
  );
  return going?.record.runId ?? null;
}

export interface RunByHand {
  /** The host stops a run: here a Run and its Stop are one button with two faces. */
  stopsHere: boolean;
  /** The run this surface can stop, by its id; `null` where none goes or the host stops none. */
  stoppableRunId: string | null;
  /** Stop was pressed for that run, and it has not ended yet. */
  stopping: boolean;
  /** This surface's own press awaits its answer. */
  pressed: boolean;
  /** Start a run under an id minted here, held until the press answers. */
  press: <T>(start: (runId: string) => Promise<T>) => Promise<T>;
  stop: () => void;
}

/** `workspaceId` is the workspace the surface shows; with none, only this surface's own press is known. */
export function useRunByHand(
  workspaceId: string | null | undefined,
  workflowUid: string,
  environmentId: string | null,
): RunByHand {
  const goingId = useSyncExternalStore(subscribeWorkflowRuns, () =>
    workspaceId == null ? null : goingRunByHand(getKeptWorkflowRuns(workspaceId, workflowUid), environmentId),
  );
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [stopAskedFor, setStopAskedFor] = useState<string | null>(null);
  // A run the host answered it cannot stop is not going there: its record on this page never ended.
  const [notGoing, setNotGoing] = useState<string | null>(null);
  const runId = goingId !== null && goingId !== notGoing ? goingId : pressedId;

  const press = useCallback(async <T>(start: (runId: string) => Promise<T>): Promise<T> => {
    const minted = generateUid();
    setPressedId(minted);
    try {
      return await start(minted);
    } finally {
      setPressedId((held) => (held === minted ? null : held));
    }
  }, []);

  const stop = useCallback(() => {
    if (runId === null) return;
    setStopAskedFor(runId);
    hostBridge.call('stopLiveWorkflowRun', { runId }).then(
      (answer) => {
        if (!answer.success) setNotGoing(runId);
      },
      () => setNotGoing(runId),
    );
  }, [runId]);

  const stopsHere = hasCapability('workflowRunStop');
  return {
    stopsHere,
    stoppableRunId: stopsHere ? runId : null,
    stopping: runId !== null && stopAskedFor === runId,
    pressed: pressedId !== null,
    press,
    stop,
  };
}
