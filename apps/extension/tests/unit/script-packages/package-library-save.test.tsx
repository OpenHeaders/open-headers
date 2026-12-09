/**
 * The Package Library's Save — a draft outside the shared header, on a
 * mounted tab — its Delete, which writes at once, and its New, the one
 * road to a new draft.
 *
 * A draft is the person's own; only its Save needs an act: the
 * package's create for a new one, its update for one that exists.
 * Delete and New are each drawn where the tab is handed the answer.
 *
 * Pins:
 *   - a person who holds the save gets Save and the keyboard save, and
 *     never the line;
 *   - a person who may only read can open a package and change it, gets
 *     no Save and no keyboard save, and reads the line at the top of
 *     the tab;
 *   - a new package asks the create and a package that exists the
 *     update, each alone;
 *   - a person who stops holding the save loses Save and the keyboard
 *     save, the draft kept;
 *   - Delete is beside an open package for who may delete, asks before
 *     it deletes, is absent for who may not, and goes when the answer
 *     is lost;
 *   - New is over the list for who may make a package and opens an
 *     empty draft, is absent for who may not, and goes when the answer
 *     is lost — a new draft already open staying.
 */

// The Delete's question measures itself as it opens.
import '../../helpers/resize-observer';

import { clearIdentitySnapshot, setWorkspaceOrgsProvider, type WorkspaceAct } from '@openheaders/core/identity';
import type { ScriptPackage } from '@openheaders/core/types';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import {
  A_READERS,
  seedBrowserJoinedToTheTeam,
  TEAM_WORKSPACE,
  theHostMirrors,
  workspaceOrgsOf,
} from '../../helpers/said-acts';

const HELPERS: ScriptPackage = {
  schemaVersion: 5,
  uid: 'pkg00001',
  path: 'scripts/helpers-pkg00001',
  name: 'helpers',
  description: 'Shared helpers',
  source: 'module.exports = {};',
};

vi.mock('@openheaders/ui/shared/hooks/readers/useScriptPackages', () => ({
  useScriptPackages: () => [HELPERS],
}));
vi.mock('@openheaders/ui/shared/sync/script-package-write-client', () => ({
  applyScriptPackageCreate: vi.fn(),
  applyScriptPackageUpdate: vi.fn(),
  applyScriptPackageDelete: vi.fn(),
}));
// The module source edits in a plain textarea here, not Monaco, whose language workers do not run under jsdom.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value, onChange }: { value?: string; onChange?: (next: string) => void }) => (
    <textarea data-testid="code-editor" value={value} onChange={(e) => onChange?.(e.target.value)} />
  ),
}));

const { default: PackageLibrary } = await import('@openheaders/ui/workbench/components/script-packages/PackageLibrary');
const { applyScriptPackageDelete } = await import('@openheaders/ui/shared/sync/script-package-write-client');

const LINE = 'You can only read this workspace. Changes here are not saved.';
const A_PACKAGE_EDITORS: readonly WorkspaceAct[] = ['workspace:read', 'script:update'];
const A_PACKAGE_AUTHORS: readonly WorkspaceAct[] = ['workspace:read', 'script:create'];

const withdraw = vi.fn();
const register = vi.fn((_save: () => void) => withdraw);

/** The answers the tab hands the page; each is held unless a case takes it. */
interface Handed {
  mayCreate?: boolean;
  mayDelete?: boolean;
}

const library = ({ mayCreate = true, mayDelete = true }: Handed = {}) => (
  <App>
    <PackageLibrary
      workspaceId={TEAM_WORKSPACE}
      registerSaveRef={register}
      mayCreate={mayCreate}
      mayDelete={mayDelete}
    />
  </App>
);

function mountLibrary(handed?: Handed) {
  return render(library(handed));
}

/** Save by its label — the button's accessible name carries its icon's too. */
const save = (): HTMLElement | null =>
  screen.queryAllByRole('button').find((each) => each.textContent === 'Save') ?? null;
const remove = (): HTMLElement | null =>
  screen.queryAllByRole('button').find((each) => each.textContent === 'Delete') ?? null;
const line = (): HTMLElement | null => screen.queryByText(LINE);
const helpersRow = (): HTMLElement => screen.getByRole('button', { name: 'helpers' });
const opensHelpers = () => fireEvent.click(helpersRow());
/** New by its label, as Save is found. */
const startNew = (): HTMLElement | null =>
  screen.queryAllByRole('button').find((each) => each.textContent === 'New') ?? null;
