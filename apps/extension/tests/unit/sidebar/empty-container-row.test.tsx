// @vitest-environment jsdom
/**
 * What an open, empty container shows: a block on whole rows of its list
 * — its title, its sentence on one line, and a button for each thing
 * that may be added, read by its full words, side by side.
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

describe('the block of an empty container', () => {
  it('reads its title, its sentence, then a button a thing to add by its full words', () => {
    const onAddFolder = vi.fn();
    const row = draw(
      block({
        placeholderMessage: 'Add a rule or folder to get started.',
        placeholderActions: [
          { label: 'Add rule', icon: null, menuItems: [] },
          { label: 'Add folder', icon: null, onClick: onAddFolder },
        ],
      }),
    );

    expect(row.getAttribute('data-item-id')).toBe('col-col00001-empty');
    expect(row.querySelector('.rules-sidebar-placeholder-title')?.textContent).toBe('Collection is empty');
    expect(row.querySelector('.rules-sidebar-placeholder-message')?.textContent).toBe(
      'Add a rule or folder to get started.',
    );
    const buttons = [...row.querySelectorAll('.rules-sidebar-placeholder-actions > button')];
    expect(buttons.map((button) => button.textContent)).toEqual(['Add rule', 'Add folder']);

    fireEvent.click(buttons[1]);
    expect(onAddFolder).toHaveBeenCalledTimes(1);
  });

  it('says the whole of a cut sentence and of a cut button at their hover', () => {
    const row = draw(
      block({
        placeholderMessage: 'Add a rule or folder to get started.',
        placeholderActions: [{ label: 'Add folder', icon: null, onClick: noop }],
      }),
    );

    expect(row.querySelector<HTMLElement>('.rules-sidebar-placeholder-message')?.title).toBe(
      'Add a rule or folder to get started.',
    );
    expect(row.querySelector<HTMLElement>('button')?.title).toBe('Add folder');
  });

  it('reads its title and its sentence where it has no button', () => {
    const row = draw(
      block({ placeholderTitle: 'No templates yet', placeholderMessage: 'Save a rule as template from the editor.' }),
    );

    expect(row.querySelector('.rules-sidebar-placeholder-message')?.textContent).toBe(
      'Save a rule as template from the editor.',
    );
    expect(row.querySelector('.rules-sidebar-placeholder-actions')).toBeNull();
    expect(row.querySelectorAll('button')).toHaveLength(0);
  });

  it('is its title alone for who may add nothing', () => {
    const row = draw(block({}));

    expect(row.textContent).toBe('Collection is empty');
    expect(row.querySelector('.rules-sidebar-placeholder-message')).toBeNull();
  });
});
