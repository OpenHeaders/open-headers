/**
 * The document a tab shows now, read live in the two ways a listed request
 * may name the document that made it: the browser's own id of the document,
 * and the debugger's loader of it. Whatever goes wrong, each reads none.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROOT_SESSION_ID } from '@/background/correlator-host/cdp-session';
import type { CdpSessionSender } from '@/background/correlator-host/cdp-session-sender';
import { documentShown, loaderShown } from '@/background/send-again/shown-document';

describe('documentShown', () => {
  type Frame = { documentId?: string } | null;
  const getFrame = vi.fn<(details: { tabId: number; frameId: number }) => Promise<Frame>>();
  const api = chrome as unknown as { webNavigation?: { getFrame?: typeof getFrame } };
  let realWebNavigation: typeof api.webNavigation;

  beforeEach(() => {
    realWebNavigation = api.webNavigation;
    api.webNavigation = { getFrame };
  });

  afterEach(() => {
    api.webNavigation = realWebNavigation;
    getFrame.mockReset();
  });

  it('reads the id of the document in the tab’s main frame', async () => {
    getFrame.mockResolvedValue({ documentId: 'DOC-SHOWN' });
    await expect(documentShown(7)).resolves.toBe('DOC-SHOWN');
    expect(getFrame).toHaveBeenCalledExactlyOnceWith({ tabId: 7, frameId: 0 });
  });

  it.each<[Frame]>([[null], [{}], [{ documentId: '' }]])(
    'reads none where the browser hands back %j',
    async (frame) => {
      getFrame.mockResolvedValue(frame);
      await expect(documentShown(7)).resolves.toBeUndefined();
    },
  );

  it('reads none where the browser throws: the tab is gone', async () => {
    getFrame.mockRejectedValue(new Error('No tab with id: 7.'));
    await expect(documentShown(7)).resolves.toBeUndefined();
  });

  it('reads none on a browser that has no such way to ask', async () => {
    api.webNavigation = {};
    await expect(documentShown(7)).resolves.toBeUndefined();
    api.webNavigation = undefined;
    await expect(documentShown(7)).resolves.toBeUndefined();
  });
});

describe('loaderShown', () => {
  const sendOnSession = vi.fn<CdpSessionSender['sendOnSession']>();
  const sender: CdpSessionSender = { cdpAvailable: true, sendOnSession };

  afterEach(() => {
    sendOnSession.mockReset();
  });

  it('asks the tab’s own session for its frames and reads the main frame’s loader', async () => {
    sendOnSession.mockResolvedValue({
      frameTree: {
        frame: { id: 'F-MAIN', loaderId: 'LOADER-1' },
        childFrames: [{ frame: { id: 'F-INNER', loaderId: 'LOADER-2' } }],
      },
    });
    await expect(loaderShown(sender, 7)).resolves.toBe('LOADER-1');
    expect(sendOnSession).toHaveBeenCalledExactlyOnceWith(7, ROOT_SESSION_ID, 'Page.getFrameTree');
  });

  it.each([[undefined], [{}], [{ frameTree: {} }]])('reads none where the debugger hands back %j', async (answer) => {
    sendOnSession.mockResolvedValue(answer);
    await expect(loaderShown(sender, 7)).resolves.toBeUndefined();
  });

  it('reads none where the debugger throws: none is on the tab', async () => {
    sendOnSession.mockRejectedValue(new Error('Debugger is not attached to the tab with id: 7.'));
    await expect(loaderShown(sender, 7)).resolves.toBeUndefined();
  });
});
