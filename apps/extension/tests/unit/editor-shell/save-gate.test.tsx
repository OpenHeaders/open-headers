/**
 * The shell's gate on a tab's save — who gets the keyboard save and the
 * close prompt's Save, on a mounted editor.
 *
 * A draft is the person's own; only its Save needs an act. The shell
 * registers the tab's save while the person holds that act on the
 * workspace the workbench shows, and withdraws it when they stop.
 *
 * Pins:
 *   - the save is registered for a person who holds it, and the
 *     registered save is the editor's own;
 *   - nothing is registered for a person who may only read, nor while
 *     the answer is not known;
 *   - a person who stops holding the save has it withdrawn, and gets it
 *     back when they hold it again;
 *   - a draft of a thing that does not exist yet asks the thing's
 *     create, not its update;
 *   - the vault's save is registered whoever the person is;
 *   - the tab's registry: a withdrawn tab offers no save, and a
 *     withdrawal that comes after a later registration leaves it.
 */

import { clearIdentitySnapshot, setWorkspaceOrgsProvider } from '@openheaders/core/identity';
import { useEditorRegistrations } from '@openheaders/ui/workbench/hooks/useEditorRegistrations';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import {
  A_READERS,
  A_RULE_EDITORS,
  seedBrowserJoinedToTheTeam,
  TEAM_WORKSPACE,
  theHostMirrors,
  workspaceOrgsOf,
} from '../../helpers/said-acts';
import { type TinyEditorProps, tinyEditorTab } from '../../helpers/shell-editor';

const onSave = vi.fn();
const withdraw = vi.fn();
const register = vi.fn((_save: () => void) => withdraw);

function mountEditor(props: Partial<TinyEditorProps> = {}, workspaceId: string | null = TEAM_WORKSPACE) {
  return render(
    tinyEditorTab({ kind: 'rule', entityId: 'rule0001', onSave, registerSaveRef: register, ...props }, workspaceId),
  );
}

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

describe('the save of a tab', () => {
  it("is registered for a person who holds it, and is the editor's own", async () => {
    await theHostMirrors(A_RULE_EDITORS);

    mountEditor();

    expect(register).toHaveBeenCalledTimes(1);
    register.mock.calls[0][0]();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(withdraw).not.toHaveBeenCalled();
  });

  it('is not registered for a person who may only read', async () => {
    await theHostMirrors(A_READERS);

    mountEditor();

    expect(register).not.toHaveBeenCalled();
  });

  it('is not registered while the answer is not known', async () => {
    await theHostMirrors(A_RULE_EDITORS);

    mountEditor({}, null);

    expect(register).not.toHaveBeenCalled();
  });

  it('is withdrawn when the person stops holding it, and registered again when they hold it again', async () => {
    await theHostMirrors(A_RULE_EDITORS);
    mountEditor();
    expect(register).toHaveBeenCalledTimes(1);

    await act(() => theHostMirrors(A_READERS));

    expect(withdraw).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledTimes(1);

    await act(() => theHostMirrors(A_RULE_EDITORS));

    expect(register).toHaveBeenCalledTimes(2);
    expect(withdraw).toHaveBeenCalledTimes(1);
  });

  it("asks the thing's create while the thing does not exist yet, not its update", async () => {
    await theHostMirrors(A_RULE_EDITORS);

    mountEditor({ entityId: null });
    expect(register).not.toHaveBeenCalled();

    await act(() => theHostMirrors(['workspace:read', 'rule:create']));
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("is registered for the vault's editor whoever the person is", async () => {
    await theHostMirrors(A_READERS);

    mountEditor({ kind: 'vault', entityId: 'vault' });

    expect(register).toHaveBeenCalledTimes(1);
  });

  it('is withdrawn when the tab goes', async () => {
    await theHostMirrors(A_RULE_EDITORS);
    const view = mountEditor();

    view.unmount();

    expect(withdraw).toHaveBeenCalledTimes(1);
  });
});

describe("the tab's save registry", () => {
  function mountRegistry() {
    const saveRefMap = { current: new Map<string, () => void>() };
    const noTabs: WorkbenchTab[] = [];
    const { result } = renderHook(() =>
      useEditorRegistrations({
        dirtyMap: { current: new Map<string, boolean>() },
        saveRefMap,
        updateTab: vi.fn(),
        allTabs: noTabs,
        rules: [],
        openDuplicateRuleScratch: vi.fn(),
        openDuplicateRequestScratch: vi.fn(),
      }),
    );
    return { saveRefMap, registrations: result.current };
  }

  it('offers the save of a registered tab, and none once it is withdrawn', () => {
    const { saveRefMap, registrations } = mountRegistry();
    const save = vi.fn();

    const withdrawIt = registrations.registerSaveRef('tab-1', save);
    expect(saveRefMap.current.get('tab-1')).toBe(save);

    withdrawIt();
    expect(saveRefMap.current.has('tab-1')).toBe(false);
  });

  it('leaves a later registration of the tab standing when an earlier one is withdrawn', () => {
    const { saveRefMap, registrations } = mountRegistry();
    const earlier = vi.fn();
    const later = vi.fn();

    const withdrawEarlier = registrations.registerSaveRef('tab-1', earlier);
    registrations.registerSaveRef('tab-1', later);
    withdrawEarlier();

    expect(saveRefMap.current.get('tab-1')).toBe(later);
  });
});
