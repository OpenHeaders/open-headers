// @vitest-environment jsdom
/**
 * An update on offer, from the corner balloon and the gear menu.
 *
 * The balloon's Download starts the download and nothing else — the
 * restart is asked for separately, once it is ready. It speaks once per
 * version on its own, and always in answer to a check the user asked for.
 *
 * The gear menu offers that check while no update is known; a known
 * update's own item takes its place.
 */

import { type AppUpdateState, type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { AppUpdateToast } from '@openheaders/ui/shared/notifications';
import { SettingsGearMenu } from '@openheaders/ui/shared/settings-menu';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const UPDATE = '2026.12.0-beta.3';
const NOTES = 'https://openheaders.com/changelog';

function makeState(overrides: Partial<AppUpdateState> = {}): AppUpdateState {
  return {
    phase: 'idle',
    currentVersion: '2026.11.3',
    availableVersion: null,
    releaseNotesUrl: null,
    progressPercent: null,
    errorMessage: null,
    lastCheckedAt: null,
    lastCheckReason: null,
    severity: null,
    belowSafeFloor: false,
    restartsWhenDownloaded: false,
    supported: true,
    installMethod: 'builtin',
    ...overrides,
  };
}

const OFFERED = { phase: 'available', availableVersion: UPDATE, releaseNotesUrl: NOTES } as const;

function installHost(initial: AppUpdateState) {
  const calls: string[] = [];
  const listeners = new Set<(payload: unknown) => void>();
  const bridge: HostBridge = {
    async call(type, ..._args) {
      if (type !== 'oh.updates.getState') calls.push(type);
      return initial as never;
    },
    broadcast: () => {},
    subscribe(type, handler) {
      const fn = handler as (payload: unknown) => void;
      if (type === 'appUpdateState') listeners.add(fn);
      return () => listeners.delete(fn);
    },
    presence: () => () => {},
  };
  setHostBridge(bridge);
  return {
    calls,
    emit: (state: AppUpdateState): void => {
      act(() => {
        for (const fn of listeners) fn(state);
      });
    },
  };
}

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

beforeEach(() => {
  window.localStorage.clear();
  registerCapability('getAppUpdate', async () => null);
});

afterEach(() => {
  cleanup();
  unregisterCapability('getAppUpdate');
  unregisterCapability('openExternalUrl');
});

describe('the balloon of an update on offer', () => {
  async function renderToast(): Promise<void> {
    render(
      <App>
        <AppUpdateToast onOpenUpdateSettings={() => {}} />
      </App>,
    );
    // The mount reads the host's state before it mirrors a change.
    await act(async () => {});
  }

  it('Download asks for the download alone, and closes the balloon', async () => {
    const host = installHost(makeState(OFFERED));
    await renderToast();

    fireEvent.click(await screen.findByText('Download'));
    expect(host.calls).toEqual(['oh.updates.download']);
    // Nothing ends a transition here: the notice stays mounted on its way out.
    await waitFor(() => expect(screen.getByRole('alert').classList.contains('ant-notification-fade-leave')).toBe(true));
  });

  it('comes back when the download is ready, for the restart', async () => {
    const host = installHost(makeState(OFFERED));
    await renderToast();
    fireEvent.click(await screen.findByText('Download'));

    host.emit(makeState({ ...OFFERED, phase: 'downloading', progressPercent: 42 }));
    host.emit(makeState({ ...OFFERED, phase: 'downloaded', progressPercent: 100 }));
    fireEvent.click(await screen.findByText('Restart to install'));
    expect(host.calls).toEqual(['oh.updates.download', 'oh.updates.install']);
  });

  it('Release notes opens them and leaves the offer up', async () => {
    const openExternalUrl = vi.fn(async () => ({ ok: true }));
    registerCapability('openExternalUrl', openExternalUrl);
    const host = installHost(makeState(OFFERED));
    await renderToast();

    fireEvent.click(await screen.findByText('Release notes'));
    expect(openExternalUrl).toHaveBeenCalledWith(NOTES);
    expect(screen.getByText('Download')).toBeTruthy();
    expect(host.calls).toEqual([]);
  });

  it.each([
    ['seen before', 'oh.updateToastAck'],
    ['not to be shown again', 'oh.updateIgnoreVersion'],
  ])('a version %s: quiet on a scheduled check, shown for one the user asked for', async (_name, key) => {
    window.localStorage.setItem(key, UPDATE);
    const host = installHost(makeState());
    await renderToast();

    host.emit(makeState({ phase: 'checking', lastCheckReason: 'scheduled' }));
    host.emit(makeState({ ...OFFERED, lastCheckReason: 'scheduled' }));
    await act(async () => {});
    expect(screen.queryByText(`${UPDATE} available`)).toBeNull();

    host.emit(makeState({ phase: 'checking', lastCheckReason: 'manual' }));
    host.emit(makeState({ ...OFFERED, lastCheckReason: 'manual' }));
    await screen.findByText(`${UPDATE} available`);
  });
});

describe('the gear menu’s check', () => {
  async function openGearMenu(): Promise<void> {
    render(<SettingsGearMenu onOpenSettings={() => {}} />);
    await act(async () => {});
    fireEvent.click(screen.getByLabelText('Settings menu'));
    await screen.findByText('About Open Headers');
  }

  it('looks for an update', async () => {
    const host = installHost(makeState());
    await openGearMenu();
    fireEvent.click(screen.getByText('Check for Updates…'));
    expect(host.calls).toEqual(['oh.updates.checkNow']);
  });

  it('says so while one runs, and asks for no second', async () => {
    const host = installHost(makeState({ phase: 'checking' }));
    await openGearMenu();
    fireEvent.click(screen.getByText('Checking for Updates…'));
    expect(host.calls).toEqual([]);
  });

  it.each<[AppUpdateState['phase'], string]>([
    ['available', 'Update & Restart'],
    ['downloading', 'Downloading…'],
    ['downloaded', 'Restart to Install'],
  ])('gives way to the item of an update that is %s: the step, its version beside it', async (phase, step) => {
    installHost(makeState({ ...OFFERED, phase }));
    await openGearMenu();
    expect(screen.getByText(step).closest('button')?.textContent).toBe(`${step}${UPDATE}`);
    expect(screen.queryByText('Check for Updates…')).toBeNull();
  });

  it('is not offered where the host cannot look', async () => {
    installHost(makeState({ supported: false }));
    await openGearMenu();
    expect(screen.queryByText('Check for Updates…')).toBeNull();
  });
});
