/**
 * What a line of the Paired devices page says, from its facts alone: its
 * name, the quiet line under it as whole parts, and what the hover card
 * adds. Nothing is guessed — a line whose client said less says less.
 */

import type { DaemonClientFacts } from '@openheaders/core/types';
import { BROWSER_DISPLAY_NAME, PLATFORM_DISPLAY_NAME } from '@openheaders/core/utils';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { formatDay } from '../section-chrome';
import { sentenceCase } from '../users/user-facts';
import type { DeviceEntry } from './device-entry';

const KIND_WORDS: Record<DaemonClientFacts['kind'], MessageKey> = {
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
  /** The line under the name, in order; a part is shown whole or left to the hover card. */
  readonly parts: readonly string[];
}

export interface DeviceCardFact {
  readonly term: string;
  readonly value: string;
}

/** A sign-in whose user the directory knows: the line is that person's. */
export function isPersonLine(entry: DeviceEntry): boolean {
  return entry.tokenKind === 'session' && entry.userName !== null;
}

function runsInBrowser(client: DaemonClientFacts): boolean {
  return client.kind === 'extension' || client.kind === 'web';
}

function osWord(client: DaemonClientFacts): string | null {
  return client.platform && client.platform !== 'unknown' ? PLATFORM_DISPLAY_NAME[client.platform] : null;
}

function browserWord(client: DaemonClientFacts): string | null {
  return client.browser && client.browser !== 'unknown' ? BROWSER_DISPLAY_NAME[client.browser] : null;
}

/** "Chrome on macOS", "Command line on Ubuntu", "Desktop app": a client in one phrase. */
function clientPhrase(client: DaemonClientFacts, t: Translate): string {
  const os = osWord(client);
  const what = (runsInBrowser(client) ? browserWord(client) : null) ?? t(KIND_WORDS[client.kind]);
  return os === null ? what : t('workbench.serverAdmin.devices.runsOn', { what, os });
}

/** What a device runs on: its kind, where, and the machine's own name. */
function deviceRunsOn(client: DaemonClientFacts, t: Translate): string[] {
  const kind = t(KIND_WORDS[client.kind]);
  if (client.kind === 'agent') return [kind, [client.name, client.version].filter(Boolean).join(' ')].filter(Boolean);
  const where = runsInBrowser(client) && browserWord(client) !== null ? clientPhrase(client, t) : osWord(client);
  return [kind, where, client.deviceName].filter((part): part is string => Boolean(part));
}

function whenParts(entry: DeviceEntry, t: Translate, locale: string): string[] {
  const made = t(
    entry.tokenKind === 'session' ? 'workbench.serverAdmin.devices.signedInOn' : 'workbench.serverAdmin.users.addedOn',
    { date: formatDay(locale, entry.createdAt) },
  );
  if (entry.expiresAt === null) return [made];
  return [made, t('workbench.serverAdmin.devices.expiresOn', { date: formatDay(locale, entry.expiresAt) })];
}

export function deviceLine(entry: DeviceEntry, t: Translate, locale: string): DeviceLine {
  const person = isPersonLine(entry);
  const runsOn =
    entry.client === null
      ? []
      : person
        ? [clientPhrase(entry.client, t), entry.client.deviceName].filter((part): part is string => Boolean(part))
        : deviceRunsOn(entry.client, t);
  const parts = [...runsOn, ...whenParts(entry, t, locale)];
  return {
    name: person ? entry.userName : entry.label,
    parts: parts.map((part, at) => (at === 0 ? sentenceCase(part, locale) : part)),
  };
}

/** What the line itself has no room for: a sign-in's label, the client's version, the token's ID. */
export function deviceCardFacts(entry: DeviceEntry, t: Translate): DeviceCardFact[] {
  const facts: DeviceCardFact[] = [];
  if (isPersonLine(entry) && entry.label !== null) {
    facts.push({ term: t('workbench.serverAdmin.devices.cardLabel'), value: entry.label });
  }
  if (entry.client?.version) {
    facts.push({ term: t('workbench.serverAdmin.build.versionLabel'), value: entry.client.version });
  }
  facts.push({ term: t('workbench.serverAdmin.devices.cardId'), value: entry.id });
  return facts;
}
