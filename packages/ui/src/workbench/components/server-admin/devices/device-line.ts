/**
 * What a line of the Paired devices page says, from its facts alone: its
 * name, and under it what the thing runs on, as whole parts. A device is
 * named by its label; a sign-in by what it signed in from, as its client
 * said it — its person stands in the User column, as a device's does.
 * Nothing is guessed — a line whose client said less says less; a device
 * whose client said nothing says its label alone, and such a sign-in
 * nothing, since its label is the open line's. When a line was made and
 * when it ends are the open line's to say too (`device-open-facts`).
 */

import type { DaemonClientFacts } from '@openheaders/core/types';
import { BROWSER_DISPLAY_NAME, PLATFORM_DISPLAY_NAME } from '@openheaders/core/utils';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { DeviceEntry } from './device-entry';

export const CLIENT_KIND_WORDS: Record<DaemonClientFacts['kind'], MessageKey> = {
  extension: 'workbench.serverAdmin.devices.kind.extension',
  desktop: 'workbench.serverAdmin.devices.kind.desktop',
  web: 'workbench.serverAdmin.devices.kind.web',
  cli: 'workbench.serverAdmin.devices.kind.cli',
  daemon: 'workbench.serverAdmin.devices.kind.daemon',
  agent: 'workbench.serverAdmin.devices.kind.agent',
};

export interface DeviceLine {
  /** What a sign-in signed in from, or a device's label; null where neither was said. */
  readonly name: string | null;
  /** The line under the name, in order; a part is shown whole or not at all. */
  readonly parts: readonly string[];
}

function runsInBrowser(client: DaemonClientFacts): boolean {
  return client.kind === 'extension' || client.kind === 'web';
}

/** The operating system a client said, by its name; null where it said none it knows. */
export function osWord(client: DaemonClientFacts): string | null {
  return client.platform && client.platform !== 'unknown' ? PLATFORM_DISPLAY_NAME[client.platform] : null;
}

/** The browser a client said, by its name; null where it said none it knows. */
export function browserWord(client: DaemonClientFacts): string | null {
  return client.browser && client.browser !== 'unknown' ? BROWSER_DISPLAY_NAME[client.browser] : null;
}

/** "Chrome on macOS", "Command line on Ubuntu", "Desktop app": a client in one phrase. */
function clientPhrase(client: DaemonClientFacts, t: Translate): string {
  const os = osWord(client);
  const what = (runsInBrowser(client) ? browserWord(client) : null) ?? t(CLIENT_KIND_WORDS[client.kind]);
  return os === null ? what : t('workbench.serverAdmin.devices.runsOn', { what, os });
}

/** What a device runs on: its kind, where, and the machine's own name. */
function deviceRunsOn(client: DaemonClientFacts, t: Translate): string[] {
  const kind = t(CLIENT_KIND_WORDS[client.kind]);
  if (client.kind === 'agent') return [kind, [client.name, client.version].filter(Boolean).join(' ')].filter(Boolean);
  const where = runsInBrowser(client) && browserWord(client) !== null ? clientPhrase(client, t) : osWord(client);
  return [kind, where, client.deviceName].filter((part): part is string => Boolean(part));
}

/** What a sign-in signed in from, under its name: the kind where the name said a browser instead, and the machine. */
function signInRunsOn(client: DaemonClientFacts, t: Translate): string[] {
  const kind = runsInBrowser(client) && browserWord(client) !== null ? t(CLIENT_KIND_WORDS[client.kind]) : null;
  return [kind, client.deviceName].filter((part): part is string => Boolean(part));
}

export function deviceLine(entry: DeviceEntry, t: Translate): DeviceLine {
  const { client } = entry;
  const signIn = entry.tokenKind === 'session';
  if (client === null) return { name: signIn ? null : entry.label, parts: [] };
  if (signIn) return { name: clientPhrase(client, t), parts: signInRunsOn(client, t) };
  return { name: entry.label, parts: deviceRunsOn(client, t) };
}
