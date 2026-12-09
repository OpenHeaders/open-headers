/**
 * The Inspect window's asks, between the message handler and the pipeline's
 * window: each waits for the background's start instead of being lost.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveBackgroundReady } from '@/background/bootstrap/background-ready';
import type { InspectorWindowOpenResult } from '@/background/correlator-host';
import {
  __resetInspectorWindowOpenForTests,
  openInspectorWindow,
  registerInspectorWindowFollow,
  registerInspectorWindowOpen,
  registerInspectorWindowUnsaved,
  setInspectorWindowFollow,
  setInspectorWindowUnsaved,
} from '@/background/modules/tabs/inspector-window-open';

const turnEnds = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  __resetInspectorWindowOpenForTests();
});

describe('openInspectorWindow', () => {
  // First: the barrier is one promise for the file, open from the second case on.
  it('an ask that reaches a background still starting waits, then opens the window', async () => {
    const answers: InspectorWindowOpenResult[] = [];
    const taken: boolean[] = [];
    void openInspectorWindow(5).then((answer) => answers.push(answer));
    void setInspectorWindowFollow(1100, true).then((answer) => taken.push(answer));
    await turnEnds();
    expect(answers).toEqual([]);
    expect(taken).toEqual([]);

    const open = vi.fn(async (): Promise<InspectorWindowOpenResult> => ({ ok: true }));
    const follow = vi.fn(async () => true);
    registerInspectorWindowOpen(open);
    registerInspectorWindowFollow(follow);
    resolveBackgroundReady();
    await turnEnds();

    expect(open).toHaveBeenCalledWith(5);
    expect(answers).toEqual([{ ok: true }]);
    // The ask for following waited the same way.
    expect(follow).toHaveBeenCalledWith(1100, true);
    expect(taken).toEqual([true]);
  });

  it('answers what the opener answers', async () => {
    registerInspectorWindowOpen(async () => ({ ok: false, reason: 'not-inspectable' }));

    expect(await openInspectorWindow(9)).toEqual({ ok: false, reason: 'not-inspectable' });
  });

  it('with no opener — a start that failed — the window is unavailable', async () => {
    expect(await openInspectorWindow(5)).toEqual({ ok: false, reason: 'unavailable' });
  });
});

describe('setInspectorWindowFollow', () => {
  it('hands the window who asks and what for, and answers what it answers', async () => {
    const follow = vi.fn(async (askingTabId: number | undefined) => askingTabId === 1100);
    registerInspectorWindowFollow(follow);

    expect(await setInspectorWindowFollow(1100, true)).toBe(true);
    expect(follow).toHaveBeenLastCalledWith(1100, true);
    expect(await setInspectorWindowFollow(undefined, false)).toBe(false);
    expect(follow).toHaveBeenLastCalledWith(undefined, false);
  });

  it('with no window — a start that failed — nothing is taken', async () => {
    expect(await setInspectorWindowFollow(1100, true)).toBe(false);
  });
});

describe('setInspectorWindowUnsaved', () => {
  it('hands the window who says it and what, and answers what it answers', async () => {
    const unsaved = vi.fn(async (askingTabId: number | undefined) => askingTabId === 1100);
    registerInspectorWindowUnsaved(unsaved);

    expect(await setInspectorWindowUnsaved(1100, true)).toBe(true);
    expect(unsaved).toHaveBeenLastCalledWith(1100, true);
    expect(await setInspectorWindowUnsaved(undefined, false)).toBe(false);
    expect(unsaved).toHaveBeenLastCalledWith(undefined, false);
  });

  it('with no window — a start that failed — nothing is taken', async () => {
    expect(await setInspectorWindowUnsaved(1100, true)).toBe(false);
  });
});
