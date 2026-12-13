/**
 * The onboarding page opened again, by the popup's key and by the gear's
 * "Tour guide".
 *
 * Pins:
 *   - what the extension opens is its own `onboarding.html`, in a tab the
 *     worker opens;
 *   - the popup's key opens it where the host has the page, and is quiet
 *     where it has none;
 *   - the shortcut list names the key only where the host has the page;
 *   - the gear draws "Tour guide" only where a way to the page is handed
 *     to it, and a press takes that way.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import KeyboardShortcutsOverlay from '@openheaders/ui/popup/components/KeyboardShortcutsOverlay';
import { KeyboardNavProvider } from '@openheaders/ui/popup/shortcuts/KeyboardNavContext';
import { SettingsGearMenu } from '@openheaders/ui/shared/settings-menu';
import type { DictStorage } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { call } = vi.hoisted(() => ({ call: vi.fn(async () => ({ success: true })) }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/core/bridge')>()),
  hostBridge: { call },
}));
vi.mock('@utils/browser-api', () => ({ runtime: {}, tabs: {} }));
vi.mock('@utils/logger', () => ({ logger: { info: vi.fn() } }));
vi.mock('@/types/browser', () => ({
  getBrowserAPI: () => ({ runtime: { getURL: (path: string) => `chrome-extension://openheaders/${path}` } }),
}));

import { openOnboardingPage } from '@/host/open-onboarding-page';

class NoopDictStorage implements DictStorage {
  async load(): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const noop = (): void => {};
const pressShiftT = (): void => {
  fireEvent.keyDown(document, { key: 'T', code: 'KeyT', shiftKey: true });
};

beforeEach(async () => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  call.mockClear();
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  unregisterCapability('onboardingPage');
  vi.unstubAllGlobals();
  __resetStoreForTests();
});

describe('what the extension opens', () => {
  it('is its own onboarding page, in a tab the worker opens', () => {
    openOnboardingPage();
    expect(call.mock.calls).toEqual([['openTab', { url: 'chrome-extension://openheaders/onboarding.html' }]]);
  });
});

describe("the popup's key", () => {
  it('opens the page where the host has one', () => {
    const open = vi.fn();
    render(
      <KeyboardNavProvider onOpenOnboarding={open}>
        <div />
      </KeyboardNavProvider>,
    );
    pressShiftT();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('is quiet where the host has none, and is left to the browser', () => {
    render(
      <KeyboardNavProvider>
        <div />
      </KeyboardNavProvider>,
    );
    const notPrevented = fireEvent.keyDown(document, { key: 'T', code: 'KeyT', shiftKey: true });
    expect(notPrevented).toBe(true);
  });

  it('is named in the shortcut list only where the host has the page', () => {
    const { unmount } = render(<KeyboardShortcutsOverlay visible onClose={noop} />);
    expect(screen.queryByText('Open tour guide')).toBeNull();
    expect(screen.queryByText('Tour Guide')).toBeNull();
    unmount();

    registerCapability('onboardingPage', noop);
    render(<KeyboardShortcutsOverlay visible onClose={noop} />);
    expect(screen.queryByText('Open tour guide')).not.toBeNull();
    expect(screen.queryByText('Tour Guide')).not.toBeNull();
  });
});

describe('the gear\'s "Tour guide"', () => {
  const openMenu = (): void => {
    fireEvent.click(screen.getByLabelText('Settings menu'));
  };

  it('is drawn where a way to the page is handed in, and a press takes it', async () => {
    const open = vi.fn();
    render(<SettingsGearMenu onOpenSettings={noop} onOpenOnboarding={open} />);
    openMenu();
    fireEvent.click(await screen.findByText('Tour guide'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('is not drawn where none is', async () => {
    render(<SettingsGearMenu onOpenSettings={noop} />);
    openMenu();
    await screen.findByText('About Open Headers');
    expect(screen.queryByText('Tour guide')).toBeNull();
  });
});
