// @vitest-environment jsdom
/**
 * An update that also switches a classic Windows install to the Windows
 * package, on every surface that offers the update — over the
 * `packageSwitch` capability only that install registers.
 *
 * The Settings row and the Update dialog say so in one line beside the
 * button that restarts, and that button is busy from the click until the
 * host answers: the installer is started by then. The places with no room
 * for the line — the toast's restart link and the gear menu's item — open
 * the dialog. Where no offered update switches, and on a host without the
 * capability, each surface does what it did.
 *
 * And the setting that turns the switch with an update off.
 */

import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/updates';
import {
  type AppUpdateState,
  type HostBridge,
  type PackageSwitchUpdateOffer,
  setHostBridge,
} from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { AppUpdateToast } from '@openheaders/ui/shared/notifications';
import { SettingsGearMenu } from '@openheaders/ui/shared/settings-menu';
import { closeUpdateDialog, openUpdateDialog, UpdateDialog, useUpdateDialogOpen } from '@openheaders/ui/shared/updates';
import AppUpdateRow from '@openheaders/ui/workbench/settings/components/app-update-row';
import { byCategory, getDef } from '@openheaders/ui/workbench/settings/registry';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  get as readSetting,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const UPDATE = '2026.11.3-beta.15';
const LINE = 'This update also switches the app to the Windows package. Your data is kept.';
const ROW_LINE = 'app-update-switch-line';
const DIALOG_LINE = 'update-dialog-switch-line';

type RestartCall = 'oh.updates.updateAndRestart' | 'oh.updates.install';

function makeState(overrides: Partial<AppUpdateState> = {}): AppUpdateState {
  return {
    phase: 'available',
    currentVersion: '2026.11.3-beta.14',
    availableVersion: UPDATE,
    releaseNotesUrl: null,
    progressPercent: null,
    errorMessage: null,
    lastCheckedAt: null,
    lastCheckReason: null,
    severity: null,
    belowSafeFloor: false,
    supported: true,
    installMethod: 'builtin',
    ...overrides,
  };
}

/**
 * A host that offers an update. Its two restart actions stay unanswered
 * until `answerRestart`, as a host reading the PC for a switch does.
 */
function installHost(state: AppUpdateState) {
  const offerListeners = new Set<(payload: unknown) => void>();
  const restarts: RestartCall[] = [];
  let answerRestart: () => void = () => {};
  const bridge: HostBridge = {
    async call(type, ..._args) {
      if (type === 'oh.updates.getState') return state as never;
      if (type === 'oh.updates.updateAndRestart' || type === 'oh.updates.install') {
        restarts.push(type);
        await new Promise<void>((resolve) => {
          answerRestart = resolve;
        });
        return state as never;
      }
      throw new Error(`unexpected rpc ${String(type)}`);
    },
    broadcast: () => {},
    subscribe(type, handler) {
      const fn = handler as (payload: unknown) => void;
      if (type !== 'packageSwitchUpdateOffer') return () => {};
      offerListeners.add(fn);
      return () => offerListeners.delete(fn);
    },
    presence: () => () => {},
  };
  setHostBridge(bridge);
  return {
    restarts,
    answerRestart: async (): Promise<void> => {
      await act(async () => answerRestart());
    },
    tellOffer: (offer: PackageSwitchUpdateOffer): void => {
      act(() => {
        for (const fn of offerListeners) fn(offer);
      });
    },
  };
}

/** The classic Windows install: it says which offered update switches it. */
function registerSwitch(version: string | null) {
  const updateOffer = vi.fn(async (): Promise<PackageSwitchUpdateOffer> => ({ version }));
  registerCapability('packageSwitch', () => ({
    read: async () => ({ phase: 'working' }),
    start: async () => ({ phase: 'working' }),
    updateOffer,
  }));
  return updateOffer;
}

function renderRow(): void {
  const def = getDef('updates.state');
  if (!def) throw new Error('updates.state not registered');
  render(<AppUpdateRow def={def} />);
}

const DialogOpen: React.FC = () => <span data-testid="dialog-open">{String(useUpdateDialogOpen())}</span>;

function dialogIsOpen(): boolean {
  return screen.getByTestId('dialog-open').textContent === 'true';
}

function buttonOf(label: string): HTMLButtonElement {
  const button = screen.getByText(label).closest('button');
  if (!button) throw new Error(`no button reads "${label}"`);
  return button;
}

