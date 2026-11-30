/**
 * The worker's doors for a stop (the workflow runs plan, Decisions log,
 * S45): a press registers its run under an id for as long as it goes, a
 * stop by that id reaches the run, and the press answers stopped — no
 * row, no error. A call of a page's run is ended by its own id.
 */

import { ManualRunStopped } from '@openheaders/oracle/live/manual-refresh';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const worker = vi.hoisted(() => ({
  refreshLiveWorkflowByUser:
    vi.fn<
      (
        workspaceId: string,
        workflowUid: string,
        environmentId: string | null,
        runId?: string,
        stop?: AbortSignal,
      ) => Promise<void>
    >(),
  stopPageRunStep: vi.fn<(callId: string) => boolean>(),
  getWorkflowRunCache: vi.fn<() => Promise<{ lastErrorMessage?: string } | null>>(),
}));

vi.mock('@/background/modules/live-refresh-scheduler', () => ({
  refreshLiveWorkflowByUser: worker.refreshLiveWorkflowByUser,
  beginLiveWorkflowRunByUser: vi.fn(),
  resetCircuitForWorkflow: vi.fn(),
}));

vi.mock('@/background/modules/live-page-run', () => ({
  ackPageRunStepLeave: vi.fn(),
  callPageRunStep: vi.fn(),
  settlePageRun: vi.fn(),
  stopPageRunStep: worker.stopPageRunStep,
}));

vi.mock('@/background/modules/workspace/workspace-store', () => ({
  getActiveWorkspaceId: () => 'ws-active',
}));

vi.mock('@openheaders/oracle/live/live-cache-store', () => ({
  getWorkflowRunCache: worker.getWorkflowRunCache,
  clearWorkflowRunCache: vi.fn(),
  listCachesForWorkflow: vi.fn(),
}));

import { liveHandlers } from '@/background/modules/message-handler/handlers/live';

const WS = 'ws-devices';

function invoke(type: string, message: Record<string, unknown>): ReturnType<typeof vi.fn> {
  const respond = vi.fn();
  liveHandlers[type]({
    message: { type, ...message },
    sender: {},
    respond,
    ctx: {
      isWebSocketConnected: () => false,
      sendViaWebSocket: () => false,
      scheduleUpdate: () => {},
      revalidateTrackedRequests: async () => {},
      updateBadgeCallback: () => {},
    },
  });
  return respond;
}

async function settled(respond: ReturnType<typeof vi.fn>): Promise<unknown> {
  await vi.waitFor(() => expect(respond).toHaveBeenCalled());
  return respond.mock.calls[0][0];
}

/** A run that goes until its stop comes, then ends as the adapter ends a stopped run. */
function runUntilStopped(): void {
  worker.refreshLiveWorkflowByUser.mockImplementation(
    (_workspaceId, _workflowUid, _environmentId, _runId, stop) =>
      new Promise<void>((_resolve, reject) => {
        stop?.addEventListener('abort', () => reject(new ManualRunStopped()));
      }),
  );
}

beforeEach(() => {
  worker.refreshLiveWorkflowByUser.mockReset();
  worker.stopPageRunStep.mockReset();
  worker.getWorkflowRunCache.mockReset();
  worker.getWorkflowRunCache.mockResolvedValue(null);
});

describe('a press and its stop, in the worker', () => {
  it('a stop by the press’s run id reaches the run, and the press answers stopped with no row and no error', async () => {
    runUntilStopped();
    const pressed = invoke('refreshLiveWorkflowNow', { workflowUid: 'wfhttp01', workspaceId: WS, runId: 'run-1' });
    expect(worker.refreshLiveWorkflowByUser).toHaveBeenCalledWith(
      WS,
      'wfhttp01',
      null,
      'run-1',
      expect.any(AbortSignal),
    );

    expect(invoke('stopLiveWorkflowRun', { runId: 'run-1' })).toHaveBeenCalledWith({ success: true });

    await expect(settled(pressed)).resolves.toEqual({ success: false, stopped: true });
    expect(worker.getWorkflowRunCache).not.toHaveBeenCalled();
  });

  it('a run that ended is not there to stop', async () => {
    worker.refreshLiveWorkflowByUser.mockRejectedValue(new Error('Connection refused by 127.0.0.1.'));
    const pressed = invoke('refreshLiveWorkflowNow', { workflowUid: 'wfhttp01', workspaceId: WS, runId: 'run-1' });
    await expect(settled(pressed)).resolves.toEqual({ success: false, error: 'Connection refused by 127.0.0.1.' });

    await vi.waitFor(() =>
      expect(invoke('stopLiveWorkflowRun', { runId: 'run-1' })).toHaveBeenCalledWith({ success: false }),
    );
  });

  it('a press that names no run is given an id here, and that id stops it', async () => {
    runUntilStopped();
    const pressed = invoke('refreshLiveWorkflowNow', { workflowUid: 'wfhttp01' });
    const [workspaceId, , , minted] = worker.refreshLiveWorkflowByUser.mock.calls[0];
    expect(workspaceId).toBe('ws-active');
    expect(minted).toEqual(expect.any(String));

    expect(invoke('stopLiveWorkflowRun', { runId: minted })).toHaveBeenCalledWith({ success: true });

    await expect(settled(pressed)).resolves.toEqual({ success: false, stopped: true });
  });

  it('an id no press registered — a scheduled fire’s — stops nothing', () => {
    expect(invoke('stopLiveWorkflowRun', { runId: 'run-of-a-schedule' })).toHaveBeenCalledWith({ success: false });
  });
});

describe('a call of a run that lives in a page', () => {
  it('is ended by its call id, and the door answers what the worker’s side answered', () => {
    worker.stopPageRunStep.mockReturnValueOnce(true).mockReturnValueOnce(false);

    expect(invoke('stopLiveWorkflowStep', { callId: 'call-1' })).toHaveBeenCalledWith({ success: true });
    expect(invoke('stopLiveWorkflowStep', { callId: 'call-1' })).toHaveBeenCalledWith({ success: false });
    expect(worker.stopPageRunStep).toHaveBeenCalledWith('call-1');
  });
});
