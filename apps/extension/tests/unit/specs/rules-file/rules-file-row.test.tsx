// @vitest-environment jsdom
/**
 * The Specs section's first row — the workspace's rules file.
 *
 * Pins, the row (`useRulesFileTree`):
 *   - it is there whether the workspace has a rules file or not, under
 *     its tab's id, and opens the tab;
 *   - its menu holds Delete alone, for who may remove the file and only
 *     while there is one: the press asks the sidebar's confirm by the
 *     row's name, then removes;
 *   - for who may not, and where there is no file, the row has no menu
 *     and nothing for the Delete key to reach;
 *   - a filter keeps it by its name, and no workspace shown is no row;
 *   - its mark is the rules' own word, in the column a spec's format tag
 *     takes;
 *   - it ends with one dot: grey over a started file that is not made
 *     yet, the unsaved tone over a tab that holds work.

 * Pins, the section (`SpecsSection`), which is one list:
 *   - the row first, then the specs;
 *   - the row alone where the workspace has no spec, with no empty state;
 *   - with no row at all the section shows its empty state and Create.
 */

import { specFormatTag } from '@openheaders/ui/workbench/components/sidebar/icons';
import type { TreeRow } from '@openheaders/ui/workbench/components/sidebar/rows/tree-row';
import SpecsSection from '@openheaders/ui/workbench/components/sidebar/SpecsSection';
import { TreeNodeRow } from '@openheaders/ui/workbench/components/sidebar/TreeNodeRow';
import { useRulesFileTree } from '@openheaders/ui/workbench/components/sidebar/trees/rules-file/use-rules-file-tree';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';
import { setRulesFileStarted } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-started';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sectionList } from '../../../helpers/section-list';
import { facesOf } from '../../../helpers/sidebar-tree';

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(cleanup);

type RowParams = Parameters<typeof useRulesFileTree>[0];

function rowFor(over: Partial<RowParams> = {}) {
  const confirmDelete = vi.fn((_name: string, onConfirm: () => void) => onConfirm());
  const removeRulesFile = vi.fn();
  const onOpenRulesFile = vi.fn();
  const { result } = renderHook(() =>
    useRulesFileTree(
      {
        offers: { remove: true },
        sectionOpen: true,
        workspaceShown: true,
        fileExists: true,
        workspaceId: 'ws-payments',
        dirty: false,
        filterText: '',
        ...over,
      },
      { confirmDelete, removeRulesFile, onOpenRulesFile },
    ),
  );
  const [node = null] = facesOf(result.current);
  return { node, rows: result.current.rows, confirmDelete, removeRulesFile, onOpenRulesFile };
}

function shown<T>(drawn: T | null): T {
  if (drawn === null) throw new Error('nothing is shown');
  return drawn;
}

/** Draw the row as the sidebar does and open its menu; null where the row has none. */
async function menuOf(node: TreeNode): Promise<HTMLElement | null> {
  const noop = (): void => {};
  const { container } = render(
    <TreeNodeRow
      node={node}
      isSelected={false}
      isFocused={false}
      isRenaming={false}
      onClick={noop}
      onDoubleClick={noop}
      onStartRename={noop}
    />,
  );
  const trigger = container.querySelector('.rules-sidebar-item-menu');
  if (trigger === null) return null;
  fireEvent.click(trigger);
  return waitFor(() => {
    const open = document.querySelector<HTMLElement>('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu');
    if (open === null) throw new Error('the menu did not open');
    return open;
  });
}

