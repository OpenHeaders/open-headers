/**
 * The target picker of a workspace file's import, mounted.
 *
 * A browser joined to a team's server, with the team's workspace and
 * one of the device's own. The person is seated by what the server said
 * of its workspace and of itself.
 *
 * Pins:
 *   - "Pick existing" lists only the workspaces where a workspace file's
 *     import is held, and starts on the first of them — what the page's
 *     own landing asks is not enough;
 *   - "Current" is greyed where the shown workspace is not one of them;
 *   - "New" offers only the places whose server lets the person make a
 *     workspace, lands by default in one that does, and is greyed where
 *     none does;
 *   - a person who holds everything is offered every workspace and
 *     every place.
 */

import {
  clearIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  type ServerAct,
  setWorkspaceOrgsProvider,
  WORKSPACE_ACTS,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { ExtensionWorkspace, SyntheticIdentityRecord } from '@openheaders/core/types';
import { buildWorkspaceExport } from '@openheaders/core/workspace-export';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { type FC, useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(() => new Promise(() => undefined)),
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { PRESS_ACTS } from '@openheaders/ui/shared/permissions/press-acts';
import TargetControl, {
  type ImportTargetSelection,
} from '@openheaders/ui/workbench/components/workspace-export/preview/TargetControl';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import {
  A_READERS,
  OWN_WORKSPACE,
  SAID_ACTS_NOW,
  seedBrowserJoinedToTheTeam,
  settled,
  TEAM_ORG,
  TEAM_WORKSPACE,
  theWorkerKeeps,
  workspaceOf,
  workspaceOrgsOf,
} from '../../helpers/said-acts';

const t = getTranslator(DEFAULT_LOCALE);
const CURRENT = t('workbench.importExport.target.current');
const NEW = t('workbench.importExport.target.new');
const PICK_EXISTING = t('workbench.importExport.target.pickExisting');

const THE_TEAMS = "The team's";
const MY_OWN = 'My own';

const A_FILE = buildWorkspaceExport({
  exportedAt: SAID_ACTS_NOW,
  source: { app: 'extension', appVersion: '2026.11.3', platform: 'chrome' },
  scope: 'workspace',
  workspace: { uid: '01900000-aaaa-7000-8000-0000000000ff', name: 'Billing' },
  entities: {
    collections: [],
    folders: [],
    rules: [],
    requests: [],
    templates: [],
    environments: [],
    workspaceVars: { schemaVersion: 5, variables: [] },
    liveWorkflows: [],
    liveVariables: [],
    specs: [],
  },
});

let record: SyntheticIdentityRecord;
let workspaces: ExtensionWorkspace[];
let chosen: ImportTargetSelection[];

const Picker: FC<{ shown: string }> = ({ shown }) => {
  const [target, setTarget] = useState<ImportTargetSelection>({ mode: 'current' });
  return (
    <AntApp>
      <TargetControl
        target={target}
        onChange={(next) => {
          chosen.push(next);
          setTarget(next);
        }}
        workspaces={workspaces}
        activeWorkspaceId={shown}
        envelope={A_FILE}
      />
    </AntApp>
  );
};

/** The team's server said `acts` of its workspace and `ofItsServer` of itself, and the picker is drawn. */
async function pickerFor(
  acts: readonly WorkspaceAct[],
  ofItsServer: readonly ServerAct[],
  shown = OWN_WORKSPACE,
): Promise<void> {
  await theWorkerKeeps(acts, ofItsServer);
  await refreshIdentitySnapshotFromHostStorage();
  render(<Picker shown={shown} />);
  await act(settled);
}

const greyed = (choice: string): boolean =>
  screen.getByText(choice).closest('label')?.classList.contains('ant-segmented-item-disabled') ?? false;

async function choose(choice: string): Promise<void> {
  fireEvent.click(screen.getByText(choice));
  await act(settled);
}

/** The entries of the one open list under the switch, by the name each shows. */
function listed(): string[] {
  const list = screen.getByRole('combobox');
  fireEvent.mouseDown(list);
  fireEvent.click(list);
  return Array.from(document.querySelectorAll<HTMLElement>('.ant-select-item-option-content')).map(
    (entry) => entry.textContent ?? '',
  );
}

beforeAll(() => {
  // jsdom ships no observer for an open list to size itself with.
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  setCurrentHost('extension');
  chosen = [];
  record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
  workspaces = [
    { ...workspaceOf(TEAM_WORKSPACE, TEAM_ORG.id), name: THE_TEAMS },
    { ...workspaceOf(OWN_WORKSPACE, record.org.id), name: MY_OWN },
  ];
});

afterEach(() => {
  cleanup();
  setCurrentHost('extension');
  clearIdentitySnapshot();
});

describe("for a person who only reads the team's workspace, on a server that lets them make none", () => {
  it('"Pick existing" starts on the workspace of their own and lists it alone', async () => {
    await pickerFor(A_READERS, []);

    await choose(PICK_EXISTING);

    expect(chosen.at(-1)).toEqual({ mode: 'picked', workspaceId: OWN_WORKSPACE });
    expect(listed()).toEqual([MY_OWN]);
  });

  it('"Current" is greyed where the team\'s workspace is the one shown, and not where their own is', async () => {
    await pickerFor(A_READERS, [], TEAM_WORKSPACE);
    expect(greyed(CURRENT)).toBe(true);
    cleanup();

    await pickerFor(A_READERS, [], OWN_WORKSPACE);
    expect(greyed(CURRENT)).toBe(false);
  });

  it('"New" lands on the device, with no place to choose', async () => {
    await pickerFor(A_READERS, []);

    await choose(NEW);

    expect(chosen.at(-1)).toEqual({ mode: 'new', name: 'Billing', orgId: record.org.id });
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('"New" is greyed on the served tab, where the one place is that server', async () => {
    setCurrentHost('web');

    await pickerFor(A_READERS, []);

    expect(greyed(NEW)).toBe(true);
  });
});

describe("for a person who holds, on the team's workspace, what the page's own landing asks and no more", () => {
  it('"Pick existing" does not list the team\'s workspace', async () => {
    await pickerFor(['workspace:read', ...PRESS_ACTS['import.source']], []);

    await choose(PICK_EXISTING);

    expect(listed()).toEqual([MY_OWN]);
  });
});

describe('for a person the server lets make a workspace', () => {
  it('"New" lands on the server by default and offers both places', async () => {
    await pickerFor(A_READERS, ['workspace:create']);

    await choose(NEW);

    expect(chosen.at(-1)).toEqual({ mode: 'new', name: 'Billing', orgId: TEAM_ORG.id });
    expect(listed()).toHaveLength(2);
  });

  it('"New" is offered on the served tab', async () => {
    setCurrentHost('web');

    await pickerFor(A_READERS, ['workspace:create']);

    expect(greyed(NEW)).toBe(false);
  });
});

describe("for a person who holds everything on the team's workspace", () => {
  it('"Pick existing" lists both workspaces and starts on the first', async () => {
    await pickerFor(WORKSPACE_ACTS, ['workspace:create']);

    await choose(PICK_EXISTING);

    expect(chosen.at(-1)).toEqual({ mode: 'picked', workspaceId: TEAM_WORKSPACE });
    expect(listed()).toEqual([THE_TEAMS, MY_OWN]);
  });

  it('"Current" is offered where the team\'s workspace is the one shown', async () => {
    await pickerFor(WORKSPACE_ACTS, ['workspace:create'], TEAM_WORKSPACE);

    expect(greyed(CURRENT)).toBe(false);
  });
});
