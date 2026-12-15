/**
 * Which of the host menu's commands are the page's own actions — the
 * ones the Keymap also binds — and when they stay quiet. The host's
 * menu takes a press the page left alone, and while a modal dialog is
 * shown the page leaves every one: so a command for the page is held to
 * the keymap's own rule there, by key or by click.
 */

import type { BridgeBroadcastContract } from '@openheaders/core/bridge';
import { isModalDialogShown } from '@openheaders/ui/shared/keyboard';

type MenuCommand = BridgeBroadcastContract['menuCommand']['command'];

const PAGE_COMMANDS: ReadonlySet<MenuCommand> = new Set(['newItem', 'newTab', 'import', 'closeTab', 'openSettings']);

/** Whether a menu command is one the page must not act on now: one of its own, while a modal dialog is shown. */
export function menuCommandIsQuiet(command: MenuCommand): boolean {
  return PAGE_COMMANDS.has(command) && isModalDialogShown();
}
