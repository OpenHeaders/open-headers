/**
 * An import's doors that have no control of their own — the opener a
 * shortcut, the desktop menu and another surface reach, a text handed in
 * from the address field, a workspace file dropped on the shell, and
 * Migrate — on the mounted import windows.
 *
 * Pins:
 *   - where an import may not land in the shown workspace each of them
 *     is quiet: no window opens;
 *   - a dropped workspace file is still taken from the browser there, so
 *     the tab does not leave for the file;
 *   - where it may, each opens its window.
 */

import '@openheaders/ui/workbench/settings/schema/general';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { createRef, type FC, type RefObject, useRef } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  // The merge editor reaches Monaco, which probes this at import time;
  // jsdom does not ship it, and an import outruns any top-level statement.
  if (typeof document.queryCommandSupported !== 'function') {
    document.queryCommandSupported = () => false;
  }
});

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
import ImportExportModals, {
  type ImportExportModalsHandle,
} from '@openheaders/ui/workbench/components/workspace-export/ImportExportModals';

const noop = (): void => {};

const A_CURL = "curl 'https://api.openheaders.io/v1/invoices'";
const A_WORKSPACE_FILE = new File(['openheaders: 1\n'], 'team.openheaders.yaml', { type: 'application/yaml' });

const Shell: FC<{ mayImport: boolean; doors: RefObject<ImportExportModalsHandle | null> }> = ({ mayImport, doors }) => {
  const shell = useRef<HTMLDivElement>(null);
  return (
    <AntApp>
      <div ref={shell} data-testid="shell">
        <ImportExportModals
          ref={doors}
          mayImport={mayImport}
          onSwitchWorkspace={noop}
          onOpenRequest={noop}
          dropTargetRef={shell}
        />
      </div>
    </AntApp>
  );
};

function mounted(mayImport: boolean) {
  const doors = createRef<ImportExportModalsHandle>();
  const { getByTestId } = render(<Shell mayImport={mayImport} doors={doors} />);
  const handle = doors.current;
  if (handle === null) throw new Error('the import windows handed out no opener');
  return { handle, shell: getByTestId('shell') };
}

/** Drop a workspace file on the shell; resolves whether the browser was kept from taking the file itself. */
function dropOn(shell: HTMLElement): boolean {
  const drop = new Event('drop', { bubbles: true, cancelable: true });
  Object.defineProperty(drop, 'dataTransfer', { value: { files: [A_WORKSPACE_FILE], types: ['Files'] } });
  act(() => {
    shell.dispatchEvent(drop);
  });
  return drop.defaultPrevented;
}

const windowsOpen = (): number => document.querySelectorAll('.ant-modal').length;

/** Let a file's read, and the window it may open, run to their end. */
function settled(): Promise<void> {
  return act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
}

beforeAll(() => {
  // jsdom ships no observer for the import window's text field to size itself with.
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

beforeEach(() => {
  setCurrentHost('extension');
});

afterEach(cleanup);

describe('where an import may not land in the shown workspace', () => {
  it('the opener opens no window', async () => {
    const { handle } = mounted(false);

    act(() => handle.openImportSource());
    await settled();

    expect(windowsOpen()).toBe(0);
  });

  it('a text handed in opens no window', async () => {
    const { handle } = mounted(false);

    act(() => handle.openImportText(A_CURL));
    await settled();

    expect(windowsOpen()).toBe(0);
  });

  it('Migrate opens no window', async () => {
    const { handle } = mounted(false);

    act(() => handle.openMigrateTool());
    await settled();

    expect(windowsOpen()).toBe(0);
  });

  it('a dropped workspace file opens no window, and the tab does not leave for it', async () => {
    const { shell } = mounted(false);

    const keptFromTheBrowser = dropOn(shell);
    await settled();

    expect(windowsOpen()).toBe(0);
    expect(keptFromTheBrowser).toBe(true);
  });
});

describe('where an import may land in the shown workspace', () => {
  it('the opener opens the import window', async () => {
    const { handle } = mounted(true);

    act(() => handle.openImportSource());

    await waitFor(() => expect(windowsOpen()).toBe(1));
  });

  it('a text handed in opens its window', async () => {
    const { handle } = mounted(true);

    act(() => handle.openImportText(A_CURL));

    await waitFor(() => expect(windowsOpen()).toBe(1));
  });

  it('Migrate opens its window', async () => {
    const { handle } = mounted(true);

    act(() => handle.openMigrateTool());

    await waitFor(() => expect(windowsOpen()).toBe(1));
  });

  it('a dropped workspace file opens its window', async () => {
    const { shell } = mounted(true);

    const keptFromTheBrowser = dropOn(shell);

    await waitFor(() => expect(windowsOpen()).toBeGreaterThan(0));
    expect(keptFromTheBrowser).toBe(true);
  });
});
