// @vitest-environment jsdom
/**
 * The breadcrumb's name field while the path before it changes.
 *
 * A tab opened for a thing just made is drawn before its tree holds the
 * thing, so its path is short at first and grows once the tree has it.
 *
 * Pins:
 *   - a tab opened to be named shows the name in a field that holds the
 *     keyboard;
 *   - a path that grows while the field is open leaves the same field in
 *     the page, with the keyboard and what was typed, and Enter renames
 *     to it.
 */

import BreadcrumbBar from '@openheaders/ui/workbench/components/shell/BreadcrumbBar';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TAB_ID = 'req-folder-1';
/** How long the bar waits before it hands a new field the keyboard. */
const FOCUS_DELAY_MS = 50;

function nameField(container: HTMLElement): HTMLInputElement {
  const field = container.querySelector('input');
  if (field === null) throw new Error('the breadcrumb holds no name field');
  return field;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the breadcrumb of a tab opened to be named', () => {
  it('shows the name in a field that holds the keyboard', () => {
    const { container } = render(
      <BreadcrumbBar segments={['Rules', 'New Folder']} onRename={vi.fn()} autoRenameKey={TAB_ID} />,
    );
    act(() => {
      vi.advanceTimersByTime(FOCUS_DELAY_MS);
    });

    expect(nameField(container).value).toBe('New Folder');
    expect(document.activeElement).toBe(nameField(container));
  });

  it('keeps the field, the keyboard and what was typed when the path grows', () => {
    const onRename = vi.fn();
    const { container, rerender } = render(
      <BreadcrumbBar segments={['Rules', 'New Folder']} onRename={onRename} autoRenameKey={TAB_ID} />,
    );
    act(() => {
      vi.advanceTimersByTime(FOCUS_DELAY_MS);
    });
    const field = nameField(container);
    fireEvent.change(field, { target: { value: 'Invoices' } });

    rerender(
      <BreadcrumbBar
        segments={['API Requests', 'New Requests Collection', 'New Folder']}
        onRename={onRename}
        autoRenameKey={TAB_ID}
      />,
    );

    expect(nameField(container)).toBe(field);
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe('Invoices');
    expect([...container.querySelectorAll('.rules-breadcrumb')].map((crumb) => crumb.textContent)).toEqual([
      'API Requests',
      'New Requests Collection',
    ]);

    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onRename).toHaveBeenCalledExactlyOnceWith('Invoices');
  });
});
