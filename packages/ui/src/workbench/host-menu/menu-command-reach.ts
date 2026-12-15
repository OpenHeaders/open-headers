/**
 * Which of the host menu's commands are the page's own actions — the
 * ones the Keymap also binds — and when they stay quiet. The host's
 * menu takes a press the page left alone, and under a modal dialog the
 * page leaves every one: so a command for the page is held to the
 * keymap's own rule there, by key or by click.
 */

import type { BridgeBroadcastContract } from '@openheaders/core/bridge';
import { isInModalDialog } from '@openheaders/ui/shared/keyboard';

type MenuCommand = BridgeBroadcastContract['menuCommand']['command'];

const PAGE_COMMANDS: ReadonlySet<MenuCommand> = new Set(['newItem', 'newTab', 'import', 'closeTab']);

/** Whether a menu command is one the page must not act on while `focus` sits in a modal dialog. */
export function menuCommandIsQuiet(command: MenuCommand, focus: Element | null): boolean {
  return PAGE_COMMANDS.has(command) && isInModalDialog(focus);
}
