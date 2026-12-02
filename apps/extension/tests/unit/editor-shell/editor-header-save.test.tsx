/**
 * The editor header's Save and its read-only line — what a person sees
 * over a draft, on a mounted editor.
 *
 * Pins:
 *   - a person who holds the save gets Save and never the line;
 *   - a person who may only read gets no Save and the line, between the
 *     header and the editor's body;
 *   - while the answer is not known the header offers neither;
 *   - a header docked at the bottom keeps the line between the body and
 *     itself;
 *   - the vault's header offers Save to a person who may only read, and
 *     no line;
 *   - a person who stops holding the save loses Save and reads the line
 *     without the tab being opened again.
 */

import { clearIdentitySnapshot, setWorkspaceOrgsProvider } from '@openheaders/core/identity';
import { reset as resetSetting, set as setSetting } from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, render, screen } from '@testing-library/react';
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

const LINE = 'You can only read this workspace. Changes here are not saved.';

const onSave = vi.fn();

function mountEditor(props: Partial<TinyEditorProps> = {}, workspaceId: string | null = TEAM_WORKSPACE) {
  return render(tinyEditorTab({ kind: 'rule', entityId: 'rule0001', onSave, ...props }, workspaceId));
}

/** Save by its label — the button's accessible name carries its icon's too. */
const save = (): HTMLElement | null =>
  screen.queryAllByRole('button').find((each) => each.textContent === 'Save') ?? null;
const line = (): HTMLElement | null => screen.queryByText(LINE);

/** The editor's children in the order a person sees them: `order` first, then the markup. */
function seenOrder(): string[] {
  const editor = screen.getByTestId('tiny-editor');
  const header = editor.querySelector('.rules-editor-header');
  const band = editor.querySelector('[data-read-only-workspace="true"]');
  const name = (child: Element): string =>
    child === header
      ? 'header'
      : child === band
        ? 'line'
        : child === screen.getByTestId('tiny-editor-body')
          ? 'body'
          : '?';
  const docked = (child: Element): number => (/--bottom/.test(child.className) ? 1 : 0);
  return [...editor.children]
    .map((child, index) => ({ child, index }))
    .sort((a, b) => docked(a.child) - docked(b.child) || a.index - b.index)
    .map(({ child }) => name(child));
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  const record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
});

afterEach(() => {
  cleanup();
  resetSetting('appearance.editorHeaderPosition');
  clearIdentitySnapshot();
  vi.clearAllMocks();
});

describe("the editor header's Save", () => {
  it('is offered to a person who holds the save, with no line', async () => {
    await theHostMirrors(A_RULE_EDITORS);

    mountEditor();

    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
    save()?.click();
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('is absent for a person who may only read, who reads the line between the header and the body', async () => {
    await theHostMirrors(A_READERS);

    mountEditor();

    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
    expect(seenOrder()).toEqual(['header', 'line', 'body']);
  });

  it('is absent, and so is the line, while the answer is not known', async () => {
    await theHostMirrors(A_READERS);

    mountEditor({}, null);

    expect(save()).toBeNull();
    expect(line()).toBeNull();
  });

  it('leaves the line between the body and a header docked at the bottom', async () => {
    await theHostMirrors(A_READERS);
    setSetting('appearance.editorHeaderPosition', 'bottom');

    mountEditor();

    expect(seenOrder()).toEqual(['body', 'line', 'header']);
  });

  it("is offered on the vault's header to a person who may only read, with no line", async () => {
    await theHostMirrors(A_READERS);

    mountEditor({ kind: 'vault', entityId: 'vault' });

    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
  });

  it('goes, and the line comes, when the person stops holding the save', async () => {
    await theHostMirrors(A_RULE_EDITORS);
    mountEditor();
    expect(save()).toBeTruthy();

    await act(() => theHostMirrors(A_READERS));

    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
  });
});
