/**
 * The terminal's door for a surface outside it that runs an `oh` line —
 * a new tab named for the line, started in the line's folder with the
 * line typed in, and the Terminal window brought forward. The host is
 * asked first whether it has `oh`: where it has none the install dialog
 * is shown and nothing is typed; where the host does not answer the
 * line is typed as it is, since the ask must never be what blocks the
 * terminal.
 *
 * `null` on a host with no terminal (every browser surface): a surface
 * there draws no press.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { hasCapability } from '@openheaders/core/capabilities';
import { useCallback } from 'react';
import { postTerminalReveal } from '../../../data/terminal-reveal';
import { ohExecutable, useOhInstallDialog } from './oh-install-dialog';
import { getWorkbenchTerminalTabs } from './terminal-instance';

export interface OhTerminalRun {
  /** What follows `oh` on the line. */
  args: string;
  /** The folder the line is run in. */
  cwd: string;
  /** The tab's name. */
  title: string;
  /** What the install dialog says of why `oh` is needed, where the host has none. */
  installBody: string;
}

export type RunOhInTerminal = (run: OhTerminalRun) => void;

export function useRunOhInTerminal(): RunOhInTerminal | null {
  const offerOhInstall = useOhInstallDialog();
  const run = useCallback<RunOhInTerminal>(
    ({ args, cwd, title, installBody }) => {
      const tabs = getWorkbenchTerminalTabs();
      if (tabs === null) return;
      const typeIn = (executable: string) => {
        tabs.createTab({ title, runOnce: { command: `${executable} ${args}`, cwd } });
        postTerminalReveal();
      };
      void hostBridge.call('oh.daemon.cli.status').then(
        (status) => {
          if (status.binaryInstalled) {
            typeIn(ohExecutable(status.hostPlatform));
            return;
          }
          offerOhInstall({
            hostPlatform: status.hostPlatform,
            body: installBody,
            onOpenTerminal: () => {
              tabs.createTab();
              postTerminalReveal();
            },
          });
        },
        () => typeIn('oh'),
      );
    },
    [offerOhInstall],
  );
  return hasCapability('terminal') ? run : null;
}
