/**
 * The sandboxed frame a page mounts for a room — mounted once, hidden
 * and sandboxed, under its owner's test id; ready on the message its
 * owner calls ready and only from the mounted frame's window; every
 * other message of that window handed to its owner and a stranger's
 * dropped; a loaded frame that stays silent rejected with the owner's
 * sentence after the grace; `close` removing it so the next call mounts
 * afresh.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSandboxFrame, SANDBOX_READY_GRACE_MS, type SandboxFrame } from '../../src/live/sandbox-frame';
import { type FakeFrameDom, installFakeFrameDom } from '../helpers/fake-frame-dom';

const READY = 'room.ready';
const NOT_READY = 'The room loaded without saying it listens.';

let dom: FakeFrameDom;
let taken: unknown[];

function mountRoomFrame(source: { src: string } | { srcdoc: string } = { src: '/room.html' }): SandboxFrame {
  return createSandboxFrame({
    source,
    testId: 'oh-room',
    isReady: (data) => data === READY,
    notReadyMessage: NOT_READY,
    onMessage: (data) => taken.push(data),
  });
}

beforeEach(() => {
  dom = installFakeFrameDom();
  taken = [];
});

afterEach(() => {
  dom.uninstall();
  vi.useRealTimers();
});

describe('createSandboxFrame', () => {
  it('mounts nothing until it is asked, then one frame, hidden and sandboxed', async () => {
    const frame = mountRoomFrame({ src: 'https://app.openheaders.io/room.html' });
    expect(dom.created).toHaveLength(0);
    const first = frame.ensureReady();
    expect(frame.ensureReady()).toBe(first);
    expect(dom.created).toHaveLength(1);
    expect(dom.appended).toEqual(dom.created);
    const element = dom.created[0];
    expect(element.src).toBe('https://app.openheaders.io/room.html');
    expect(element.hidden).toBe(true);
    expect(element.attributes).toEqual({ sandbox: 'allow-scripts', 'aria-hidden': 'true', 'data-testid': 'oh-room' });
    dom.dispatch(element.contentWindow, READY);
    await first;
  });

  it('mounts a self-contained document inline, with no address', async () => {
    const frame = mountRoomFrame({ srcdoc: '<!DOCTYPE html><script>1</script>' });
    const ready = frame.ensureReady();
    expect(dom.created[0].srcdoc).toBe('<!DOCTYPE html><script>1</script>');
    expect(dom.created[0].src).toBe('');
    dom.dispatch(dom.created[0].contentWindow, READY);
    await ready;
  });

  it("is ready on its own frame's word and no other window's", async () => {
    const frame = mountRoomFrame();
    const ready = frame.ensureReady();
    let settled = false;
    void ready.then(() => {
      settled = true;
    });
    dom.dispatch({}, READY);
    await Promise.resolve();
    expect(settled).toBe(false);
    dom.dispatch(dom.created[0].contentWindow, READY);
    await ready;
    expect(taken).toEqual([]);
  });

  it("hands its owner the mounted frame's messages and drops a stranger's", async () => {
    const frame = mountRoomFrame();
    const ready = frame.ensureReady();
    const own = dom.created[0].contentWindow;
    dom.dispatch(own, READY);
    await ready;
    dom.dispatch(own, { answer: 1 });
    dom.dispatch({}, { answer: 'a stranger' });
    dom.dispatch(own, 'a plain text');
    // The room saying it listens a second time is still not a message.
    dom.dispatch(own, READY);
    expect(taken).toEqual([{ answer: 1 }, 'a plain text']);
    frame.post({ ask: 1 });
    expect(own.posted).toEqual([{ ask: 1 }]);
  });

  it("rejects with its owner's sentence when a loaded frame stays silent past the grace", async () => {
    vi.useFakeTimers();
    const frame = mountRoomFrame();
    const ready = frame.ensureReady();
    let outcome: string | null = null;
    ready.then(
      () => {
        outcome = 'ready';
      },
      (error: Error) => {
        outcome = error.message;
      },
    );
    // Silence before load is not a verdict: the document is still coming.
    await vi.advanceTimersByTimeAsync(SANDBOX_READY_GRACE_MS * 2);
    expect(outcome).toBeNull();
    dom.created[0].load();
    await vi.advanceTimersByTimeAsync(SANDBOX_READY_GRACE_MS - 1);
    expect(outcome).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toBe(NOT_READY);
    expect(dom.created[0].removed).toBe(true);
    expect(dom.listenerCount()).toBe(0);
    // The next call mounts afresh; the dead frame's late word is nobody's.
    const next = frame.ensureReady();
    expect(dom.created).toHaveLength(2);
    dom.dispatch(dom.created[0].contentWindow, READY);
    dom.dispatch(dom.created[1].contentWindow, READY);
    await next;
  });

  it('keeps a frame that spoke, whether before its load or within the grace after it', async () => {
    vi.useFakeTimers();
    const early = mountRoomFrame();
    const earlyReady = early.ensureReady();
    dom.dispatch(dom.created[0].contentWindow, READY);
    dom.created[0].load();
    await vi.advanceTimersByTimeAsync(SANDBOX_READY_GRACE_MS + 1);
    await earlyReady;
    expect(dom.created[0].removed).toBe(false);

    const late = mountRoomFrame();
    const lateReady = late.ensureReady();
    dom.created[1].load();
    await vi.advanceTimersByTimeAsync(SANDBOX_READY_GRACE_MS - 1);
    dom.dispatch(dom.created[1].contentWindow, READY);
    await vi.advanceTimersByTimeAsync(SANDBOX_READY_GRACE_MS);
    await lateReady;
    expect(dom.created[1].removed).toBe(false);
  });

  it('close removes the frame and stops listening; a post with no frame is dropped; the next call mounts afresh', async () => {
    const frame = mountRoomFrame();
    const ready = frame.ensureReady();
    dom.dispatch(dom.created[0].contentWindow, READY);
    await ready;
    frame.close();
    expect(dom.created[0].removed).toBe(true);
    expect(dom.listenerCount()).toBe(0);
    frame.post({ ask: 'nobody' });
    expect(dom.created[0].contentWindow.posted).toEqual([]);
    const next = frame.ensureReady();
    expect(next).not.toBe(ready);
    expect(dom.created).toHaveLength(2);
    dom.dispatch(dom.created[1].contentWindow, READY);
    await next;
  });
});