describe('the rules file’s row', () => {
  it('is there under its tab’s id, by its name, and opens the tab — with a rules file or without one', () => {
    for (const fileExists of [true, false]) {
      const { node, onOpenRulesFile } = rowFor({ fileExists });
      expect(shown(node)).toMatchObject({ id: 'rules-file', label: 'Spec rules', kind: 'leaf', canRename: false });
      shown(node).onOpen?.();
      expect(onOpenRulesFile).toHaveBeenCalledTimes(1);
    }
  });

  it('draws its mark in the column a spec’s format tag takes, so its name lines up with the specs’', () => {
    const widthOf = (icon: React.ReactNode): string => {
      const { container, unmount } = render(<span>{icon}</span>);
      const width = container.querySelector<HTMLElement>('span > span')?.style.minWidth ?? '';
      unmount();
      return width;
    };
    const mark = widthOf(shown(rowFor().node).icon);
    expect(mark).toMatch(/^\d+px$/);
    expect(mark).toBe(widthOf(specFormatTag('ASYNC', '3.0', 'AsyncAPI 3.0')));
    expect(render(<span>{shown(rowFor().node).icon}</span>).getByTestId('rules-file-mark').textContent).toBe('LINT');
  });

  it('ends with no dot at rest, a grey one over a started file not made yet, the unsaved tone over work', () => {
    const dotOf = (node: TreeNode): string | null => {
      const { container, unmount } = render(<span>{node.badge}</span>);
      const dot = container.querySelector<HTMLElement>('.rules-sidebar-item-badge span');
      const tone = dot === null ? null : dot.style.background;
      unmount();
      return tone;
    };
    expect(dotOf(shown(rowFor().node))).toBeNull();

    setRulesFileStarted('ws-payments', true);
    expect(dotOf(shown(rowFor().node))).toBe('rgb(153, 153, 153)');
    expect(dotOf(shown(rowFor({ workspaceId: 'ws-billing' }).node))).toBeNull();

    const unsaved = dotOf(shown(rowFor({ dirty: true }).node));
    expect(unsaved).not.toBeNull();
    expect(unsaved).not.toBe('rgb(153, 153, 153)');
    setRulesFileStarted('ws-payments', false);
  });

  it('holds Delete alone in its menu; the press asks the confirm by the row’s name, then removes', async () => {
    const { node, confirmDelete, removeRulesFile } = rowFor();
    const menu = shown(await menuOf(shown(node)));
    const entries = within(menu).getAllByRole('menuitem');
    expect(entries.map((entry) => entry.textContent)).toEqual(['Delete']);

    fireEvent.click(entries[0]);

    expect(confirmDelete).toHaveBeenCalledExactlyOnceWith('Spec rules', expect.any(Function));
    expect(removeRulesFile).toHaveBeenCalledTimes(1);
  });

  it('gives the Delete key the same press as the menu', () => {
    const { node, confirmDelete, removeRulesFile } = rowFor();
    shown(node).onDelete?.();
    expect(confirmDelete).toHaveBeenCalledExactlyOnceWith('Spec rules', expect.any(Function));
    expect(removeRulesFile).toHaveBeenCalledTimes(1);
  });

  it('has no menu and nothing to delete for who may not remove the file, and where there is none', async () => {
    for (const over of [{ offers: { remove: false } }, { fileExists: false }]) {
      const { node } = rowFor(over);
      expect(shown(node).canDelete).toBe(false);
      expect(shown(node).onDelete).toBeUndefined();
      expect(await menuOf(shown(node))).toBeNull();
      cleanup();
    }
  });

  it('is kept by a filter that its name holds, left out by one it does not, and absent with no workspace shown', () => {
    expect(rowFor({ filterText: 'SPEC r' }).node).not.toBeNull();
    expect(rowFor({ filterText: 'billing' }).node).toBeNull();
    expect(rowFor({ workspaceShown: false }).node).toBeNull();
  });
});

describe('the Specs section with the rules file’s row', () => {
  const SPEC: TreeRow = {
    id: 'spec-spec0001',
    tree: 'specs',
    kind: 'leaf',
    label: 'Billing spec',
    depth: 0,
    expandable: false,
    of: {},
  };

  function section(rulesFileRows: readonly TreeRow[], specNodes: readonly TreeRow[]) {
    const createNewSpec = vi.fn(async () => undefined);
    const { container } = render(
      <SpecsSection
        sectionsExpanded={{ specs: true }}
        toggleSection={() => undefined}
        createNewSpec={createNewSpec}
        rows={[...rulesFileRows, ...specNodes]}
        list={sectionList()}
      />,
    );
    return {
      createNewSpec,
      rows: () => screen.queryAllByTestId('row').map((row) => row.textContent),
      emptyCreate: () => container.querySelector<HTMLElement>('.rules-sidebar-empty-state .rules-sidebar-create-btn'),
    };
  }

  it('lists the rules file first, then the specs', () => {
    const { rows, emptyCreate } = section(rowFor().rows, [SPEC]);
    expect(rows()).toEqual(['Spec rules', 'Billing spec']);
    expect(emptyCreate()).toBeNull();
  });

  it('shows the row alone where the workspace has no spec: no empty state under it', () => {
    const { rows, emptyCreate } = section(rowFor({ fileExists: false }).rows, []);
    expect(rows()).toEqual(['Spec rules']);
    expect(emptyCreate()).toBeNull();
  });

  it('shows its empty state with no row at all, and its Create makes a spec', () => {
    const { createNewSpec, rows, emptyCreate } = section([], []);
    expect(rows()).toEqual([]);
    const create = emptyCreate();
    if (create === null) throw new Error('no empty state');
    fireEvent.click(create);
    expect(createNewSpec).toHaveBeenCalledTimes(1);
  });
});
