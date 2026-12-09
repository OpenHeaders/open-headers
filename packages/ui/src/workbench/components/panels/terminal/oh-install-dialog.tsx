/**
 * What a surface that types an `oh` line into a terminal tab shares: the
 * executable's name on the host the tab runs on, and the dialog shown
 * where that host has no `oh` yet — the install line for the host's own
 * platform, with a press that opens a terminal to run it in.
 */

import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp, Typography } from 'antd';
import { useCallback } from 'react';
import { OH_INSTALL_COMMAND_POSIX, OH_INSTALL_COMMAND_WINDOWS } from '../../shared/oh-install-command';

/**
 * `oh.exe` on Windows: PowerShell's built-in `oh` alias (Out-Host)
 * shadows the binary, while cmd resolves either form — the explicit
 * extension works in both, whatever the default profile's shell.
 */
export function ohExecutable(hostPlatform: string): string {
  return hostPlatform === 'win32' ? 'oh.exe' : 'oh';
}

export interface OhInstallOffer {
  /** The host's `process.platform`: the install line targets the host, where the pty spawns. */
  hostPlatform: string;
  /** What the surface says of why `oh` is needed, above the install line. */
  body: string;
  /** A person took the offer of a terminal to run the install line in. */
  onOpenTerminal: () => void;
}

type Modal = ReturnType<typeof AntApp.useApp>['modal'];

function showOhInstallDialog(modal: Modal, t: Translate, { hostPlatform, body, onOpenTerminal }: OhInstallOffer): void {
  const command = hostPlatform === 'win32' ? OH_INSTALL_COMMAND_WINDOWS : OH_INSTALL_COMMAND_POSIX;
  modal.info({
    okCancel: true,
    title: <span style={{ fontSize: 13, fontWeight: 600 }}>{t('workbench.terminal.cliGate.installTitle')}</span>,
    width: 420,
    centered: true,
    content: (
      <>
        <p style={{ fontSize: 12, margin: '4px 0 8px' }}>{body}</p>
        <Typography.Text code copyable style={{ fontSize: 11, wordBreak: 'break-all' }}>
          {command}
        </Typography.Text>
      </>
    ),
    okText: t('workbench.terminal.cliGate.installOk'),
    okButtonProps: { size: 'small' },
    cancelButtonProps: { size: 'small' },
    onOk: onOpenTerminal,
  });
}

/** The install dialog, under the app's theme. */
export function useOhInstallDialog(): (offer: OhInstallOffer) => void {
  const { modal } = AntApp.useApp();
  const t = useT();
  return useCallback((offer) => showOhInstallDialog(modal, t, offer), [modal, t]);
}
