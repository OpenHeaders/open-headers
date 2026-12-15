/**
 * What a line of the Paired devices page says, from its facts alone: its
 * name, and under it what the thing runs on, as whole parts. Nothing is
 * guessed — a line whose client said less says less, and one whose
 * client said nothing says its name alone. When a line was made and when
 * it ends are the open line's to say (`device-open-facts`).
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
  /** A sign-in's user, else the label; null where neither was said. */
  readonly name: string | null;
  /** The line under the name, in order; a part is shown whole or not at all. */
  readonly parts: readonly string[];
}

/** A sign-in whose user the directory knows: the line is that person's. */
export function isPersonLine(entry: DeviceEntry): boolean {
  return entry.tokenKind === 'session' && entry.userName !== null;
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

export function deviceLine(entry: DeviceEntry, t: Translate): DeviceLine {
  const person = isPersonLine(entry);
  const { client } = entry;
  const parts =
    client === null
      ? []
      : person
        ? [clientPhrase(client, t), client.deviceName].filter((part): part is string => Boolean(part))
        : deviceRunsOn(client, t);
  return { name: person ? entry.userName : entry.label, parts };
}