function isBusy(label: string): boolean {
  return buttonOf(label).classList.contains('ant-btn-loading');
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

beforeEach(async () => {
  window.localStorage.clear();
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  closeUpdateDialog();
  unregisterCapability('packageSwitch');
  unregisterCapability('getAppUpdate');
  __resetStoreForTests();
});

describe('the line on the Settings row', () => {
  it('stands under the button of an update that is found and switches', async () => {
    installHost(makeState());
    registerSwitch(UPDATE);
    renderRow();

    expect((await screen.findByTestId(ROW_LINE)).textContent).toBe(LINE);
    expect(screen.getByText('Update & Restart')).toBeTruthy();
  });

  it('stands there once the update is downloaded', async () => {
    installHost(makeState({ phase: 'downloaded', progressPercent: 100 }));
    registerSwitch(UPDATE);
    renderRow();

    expect((await screen.findByTestId(ROW_LINE)).textContent).toBe(LINE);
    expect(screen.getByText('Restart to install')).toBeTruthy();
  });

  it('is not drawn while the update downloads: no button restarts then', async () => {
    installHost(makeState({ phase: 'downloading', progressPercent: 40 }));
    const updateOffer = registerSwitch(UPDATE);
    renderRow();

    await screen.findByText(`Downloading ${UPDATE}…`);
    await waitFor(() => expect(updateOffer).toHaveBeenCalled());
    expect(screen.queryByTestId(ROW_LINE)).toBeNull();
  });

  it('is not drawn for another update than the one that switches', async () => {
    installHost(makeState());
    const updateOffer = registerSwitch('2026.11.3-beta.16');
    renderRow();

    await screen.findByText('Update & Restart');
    await waitFor(() => expect(updateOffer).toHaveBeenCalled());
    expect(screen.queryByTestId(ROW_LINE)).toBeNull();
  });

  it('follows the host: drawn when the update is said to switch, gone when that is taken back', async () => {
    const host = installHost(makeState());
    const updateOffer = registerSwitch(null);
    renderRow();
    await screen.findByText('Update & Restart');
    await waitFor(() => expect(updateOffer).toHaveBeenCalled());
    expect(screen.queryByTestId(ROW_LINE)).toBeNull();

    host.tellOffer({ version: UPDATE });
    expect(screen.getByTestId(ROW_LINE).textContent).toBe(LINE);

    host.tellOffer({ version: null });
    expect(screen.queryByTestId(ROW_LINE)).toBeNull();
  });

  it('is not drawn by a host that cannot switch', async () => {
    const host = installHost(makeState());
    renderRow();
    await screen.findByText('Update & Restart');

    // Even a broadcast that strayed in draws nothing: the host was never asked, and is not followed.
    host.tellOffer({ version: UPDATE });
    expect(screen.queryByTestId(ROW_LINE)).toBeNull();
  });
});

describe('the line in the Update dialog', () => {
  function renderDialog(): void {
    render(<UpdateDialog onConfigureUpdates={() => {}} />);
    act(() => openUpdateDialog());
  }

  it('stands above the fine print of an update that switches', async () => {
    installHost(makeState());
    registerSwitch(UPDATE);
    renderDialog();

    expect((await screen.findByTestId(DIALOG_LINE)).textContent).toBe(LINE);
    expect(screen.getByText('Update & Restart')).toBeTruthy();
  });

  it('opens over a dialog that is already up: a native menu item summons it while Settings may be open', async () => {
    installHost(makeState());
    renderDialog();

    await screen.findByText('Update & Restart');
    // Dialogs stack at 1000 in the order they first opened; this one is told to stand above.
    expect(document.querySelector<HTMLElement>('.ant-modal-wrap')?.style.zIndex).toBe('1100');
  });

  it('is not drawn where the update does not switch', async () => {
    installHost(makeState());
    const updateOffer = registerSwitch(null);
    renderDialog();

    await screen.findByText('Update & Restart');
    await waitFor(() => expect(updateOffer).toHaveBeenCalled());
    expect(screen.queryByTestId(DIALOG_LINE)).toBeNull();
  });

  it('is not drawn by a host that cannot switch', async () => {
    installHost(makeState());
    renderDialog();

    await screen.findByText('Update & Restart');
    expect(screen.queryByTestId(DIALOG_LINE)).toBeNull();
  });
});

describe('the button that restarts into an update that switches', () => {
  it('is busy on the row from the click until the host answers', async () => {
    const host = installHost(makeState());
    registerSwitch(UPDATE);
    renderRow();
    await screen.findByTestId(ROW_LINE);

    fireEvent.click(buttonOf('Update & Restart'));
    await waitFor(() => expect(isBusy('Update & Restart')).toBe(true));
    expect(host.restarts).toEqual(['oh.updates.updateAndRestart']);

    await host.answerRestart();
    await waitFor(() => expect(isBusy('Update & Restart')).toBe(false));
  });

  it('is busy on the row of a downloaded update, and asks for its install', async () => {
    const host = installHost(makeState({ phase: 'downloaded', progressPercent: 100 }));
    registerSwitch(UPDATE);
    renderRow();
    await screen.findByTestId(ROW_LINE);

    fireEvent.click(buttonOf('Restart to install'));
    await waitFor(() => expect(isBusy('Restart to install')).toBe(true));
    expect(host.restarts).toEqual(['oh.updates.install']);

    await host.answerRestart();
    await waitFor(() => expect(isBusy('Restart to install')).toBe(false));
  });

  it('is busy in the dialog from the click until the host answers', async () => {
    const host = installHost(makeState());
    registerSwitch(UPDATE);
    render(<UpdateDialog onConfigureUpdates={() => {}} />);
    act(() => openUpdateDialog());
    await screen.findByTestId(DIALOG_LINE);

    fireEvent.click(buttonOf('Update & Restart'));
    await waitFor(() => expect(isBusy('Update & Restart')).toBe(true));
    expect(host.restarts).toEqual(['oh.updates.updateAndRestart']);

    await host.answerRestart();
    await waitFor(() => expect(isBusy('Update & Restart')).toBe(false));
  });

  it('is as it was where the update does not switch: asked, and never busy', async () => {
    const host = installHost(makeState());
    renderRow();
    await screen.findByText('Update & Restart');

    fireEvent.click(buttonOf('Update & Restart'));
    await waitFor(() => expect(host.restarts).toEqual(['oh.updates.updateAndRestart']));
    expect(isBusy('Update & Restart')).toBe(false);
    await host.answerRestart();
  });
});

describe('the places with no room for the line', () => {
  const DOWNLOADED = makeState({ phase: 'downloaded', progressPercent: 100 });

  function renderToast(): void {
    registerCapability('getAppUpdate', async () => null);
    render(
      <App>
        <AppUpdateToast onOpenUpdateSettings={() => {}} />
        <DialogOpen />
      </App>,
    );
  }

  async function openGearMenu(): Promise<void> {
    registerCapability('getAppUpdate', async () => null);
    render(
      <>
        <SettingsGearMenu onOpenSettings={() => {}} />
        <DialogOpen />
      </>,
    );
    fireEvent.click(screen.getByLabelText('Settings menu'));
  }

  it('the toast: "Restart to install" opens the Update dialog where the update switches', async () => {
    const host = installHost(DOWNLOADED);
    const updateOffer = registerSwitch(UPDATE);
    renderToast();
    await waitFor(() => expect(updateOffer).toHaveBeenCalled());

    fireEvent.click(await screen.findByText('Restart to install'));

    expect(dialogIsOpen()).toBe(true);
    expect(host.restarts).toEqual([]);
  });

  it('the toast: "Restart to install" restarts where it does not', async () => {
    const host = installHost(DOWNLOADED);
    renderToast();

    fireEvent.click(await screen.findByText('Restart to install'));

    await waitFor(() => expect(host.restarts).toEqual(['oh.updates.install']));
    expect(dialogIsOpen()).toBe(false);
    await host.answerRestart();
  });

  it.each<[string, AppUpdateState, string]>([
    ['an update that is found', makeState(), `Update to ${UPDATE} & Restart`],
    ['a downloaded update', DOWNLOADED, `Restart to Install ${UPDATE}`],
  ])('the gear menu: the item of %s opens the Update dialog where the update switches', async (_name, state, label) => {
    const host = installHost(state);
    const updateOffer = registerSwitch(UPDATE);
    await openGearMenu();
    await waitFor(() => expect(updateOffer).toHaveBeenCalled());

    fireEvent.click(await screen.findByText(label));

    expect(dialogIsOpen()).toBe(true);
    expect(host.restarts).toEqual([]);
  });

  it.each<[string, AppUpdateState, string, RestartCall]>([
    ['an update that is found', makeState(), `Update to ${UPDATE} & Restart`, 'oh.updates.updateAndRestart'],
    ['a downloaded update', DOWNLOADED, `Restart to Install ${UPDATE}`, 'oh.updates.install'],
  ])('the gear menu: the item of %s restarts where it does not', async (_name, state, label, call) => {
    const host = installHost(state);
    await openGearMenu();

    fireEvent.click(await screen.findByText(label));

    await waitFor(() => expect(host.restarts).toEqual([call]));
    expect(dialogIsOpen()).toBe(false);
    await host.answerRestart();
  });
});

describe('the setting "Switch with an update"', () => {
  it('stands under the install type, on until it is turned off', () => {
    const installation = byCategory('updates').filter((def) => def.subcategory === 'installation');
    expect(installation.map((def) => def.key)).toEqual(['updates.installType', 'updates.switchWithUpdate']);

    const def = getDef('updates.switchWithUpdate');
    expect(def?.type).toBe('boolean');
    expect(def?.default).toBe(true);
    expect(def?.scope).toBe('user');
  });

  it('is shown by the install that can switch, and by no other', () => {
    const def = getDef('updates.switchWithUpdate');
    expect(def?.when?.(readSetting)).toBe(false);
    registerSwitch(null);
    expect(def?.when?.(readSetting)).toBe(true);
  });
});
