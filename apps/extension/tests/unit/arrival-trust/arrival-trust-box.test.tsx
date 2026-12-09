// @vitest-environment jsdom
/**
 * ArrivalTrustBox — what a held collection or workspace says of itself
 * and its one press: the unit's own sentence and button, Developer
 * mode's line only where the workspace rides it, the count it was
 * given, the channel asked with the target it was given, and one
 * sentence of its own where the host does not keep the change.
 */

import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import ArrivalTrustBox from '@openheaders/ui/workbench/components/arrival-trust/ArrivalTrustBox';
import type { TrustTarget } from '@openheaders/ui/workbench/components/arrival-trust/trust-target';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const WS = 'wsshown1';
const COLLECTION: TrustTarget = { kind: 'collection', workspaceId: WS, uid: 'col00001' };
const WORKSPACE: TrustTarget = { kind: 'workspace', workspaceId: WS };
const FAILED = 'The choice could not be kept. Try again.';

function installBridge(answer: () => unknown): ReturnType<typeof vi.fn> {
  const call = vi.fn((_type: string, _payload: unknown) => answer());
  const bridge: HostBridge = {
    call: async (type, ...args) => call(String(type), args[0]) as never,
    broadcast: () => {},
    subscribe: () => () => {},
    presence: () => () => {},
  };
  setHostBridge(bridge);
  return call;
}

afterEach(cleanup);

describe('ArrivalTrustBox', () => {
  it("says a collection's sentence and offers to trust the collection", () => {
    render(<ArrivalTrustBox target={COLLECTION} developerMode={false} scriptCount={2} />);
    expect(screen.getByText('Not trusted on this device')).toBeTruthy();
    expect(
      screen.getByText(
        'Scripts in this collection do not run and its requests read no secret kept on this device until you trust it.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('On this device only — the choice never syncs.')).toBeTruthy();
    expect(screen.getByTestId('oh-arrival-trust-grant').textContent).toBe('Trust this collection');
    expect(screen.queryByText(/whatever its editors change later/)).toBeNull();
  });

  it("says a workspace's sentence and offers to trust the workspace", () => {
    render(<ArrivalTrustBox target={WORKSPACE} developerMode={false} scriptCount={2} />);
    expect(
      screen.getByText(
        'Scripts in this workspace do not run and its requests read no secret kept on this device until you trust it; whatever its editors change later is trusted with it.',
      ),
    ).toBeTruthy();
    expect(screen.getByTestId('oh-arrival-trust-grant').textContent).toBe('Trust this workspace');
    expect(screen.queryByText(/Scripts in this collection/)).toBeNull();
  });

  it('says how many scripts a collection carries, and that its folders and its requests are counted', () => {
    const { rerender } = render(<ArrivalTrustBox target={COLLECTION} developerMode={false} scriptCount={14} />);
    const line = (): string | null => screen.getByTestId('oh-arrival-trust-scripts').textContent;
    expect(line()).toBe('14 scripts in this collection, its folders and its requests');
    rerender(<ArrivalTrustBox target={COLLECTION} developerMode={false} scriptCount={1} />);
    expect(line()).toBe('1 script in this collection, its folders and its requests');
    rerender(<ArrivalTrustBox target={COLLECTION} developerMode={false} scriptCount={0} />);
    expect(line()).toBe('None');
  });

  it('says how many scripts a workspace carries, over its collections, folders and requests', () => {
    const { rerender } = render(<ArrivalTrustBox target={WORKSPACE} developerMode={false} scriptCount={14} />);
    const line = (): string | null => screen.getByTestId('oh-arrival-trust-scripts').textContent;
    expect(line()).toBe("14 scripts in this workspace's collections, folders and requests");
    rerender(<ArrivalTrustBox target={WORKSPACE} developerMode={false} scriptCount={1} />);
    expect(line()).toBe("1 script in this workspace's collections, folders and requests");
    rerender(<ArrivalTrustBox target={WORKSPACE} developerMode={false} scriptCount={0} />);
    expect(line()).toBe('None');
  });

  it("says Developer mode's line only where the workspace rides it", () => {
    const { rerender } = render(<ArrivalTrustBox target={COLLECTION} developerMode={false} scriptCount={1} />);
    expect(screen.queryByTestId('oh-arrival-trust-developer')).toBeNull();
    rerender(<ArrivalTrustBox target={COLLECTION} developerMode scriptCount={1} />);
    expect(screen.getByTestId('oh-arrival-trust-developer').textContent).toBe(
      'This workspace runs scripts in Developer mode: once trusted, these get full system access.',
    );
  });

  it('asks the host to trust the collection it was given, once a press', async () => {
    const call = installBridge(() => ({ success: true }));
    render(<ArrivalTrustBox target={COLLECTION} developerMode={false} scriptCount={1} />);
    fireEvent.click(screen.getByTestId('oh-arrival-trust-grant'));
    await waitFor(() => expect(call).toHaveBeenCalledTimes(1));
    expect(call.mock.calls[0]).toEqual(['oh.arrivalTrust.trustCollection', { workspaceId: WS, uid: 'col00001' }]);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks the host to trust the workspace it was given', async () => {
    const call = installBridge(() => ({ success: true }));
    render(<ArrivalTrustBox target={WORKSPACE} developerMode={false} scriptCount={1} />);
    fireEvent.click(screen.getByTestId('oh-arrival-trust-grant'));
    await waitFor(() => expect(call).toHaveBeenCalledTimes(1));
    expect(call.mock.calls[0]).toEqual(['oh.arrivalTrust.trustWorkspace', { workspaceId: WS }]);
  });

  it("says its own sentence, never the host's words, where the host refuses", async () => {
    installBridge(() => ({ success: false, error: 'this host keeps no trust at arrival' }));
    render(<ArrivalTrustBox target={COLLECTION} developerMode={false} scriptCount={1} />);
    fireEvent.click(screen.getByTestId('oh-arrival-trust-grant'));
    expect((await screen.findByRole('alert')).textContent).toBe(FAILED);
    expect(screen.queryByText(/keeps no trust/)).toBeNull();
  });

  it('says the same sentence where the call throws, and drops it while the next press is asked', async () => {
    let answerSecond: (answer: { success: boolean }) => void = () => {};
    const second = new Promise<{ success: boolean }>((resolve) => {
      answerSecond = resolve;
    });
    let presses = 0;
    installBridge(() => {
      presses += 1;
      if (presses === 1) throw new Error('no route');
      return second;
    });
    render(<ArrivalTrustBox target={COLLECTION} developerMode={false} scriptCount={1} />);
    fireEvent.click(screen.getByTestId('oh-arrival-trust-grant'));
    expect((await screen.findByRole('alert')).textContent).toBe(FAILED);
    // The button takes no press until it has left its asking state.
    const button = screen.getByTestId('oh-arrival-trust-grant');
    await waitFor(() => expect(button.className).not.toContain('ant-btn-loading'));
    fireEvent.click(button);
    await waitFor(() => expect(presses).toBe(2));
    expect(screen.queryByRole('alert')).toBeNull();
    await act(async () => answerSecond({ success: false }));
    expect((await screen.findByRole('alert')).textContent).toBe(FAILED);
  });
});
