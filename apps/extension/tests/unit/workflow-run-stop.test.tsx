/**
 * A workflow's run by hand as a surface that starts and stops one sees
 * it (the workflow runs plan, Decisions log, S45): which run the surface
 * can stop — from the page's kept runs and from its own press — and the
 * Stop that stands where its Run stood.
 */

import type { LiveWorkflowRunEventWire } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { RunTrigger, WorkflowRunFact } from '@openheaders/core/live';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const feed: { onFrame: ((frame: LiveWorkflowRunEventWire) => void) | null } = { onFrame: null };
  return { feed, call: vi.fn<(...args: unknown[]) => Promise<{ success: boolean }>>() };
});

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: {
      ...actual.hostBridge,
      subscribe: (type: string, listener: (frame: LiveWorkflowRunEventWire) => void) => {
        if (type === 'liveWorkflowRunEvent') h.feed.onFrame = listener;
        return () => undefined;
      },
      call: (...args: unknown[]) => h.call(...args),
    },
  };
});

import { type StoppableRuns, useRunByHand } from '@openheaders/ui/workbench/components/live/use-run-by-hand';
import WorkflowStopButton from '@openheaders/ui/workbench/components/live/WorkflowStopButton';
import {
  __resetWorkflowRunStoreForTests,
  installWorkflowRunStore,
} from '@openheaders/ui/workbench/data/workflow-run-store';

const WS = 'ws-stop';
const WORKFLOW = 'wfstop01';

/** The press this surface makes: it answers when the test says so. */
let answerPress: () => void = () => undefined;
const start = vi.fn(
  (_runId: string) =>
    new Promise<void>((resolve) => {
      answerPress = resolve;
    }),
);

/** A Run and its Stop, as the workflow's header holds them — and, with a reach, as its Workflow Status row does. */
const Surface: React.FC<{ reach?: StoppableRuns }> = ({ reach }) => {
  const byHand = useRunByHand(WS, WORKFLOW, null, reach);
  if (byHand.stoppableRunId !== null) {
    return <WorkflowStopButton testId="stop" disabled={byHand.stopping} onStop={byHand.stop} runWord="Run" />;
  }
  return (
    <button
      type="button"
      data-testid="run"
      data-pressed={String(byHand.pressed)}
      onClick={() => void byHand.press(start)}
    >
      Run
    </button>
  );
};

function begin(trigger?: RunTrigger): WorkflowRunFact {
  return {
    type: 'begin',
    at: 100,
    steps: [{ id: 'login', uid: 'stplogin' }],
    ...(trigger !== undefined ? { trigger } : {}),
  };
}

const END: WorkflowRunFact = { type: 'end', at: 4_100, ok: false, durationMs: 4_000, stopped: true };

let seq = 0;

async function feed(fact: WorkflowRunFact, runId: string, environmentId: string | null = null): Promise<void> {
  await act(async () => {
    h.feed.onFrame?.({ workspaceId: WS, workflowUid: WORKFLOW, environmentId, runId, seq: seq++, fact });
  });
}

beforeEach(() => {
  seq = 0;
  start.mockClear();
  h.call.mockReset();
  h.call.mockResolvedValue({ success: true });
  installWorkflowRunStore();
});

afterEach(() => {
  cleanup();
  __resetWorkflowRunStoreForTests();
  unregisterCapability('workflowRunStop');
});

describe('where the host stops no run', () => {
  it('a press is waited for and Run stays; a run by hand that goes shows no Stop', async () => {
    render(<Surface />);

    fireEvent.click(screen.getByTestId('run'));
    expect(screen.getByTestId('run').getAttribute('data-pressed')).toBe('true');

    await feed(begin('manual'), 'run-1');
    expect(screen.queryByTestId('stop')).toBeNull();

    await act(async () => answerPress());
    expect(screen.getByTestId('run').getAttribute('data-pressed')).toBe('false');
  });
});