const startsANewOne = () => fireEvent.click(screen.getByRole('button', { name: /New/ }));
const packageName = (): HTMLInputElement => screen.getByLabelText('Package name') as HTMLInputElement;
const description = (): HTMLInputElement => screen.getByLabelText('Package description') as HTMLInputElement;

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  const record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
});

afterEach(() => {
  cleanup();
  clearIdentitySnapshot();
  vi.clearAllMocks();
});

describe("the Package Library's Save", () => {
  it('is offered, with the keyboard save, to a person who holds it — and no line', async () => {
    await theHostMirrors(A_PACKAGE_EDITORS);

    mountLibrary();
    opensHelpers();

    expect(save()).toBeTruthy();
    expect(register).toHaveBeenCalled();
    expect(line()).toBeNull();
  });

  it('is absent for a person who may only read, who can still change the draft and reads the line', async () => {
    await theHostMirrors(A_READERS);

    mountLibrary();
    opensHelpers();
    fireEvent.change(description(), { target: { value: 'Tried here' } });

    expect(description().value).toBe('Tried here');
    expect(save()).toBeNull();
    expect(register).not.toHaveBeenCalled();
    expect(line()).toBeTruthy();
  });

  it('asks the update for a package that exists, and the create for a new one', async () => {
    await theHostMirrors(A_PACKAGE_EDITORS);
    mountLibrary();

    opensHelpers();
    expect(save()).toBeTruthy();

    startsANewOne();
    expect(save()).toBeNull();
    expect(line()).toBeTruthy();

    await act(() => theHostMirrors(A_PACKAGE_AUTHORS));
    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
  });

  it('goes, with the keyboard save, when the person stops holding it — the draft kept', async () => {
    await theHostMirrors(A_PACKAGE_EDITORS);
    mountLibrary();
    opensHelpers();
    fireEvent.change(description(), { target: { value: 'Half written' } });
    expect(save()).toBeTruthy();

    await act(() => theHostMirrors(A_READERS));

    expect(save()).toBeNull();
    expect(withdraw).toHaveBeenCalled();
    expect(description().value).toBe('Half written');
    expect(line()).toBeTruthy();
  });
});

describe("the Package Library's Delete", () => {
  it('is beside an open package for who may delete, and asks before it deletes', async () => {
    await theHostMirrors(A_PACKAGE_EDITORS);
    mountLibrary({ mayDelete: true });
    opensHelpers();

    const button = remove();
    expect(button).toBeTruthy();
    if (button) fireEvent.click(button);

    expect(await screen.findByText('Delete this package?')).toBeTruthy();
    expect(applyScriptPackageDelete).not.toHaveBeenCalled();
  });

  it('is absent for who may not, beside the package they opened', async () => {
    await theHostMirrors(A_READERS);
    mountLibrary({ mayDelete: false });
    opensHelpers();

    expect(description().value).toBe('Shared helpers');
    expect(remove()).toBeNull();
  });

  it('goes when the answer is lost, the open package staying', async () => {
    await theHostMirrors(A_PACKAGE_EDITORS);
    const { rerender } = mountLibrary({ mayDelete: true });
    opensHelpers();
    expect(remove()).toBeTruthy();

    rerender(library({ mayDelete: false }));

    expect(description().value).toBe('Shared helpers');
    expect(remove()).toBeNull();
  });
});

describe("the Package Library's New", () => {
  it('is over the list for who may make a package, and opens an empty draft', async () => {
    await theHostMirrors(A_PACKAGE_AUTHORS);
    mountLibrary({ mayCreate: true });

    const button = startNew();
    expect(button).toBeTruthy();
    if (button) fireEvent.click(button);

    expect(packageName().value).toBe('');
    expect(save()).toBeTruthy();
  });

  it('is absent for who may not, over the list of packages they can still open', async () => {
    await theHostMirrors(A_READERS);
    mountLibrary({ mayCreate: false });

    expect(helpersRow()).toBeTruthy();
    expect(startNew()).toBeNull();

    opensHelpers();
    expect(description().value).toBe('Shared helpers');
  });

  it('goes when the answer is lost, a new draft already open staying', async () => {
    await theHostMirrors(A_PACKAGE_AUTHORS);
    const { rerender } = mountLibrary({ mayCreate: true });
    startsANewOne();
    fireEvent.change(packageName(), { target: { value: 'sums' } });
    expect(startNew()).toBeTruthy();

    rerender(library({ mayCreate: false }));

    expect(helpersRow()).toBeTruthy();
    expect(startNew()).toBeNull();
    expect(packageName().value).toBe('sums');
  });
});
