/**
 * The Inspect window's ask, between the message handler and the pipeline's
 * opener: it waits for the background's start instead of being lost.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveBackgroundReady } from '@/background/bootstrap/background-ready';
import type { InspectorWindowOpenResult } from '@/background/correlator-host';
import {
  __resetInspectorWindowOpenForTests,
  openInspectorWindow,
  registerInspectorWindowOpen,
} from '@/background/modules/tabs/inspector-window-open';

const turnEnds = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  __resetInspectorWindowOpenForTests();
});

describe('openInspectorWindow', () => {
  // First: the barrier is one promise for the file, open from the second case on.
  it('an ask that reaches a background still starting waits, then opens the window', async () => {
    const answers: InspectorWindowOpenResult[] = [];
    void openInspectorWindow(5).then((answer) => answers.push(answer));
    await turnEnds();
    expect(answers).toEqual([]);

    const open = vi.fn(async (): Promise<InspectorWindowOpenResult> => ({ ok: true }));
    registerInspectorWindowOpen(open);
    resolveBackgroundReady();
    await turnEnds();

    expect(open).toHaveBeenCalledWith(5);
    expect(answers).toEqual([{ ok: true }]);
  });

  it('answers what the opener answers', async () => {
    registerInspectorWindowOpen(async () => ({ ok: false, reason: 'not-inspectable' }));

    expect(await openInspectorWindow(9)).toEqual({ ok: false, reason: 'not-inspectable' });
  });

  it('with no opener — a start that failed — the window is unavailable', async () => {
    expect(await openInspectorWindow(5)).toEqual({ ok: false, reason: 'unavailable' });
  });
});