describe('where the host stops a run', () => {
  beforeEach(() => registerCapability('workflowRunStop', () => true));

  it('this surface’s press shows Stop before the run’s first fact, and Stop names the pressed run', async () => {
    render(<Surface />);

    fireEvent.click(screen.getByTestId('run'));
    const stop = screen.getByTestId('stop');
    expect(stop).toHaveProperty('disabled', false);
    const minted = start.mock.calls[0][0];

    await act(async () => fireEvent.click(stop));
    expect(h.call).toHaveBeenCalledWith('stopLiveWorkflowRun', { runId: minted });
    // Between the press of Stop and the run's end the button stays Stop, and is off.
    expect(screen.getByTestId('stop')).toHaveProperty('disabled', true);

    await act(async () => answerPress());
    expect(screen.getByTestId('run').getAttribute('data-pressed')).toBe('false');
  });

  it('a run by hand begun on another surface shows Stop, and its end brings Run back', async () => {
    render(<Surface />);

    await feed(begin('manual'), 'run-elsewhere');
    await act(async () => fireEvent.click(screen.getByTestId('stop')));
    expect(h.call).toHaveBeenCalledWith('stopLiveWorkflowRun', { runId: 'run-elsewhere' });

    await feed(END, 'run-elsewhere');
    expect(screen.queryByTestId('stop')).toBeNull();
    expect(screen.getByTestId('run')).toBeTruthy();
  });

  it('a scheduled fire, an agent’s run and a run by hand in another environment leave Run as it is', async () => {
    render(<Surface />);

    await feed(begin('schedule'), 'run-schedule');
    await feed(begin('agent'), 'run-agent');
    await feed(begin('manual'), 'run-stage', 'envstage');
    await feed(begin(), 'run-unnamed');

    expect(screen.queryByTestId('stop')).toBeNull();
    expect(screen.getByTestId('run')).toBeTruthy();
  });

  it('a run the host answers it cannot stop gives Run back, though its record never ended', async () => {
    h.call.mockResolvedValue({ success: false });
    render(<Surface />);

    await feed(begin('manual'), 'run-stale');
    await act(async () => fireEvent.click(screen.getByTestId('stop')));

    expect(screen.queryByTestId('stop')).toBeNull();
    expect(screen.getByTestId('run')).toBeTruthy();
  });

  it('Stop is the square and the word, holding the width of the Run it stands in for', async () => {
    render(<Surface />);

    await feed(begin('manual'), 'run-1');
    const stop = screen.getByTestId('stop');

    expect(stop.textContent).toBe('Stop');
    expect(stop.querySelector('.oh-wf-held-label--stop')?.getAttribute('data-other')).toBe('Run');
    const face = stop.querySelector('.oh-wf-held-label--stop > .oh-wf-stop-face');
    expect(face?.firstElementChild?.className).toBe('oh-wf-stop-square');
    expect(face?.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('a Workflow Status row, where the host stops a run', () => {
  beforeEach(() => registerCapability('workflowRunStop', () => true));

  it('shows Stop for a scheduled fire, stops it by the id its facts carry, and its end brings Run back', async () => {
    render(<Surface reach="any" />);

    await feed(begin('schedule'), 'run-schedule');
    await act(async () => fireEvent.click(screen.getByTestId('stop')));
    expect(h.call).toHaveBeenCalledWith('stopLiveWorkflowRun', { runId: 'run-schedule' });

    await feed(END, 'run-schedule');
    expect(screen.queryByTestId('stop')).toBeNull();
    expect(screen.getByTestId('run')).toBeTruthy();
  });

  it('shows Stop for an agent’s run, and none for a run in another environment', async () => {
    render(<Surface reach="any" />);

    await feed(begin('manual'), 'run-stage', 'envstage');
    expect(screen.queryByTestId('stop')).toBeNull();

    await feed(begin('agent'), 'run-agent');
    await act(async () => fireEvent.click(screen.getByTestId('stop')));
    expect(h.call).toHaveBeenCalledWith('stopLiveWorkflowRun', { runId: 'run-agent' });
  });
});
