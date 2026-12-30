// @vitest-environment jsdom
/**
 * The Commit list's row follows the diff on show — the file a diff's tab
 * or window shows is the row selected; when the diff steps to another
 * file the selection goes with it; a row picked by hand since stands
 * while the list is only read again.
 */

import type { WorkspaceTreeWorkingChangeWire } from '@openheaders/core/bridge';
import CommitChangesTree from '@openheaders/ui/workbench/components/panels/git/commit/CommitChangesTree';
import {
  EMPTY_CHECKED_STATE,
  splitChangeGroups,
} from '@openheaders/ui/workbench/components/panels/git/commit/commit-model';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// antd's Dropdown measures via rc-resize-observer — jsdom has none.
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

afterEach(cleanup);

const HEALTH = 'requests/openheaders-io.yaml';
const STATUS = 'requests/status-openheaders-io.yaml';
const ORDERS = 'requests/orders-openheaders-io.yaml';

function row(path: string): WorkspaceTreeWorkingChangeWire {
  return { path, status: 'M', unversioned: false, ignored: false };
}

function tree(paths: readonly string[], shownPath: string | null, heard: (paths: string[]) => void) {
  return (
    <AntApp>
      <CommitChangesTree
        groups={splitChangeGroups(paths.map(row))}
        checked={EMPTY_CHECKED_STATE}
        onSetChecked={() => undefined}
        onOpenFile={() => undefined}
        groupByDirectory={false}
        showIgnored={false}
        rowMenu={() => null}
        shownPath={shownPath}
        onSelectionChange={(rows) => heard(rows.map((selected) => selected.path))}
      />
    </AntApp>
  );
}

const last = (heard: ReturnType<typeof vi.fn<(paths: string[]) => void>>): string[] =>
  heard.mock.calls.at(-1)?.[0] ?? [];

describe('the Commit list beside a diff on show', () => {
  it('selects the row of the file the diff shows, and follows the diff to the file beside it', () => {
    const heard = vi.fn<(paths: string[]) => void>();
    const { rerender } = render(tree([HEALTH, STATUS, ORDERS], HEALTH, heard));
    expect(last(heard)).toEqual([HEALTH]);
    rerender(tree([HEALTH, STATUS, ORDERS], STATUS, heard));
    expect(last(heard)).toEqual([STATUS]);
  });

  it('selects nothing by itself while no diff is on show', () => {
    const heard = vi.fn<(paths: string[]) => void>();
    render(tree([HEALTH, STATUS], null, heard));
    expect(last(heard)).toEqual([]);
  });

  it('selects the row once the file comes to be listed', () => {
    const heard = vi.fn<(paths: string[]) => void>();
    const { rerender } = render(tree([], HEALTH, heard));
    expect(last(heard)).toEqual([]);
    rerender(tree([HEALTH, STATUS], HEALTH, heard));
    expect(last(heard)).toEqual([HEALTH]);
  });

  it('leaves a row picked by hand alone while the list is read again', () => {
    const heard = vi.fn<(paths: string[]) => void>();
    const { container, rerender } = render(tree([HEALTH, STATUS, ORDERS], HEALTH, heard));
    const picked = container.querySelector<HTMLElement>(`[data-testid="commit-tool-file"][data-path="${ORDERS}"]`);
    expect(picked).not.toBeNull();
    fireEvent.click(picked as HTMLElement);
    expect(last(heard)).toEqual([ORDERS]);
    rerender(tree([HEALTH, STATUS, ORDERS], HEALTH, heard));
    expect(last(heard)).toEqual([ORDERS]);
  });
});
