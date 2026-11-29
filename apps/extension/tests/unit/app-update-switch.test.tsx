// @vitest-environment jsdom
/**
 * A classic Windows install may switch to the Windows package in the
 * place of an update its person restarts into — the host's doing alone.
 * No surface that offers the update says so or asks: the Settings row,
 * the Update dialog, the toast and the gear menu each restart in one
 * click, as on any install.
 *
 * The one thing that install's page does of its own: the button that
 * restarts is busy from the click until the host answers, which may read
 * the PC first. The install is known by the `packageSwitch` capability
 * only it registers.
 */

import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/updates';
import { type AppUpdateState, type HostBridge, setHostBridge } from '@openheaders/core/bridge';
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
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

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
    subscribe: () => () => {},
    presence: () => () => {},
  };
  setHostBridge(bridge);
  return {
    restarts,
    answerRestart: async (): Promise<void> => {
      await act(async () => answerRestart());
    },
  };
}

/** The classic Windows install. */
function registerSwitch(): void {
  registerCapability('packageSwitch', () => ({
    read: async () => ({ phase: 'working' }),
    start: async () => ({ phase: 'working' }),
  }));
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

const DOWNLOADED = makeState({ phase: 'downloaded', progressPercent: 100 });

describe('the button that restarts into an update, on a classic Windows install', () => {
  it('is busy on the row from the click until the host answers', async () => {
    const host = installHost(makeState());
    registerSwitch();
    renderRow();
    await screen.findByText('Update & Restart');

    fireEvent.click(buttonOf('Update & Restart'));
    await waitFor(() => expect(isBusy('Update & Restart')).toBe(true));
    expect(host.restarts).toEqual(['oh.updates.updateAndRestart']);

    await host.answerRestart();
    await waitFor(() => expect(isBusy('Update & Restart')).toBe(false));
  });

  it('is busy on the row of a downloaded update, and asks for its install', async () => {
    const host = installHost(DOWNLOADED);
    registerSwitch();
    renderRow();
    await screen.findByText('Restart to install');

    fireEvent.click(buttonOf('Restart to install'));
    await waitFor(() => expect(isBusy('Restart to install')).toBe(true));
    expect(host.restarts).toEqual(['oh.updates.install']);

    await host.answerRestart();
    await waitFor(() => expect(isBusy('Restart to install')).toBe(false));
  });

  it('is busy in the dialog from the click until the host answers', async () => {
    const host = installHost(makeState());
    registerSwitch();
    render(<UpdateDialog onConfigureUpdates={() => {}} />);
    act(() => openUpdateDialog());
    await screen.findByText('Update & Restart');

    fireEvent.click(buttonOf('Update & Restart'));
    await waitFor(() => expect(isBusy('Update & Restart')).toBe(true));
    expect(host.restarts).toEqual(['oh.updates.updateAndRestart']);

    await host.answerRestart();
    await waitFor(() => expect(isBusy('Update & Restart')).toBe(false));
  });

  it('is as it was on every other install: asked, and never busy', async () => {
    const host = installHost(makeState());
    renderRow();
    await screen.findByText('Update & Restart');

    fireEvent.click(buttonOf('Update & Restart'));
    await waitFor(() => expect(host.restarts).toEqual(['oh.updates.updateAndRestart']));
    expect(isBusy('Update & Restart')).toBe(false);
    await host.answerRestart();
  });
});

describe('a restart into an update, on a classic Windows install', () => {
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

  it('the toast: "Restart to install" restarts in one click, and opens no dialog', async () => {
    const host = installHost(DOWNLOADED);
    registerSwitch();
    renderToast();

    fireEvent.click(await screen.findByText('Restart to install'));

    await waitFor(() => expect(host.restarts).toEqual(['oh.updates.install']));
    expect(dialogIsOpen()).toBe(false);
    await host.answerRestart();
  });

  it.each<[string, AppUpdateState, string, RestartCall]>([
    ['an update that is found', makeState(), `Update to ${UPDATE} & Restart`, 'oh.updates.updateAndRestart'],
    ['a downloaded update', DOWNLOADED, `Restart to Install ${UPDATE}`, 'oh.updates.install'],
  ])('the gear menu: the item of %s restarts in one click, and opens no dialog', async (_name, state, label, call) => {
    const host = installHost(state);
    registerSwitch();
    await openGearMenu();

    fireEvent.click(await screen.findByText(label));

    await waitFor(() => expect(host.restarts).toEqual([call]));
    expect(dialogIsOpen()).toBe(false);
    await host.answerRestart();
  });
});

describe('the Update dialog', () => {
  it('opens over a dialog that is already up: the toast summons it while Settings may be open', async () => {
    installHost(makeState());
    render(<UpdateDialog onConfigureUpdates={() => {}} />);
    act(() => openUpdateDialog());

    await screen.findByText('Update & Restart');
    // Dialogs stack at 1000 in the order they first opened; this one is told to stand above.
    expect(document.querySelector<HTMLElement>('.ant-modal-wrap')?.style.zIndex).toBe('1100');
  });
});

describe('the Installation section', () => {
  it('holds the install type alone: no setting of a switch with an update', () => {
    const installation = byCategory('updates').filter((def) => def.subcategory === 'installation');
    expect(installation.map((def) => def.key)).toEqual(['updates.installType']);
  });
});
