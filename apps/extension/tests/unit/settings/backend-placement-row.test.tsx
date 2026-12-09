// @vitest-environment jsdom
/**
 * Settings › Backup and Sync › Sync — where new workspaces go, mounted
 * over the page's own readers.
 *
 * A browser joined to a team's server. The person is seated by what the
 * server said of itself.
 *
 * Pins:
 *   - the row lists only the places whose server lets the person make a
 *     workspace, and is not drawn with one place or none to choose from;
 *   - it shows the place a new workspace lands in: the stored preference
 *     where that place takes one, else the first place that does;
 *   - a pick is kept as the person's preference;
 *   - nothing is drawn before the stored preference is read.
 */

import '../../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/backend';
import {
  clearIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  type ServerAct,
  setWorkspaceOrgsProvider,
} from '@openheaders/core/identity';
import { hostStorage, OH } from '@openheaders/core/storage';
import type { BackendConnection, Org, SyntheticIdentityRecord } from '@openheaders/core/types';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { BackendPlacementRow } from '@openheaders/ui/workbench/settings/components/backend-placement-row';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, seedSensitiveStorage } from '../../helpers/chrome-storage-backing';
import {
  A_READERS,
  seedBrowserJoinedToTheTeam,
  settled,
  TEAM_ORG,
  TEAM_SERVER,
  theWorkerKeeps,
  workspaceOrgsOf,
} from '../../helpers/said-acts';

const t = getTranslator(DEFAULT_LOCALE);
const THE_ROW = t('workbench.settings.backendPane.placement.section');

const THE_DEVICE = 'This browser';
const THE_TEAMS_SERVER = 'openheaders.io · server';
const A_SECOND_SERVER = 'staging.openheaders.io · server';

const SECOND_ORG: Org = {
  id: '01900000-0000-7000-8000-0000000000cc',
  name: 'staging.openheaders.io',
  hostKind: 'daemon',
  isPrivate: false,
};
const SECOND_SERVER: BackendConnection = {
  ...TEAM_SERVER,
  id: '01900000-0000-7000-8000-00000000bbbb',
  url: 'wss://staging.openheaders.io',
};

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

let record: SyntheticIdentityRecord;

/** A second server is joined, which said nothing of itself: a new workspace is offered on it. */
async function aSecondServerIsJoined(): Promise<void> {
  await seedSensitiveStorage(OH.backends.key, [TEAM_SERVER, SECOND_SERVER]);
  await hostStorage.set(OH.joinedOrgs, [
    { org: TEAM_ORG, backendId: TEAM_SERVER.id },
    { org: SECOND_ORG, backendId: SECOND_SERVER.id },
  ]);
}

function theRowIsMounted(): void {
  render(
    <App>
      <BackendPlacementRow />
    </App>,
  );
}

/** The team's server said `ofItsServer` of itself, the person's preference is `preferred`, and the row is drawn. */
async function rowFor(ofItsServer: readonly ServerAct[], preferred: string | null = null): Promise<void> {
  await theWorkerKeeps(A_READERS, ofItsServer);
  await hostStorage.set(OH.orgBindingPrefs, { defaultNewWorkspaceOrgId: preferred });
  await refreshIdentitySnapshotFromHostStorage();
  theRowIsMounted();
  await act(settled);
}

const drawn = (): boolean => screen.queryByText(THE_ROW) !== null;

const shown = (): string => document.querySelector('.ant-select-content')?.textContent ?? '';

/** The places of the open list, by the name each shows. */
function listed(): string[] {
  const list = screen.getByRole('combobox');
  fireEvent.mouseDown(list);
  fireEvent.click(list);
  return Array.from(document.querySelectorAll<HTMLElement>('.ant-select-item-option-content')).map(
    (entry) => entry.textContent ?? '',
  );
}

async function pick(place: string): Promise<void> {
  const entry = Array.from(document.querySelectorAll<HTMLElement>('.ant-select-item-option-content')).find(
    (candidate) => candidate.textContent === place,
  );
  if (!entry) throw new Error(`no place listed as "${place}"`);
  fireEvent.click(entry);
  await act(settled);
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  setCurrentHost('extension');
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
});

afterEach(() => {
  cleanup();
  __resetStoreForTests();
  clearIdentitySnapshot();
});

describe('for a person the server lets make a workspace', () => {
  it('lists both places and shows the server, where a new workspace lands with no preference', async () => {
    await rowFor(['workspace:create']);

    expect(shown()).toBe(THE_TEAMS_SERVER);
    expect(listed()).toEqual([THE_DEVICE, THE_TEAMS_SERVER]);
  });

  it('shows their stored preference', async () => {
    await rowFor(['workspace:create'], record.org.id);

    expect(shown()).toBe(THE_DEVICE);
  });

  it('keeps a pick as their preference, and shows it', async () => {
    await rowFor(['workspace:create']);

    listed();
    await pick(THE_DEVICE);

    expect(await hostStorage.get(OH.orgBindingPrefs)).toEqual({ defaultNewWorkspaceOrgId: record.org.id });
    expect(shown()).toBe(THE_DEVICE);
  });

  it('draws nothing before the stored preference is read', async () => {
    await theWorkerKeeps(A_READERS, ['workspace:create']);
    await refreshIdentitySnapshotFromHostStorage();

    theRowIsMounted();
    expect(drawn()).toBe(false);

    await act(settled);
    expect(drawn()).toBe(true);
  });
});

describe('for a person the server lets make none', () => {
  it('is not drawn: the device is the one place', async () => {
    await rowFor([]);

    expect(drawn()).toBe(false);
  });

  it('lists the device and a second server that takes one, and not the server that takes none', async () => {
    await aSecondServerIsJoined();

    await rowFor([]);

    expect(listed()).toEqual([THE_DEVICE, A_SECOND_SERVER]);
  });

  it('shows the first place that takes one where their preference names the server that takes none', async () => {
    await aSecondServerIsJoined();

    await rowFor([], TEAM_ORG.id);

    expect(shown()).toBe(THE_DEVICE);
  });
});
