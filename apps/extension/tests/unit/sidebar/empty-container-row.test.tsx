// @vitest-environment jsdom
/**
 * What an open, empty container shows: one row of the tree — the title,
 * then a button for each thing that may be added, read by a short word
 * and named in full at its hover; the sentence beside the title only
 * where there is no button, and at a hover of the row where there is.
 */

import { TreeNodeRow } from '@openheaders/ui/workbench/components/sidebar/TreeNodeRow';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

const noop = (): void => {};

function block(over: Partial<TreeNode>): TreeNode {
  return {
    id: 'col-col00001-empty',
    kind: 'placeholder',
    label: '',
    depth: 1,
    expandable: false,
    parentId: 'col-col00001',
    icon: null,
    canRename: false,
    canDelete: false,
    canAddChild: false,
    placeholderTitle: 'Collection is empty',
    ...over,
  };
}

function draw(node: TreeNode): HTMLElement {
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
  const row = container.querySelector<HTMLElement>('.rules-sidebar-placeholder');
  if (row === null) throw new Error('no block');
  return row;
}

describe('the row of an empty container', () => {
  it('reads its title, then a button a thing to add: a short word, named in full at its hover', () => {
    const onAddFolder = vi.fn();
    const row = draw(
      block({
        placeholderMessage: 'Add a rule or folder to get started.',
        placeholderActions: [{ label: 'Folder', title: 'Add folder', icon: null, onClick: onAddFolder }],
      }),
    );

    expect(row.getAttribute('data-item-id')).toBe('col-col00001-empty');
    expect(row.querySelector('.rules-sidebar-placeholder-title')?.textContent).toBe('Collection is empty');
    const buttons = [...row.querySelectorAll('button')];
    expect(buttons.map((button) => [button.textContent, button.title, button.getAttribute('aria-label')])).toEqual([
      ['Folder', 'Add folder', 'Add folder'],
    ]);

    fireEvent.click(buttons[0]);
    expect(onAddFolder).toHaveBeenCalledTimes(1);
  });

  it('says its sentence at a hover of the row where it has a button, and draws none', () => {
    const row = draw(
      block({
        placeholderMessage: 'Add a rule or folder to get started.',
        placeholderActions: [{ label: 'Folder', title: 'Add folder', icon: null, onClick: noop }],
      }),
    );

    expect(row.title).toBe('Add a rule or folder to get started.');
    expect(row.querySelector('.rules-sidebar-placeholder-message')).toBeNull();
  });

  it('reads its sentence beside the title where it has no button, whole at its hover', () => {
    const row = draw(
      block({ placeholderTitle: 'No templates yet', placeholderMessage: 'Save a rule as template from the editor.' }),
    );

    const message = row.querySelector<HTMLElement>('.rules-sidebar-placeholder-message');
    expect(message?.textContent).toBe('Save a rule as template from the editor.');
    expect(message?.title).toBe('Save a rule as template from the editor.');
    expect(row.querySelectorAll('button')).toHaveLength(0);
  });

  it('is its title alone for who may add nothing', () => {
    const row = draw(block({}));

    expect(row.textContent).toBe('Collection is empty');
    expect(row.title).toBe('');
  });
});
