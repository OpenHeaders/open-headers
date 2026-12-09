// @vitest-environment jsdom
/**
 * The terminal's door for a surface that runs an `oh` line. Pins:
 *   - a host with no terminal hands no door;
 *   - where the host has `oh`, the line is typed into a new tab under the
 *     name given, in the folder given, and the Terminal window is asked
 *     forward; on Windows the line starts with `oh.exe`;
 *   - where the host has no `oh`, nothing is typed: the install dialog
 *     says the surface's own sentence over the host's install line, and
 *     its press opens a plain terminal;
 *   - where the host does not answer, the line is typed as it is.
 */

import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import type { TerminalSession, TerminalSpawnOptions } from '@openheaders/core/capabilities';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { getWorkbenchTerminalTabs } from '@openheaders/ui/workbench/components/panels/terminal/terminal-instance';
import {
  type RunOhInTerminal,
  useRunOhInTerminal,
} from '@openheaders/ui/workbench/components/panels/terminal/use-run-oh-in-terminal';
import { subscribeTerminalReveal } from '@openheaders/ui/workbench/data/terminal-reveal';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntApp, ConfigProvider } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const RUN = {
  args: 'spec lint specs/notes-api-x7k2abcd/index.yaml',
  cwd: '/Users/dev/workspaces/notes',
  title: 'oh spec lint',
  installBody: 'This line is run by the oh command-line tool.',
};

type Status = { binaryInstalled: boolean; hostPlatform: string };

interface Typed {
  cwd: string | undefined;
  lines: string[];
}

let typed: Typed[];
let reveals: number;
let stopReveals: () => void;
let door: RunOhInTerminal | null;

function installTerminal(): void {
  registerCapability('terminal', () => ({
    spawn: async (options: TerminalSpawnOptions): Promise<TerminalSession> => {
      const shell: Typed = { cwd: options.cwd, lines: [] };
      typed.push(shell);
      return {
        id: `pty-${typed.length}`,
        write: (data) => {
          shell.lines.push(data);
        },
        resize: () => {},
        onData: () => () => {},
        onExit: () => () => {},
        hasChildren: async () => false,
        dispose: () => {},
      };
    },
  }));
}

/** A host that answers the one ask of whether it has `oh`, or does not answer it. */
function installHost(status: Status | null): void {
  const bridge: HostBridge = {
    async call(type, ..._args) {
      if (type === 'oh.daemon.cli.status' && status !== null) {
        return { configPath: '/Users/dev/.config/openheaders/cli.json', state: 'unconfigured', ...status } as never;
      }
      throw new Error(`unexpected rpc ${String(type)}`);
    },
    broadcast: () => {},
    subscribe: () => () => {},
    presence: () => () => {},
  };
  setHostBridge(bridge);
}

const Probe: React.FC = () => {
  door = useRunOhInTerminal();
  return null;
};

function mount(): void {
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <AntApp>
        <Probe />
      </AntApp>
    </ConfigProvider>,
  );
}

/** Every open tab's name, and what its first shell is started with and typed. */
async function shells(): Promise<Array<{ title: string | undefined } & Typed>> {
  const tabs = getWorkbenchTerminalTabs();
  if (tabs === null) throw new Error('registry unavailable');
  const out: Array<{ title: string | undefined } & Typed> = [];
  for (const info of tabs.list()) {
    const before = typed.length;
    await tabs.getTab(info.id)?.ensureSession();
    out.push({ title: info.title, ...typed[before] });
  }
  return out;
}

beforeEach(() => {
  typed = [];
  reveals = 0;
  door = null;
  stopReveals = subscribeTerminalReveal(() => {
    reveals += 1;
  });
});

afterEach(() => {
  cleanup();
  stopReveals();
  const tabs = getWorkbenchTerminalTabs();
  for (const info of tabs?.list() ?? []) tabs?.closeTab(info.id);
  unregisterCapability('terminal');
});

describe('the terminal’s door for an oh line', () => {
  it('hands no door on a host with no terminal', () => {
    installHost({ binaryInstalled: true, hostPlatform: 'darwin' });
    mount();
    expect(door).toBeNull();
  });

  it('types the line into a new tab under the name given, in the folder given, and asks the Terminal window forward', async () => {
    installTerminal();
    installHost({ binaryInstalled: true, hostPlatform: 'darwin' });
    mount();

    door?.(RUN);

    await waitFor(() => expect(reveals).toBe(1));
    expect(await shells()).toEqual([
      { title: 'oh spec lint', cwd: RUN.cwd, lines: ['oh spec lint specs/notes-api-x7k2abcd/index.yaml\r'] },
    ]);
    expect(getWorkbenchTerminalTabs()?.activeId()).toBe(getWorkbenchTerminalTabs()?.list()[0].id);
  });

  it('starts the line with the executable’s own name on Windows', async () => {
    installTerminal();
    installHost({ binaryInstalled: true, hostPlatform: 'win32' });
    mount();

    door?.(RUN);

    await waitFor(() => expect(reveals).toBe(1));
    expect((await shells())[0].lines).toEqual(['oh.exe spec lint specs/notes-api-x7k2abcd/index.yaml\r']);
  });

  it('types nothing where the host has no oh: the dialog says the surface’s sentence over the install line, and its press opens a plain terminal', async () => {
    installTerminal();
    installHost({ binaryInstalled: false, hostPlatform: 'darwin' });
    mount();

    door?.(RUN);

    expect(await screen.findByRole('dialog', { name: 'Install the OpenHeaders CLI' })).toBeTruthy();
    expect(screen.getByText(RUN.installBody)).toBeTruthy();
    expect(screen.getByText('curl -fsSL https://updates.openheaders.com/install.sh | sh')).toBeTruthy();
    expect(getWorkbenchTerminalTabs()?.list()).toEqual([]);
    expect(reveals).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Open a terminal' }));

    await waitFor(() => expect(reveals).toBe(1));
    const opened = await shells();
    expect(opened).toHaveLength(1);
    expect(opened[0].title).toBeUndefined();
    expect(opened[0].lines).toEqual([]);
  });

  it('offers the install line of the host’s own platform', async () => {
    installTerminal();
    installHost({ binaryInstalled: false, hostPlatform: 'win32' });
    mount();

    door?.(RUN);

    expect(
      await screen.findByText('powershell -c "irm https://updates.openheaders.com/install.ps1 | iex"'),
    ).toBeTruthy();
  });

  it('types the line as it is where the host does not answer', async () => {
    installTerminal();
    installHost(null);
    mount();

    door?.(RUN);

    await waitFor(() => expect(reveals).toBe(1));
    expect((await shells())[0].lines).toEqual(['oh spec lint specs/notes-api-x7k2abcd/index.yaml\r']);
  });
});
