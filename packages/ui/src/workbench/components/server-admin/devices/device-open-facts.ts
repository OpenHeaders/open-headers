/**
 * What an open line of the Paired devices page lists, from its facts
 * alone, a term a fact: what its client said of itself, and what the
 * ledger keeps of the token — its label, when it was made, when it ends
 * or ended, its ID. A fact that was not said has no line.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { formatDayTime } from '../section-chrome';
import type { DeviceEntry } from './device-entry';
import { browserWord, CLIENT_KIND_WORDS, osWord } from './device-line';

export interface DeviceFact {
  /** A word a spec finds the fact by. */
  readonly id: string;
  readonly term: string;
  readonly value: string;
}

export interface DeviceOpenFacts {
  /** What the client last said of itself; empty where it said nothing. */
  readonly client: readonly DeviceFact[];
  readonly token: readonly DeviceFact[];
}

function said(id: string, term: string, value: string | null | undefined): DeviceFact[] {
  return value ? [{ id, term, value }] : [];
}

export function deviceOpenFacts(entry: DeviceEntry, t: Translate, locale: string): DeviceOpenFacts {
  const { client } = entry;
  const when = (ms: number | null): string | null => (ms === null ? null : formatDayTime(locale, ms));
  return {
    client:
      client === null
        ? []
        : [
            ...said('kind', t('workbench.serverAdmin.devices.factKind'), t(CLIENT_KIND_WORDS[client.kind])),
            ...said('name', t('workbench.serverAdmin.users.nameLabel'), client.name),
            ...said('version', t('workbench.serverAdmin.build.versionLabel'), client.version),
            ...said('browser', t('workbench.serverAdmin.devices.factBrowser'), browserWord(client)),
            ...said('system', t('workbench.serverAdmin.devices.factSystem'), osWord(client)),
            ...said('machine', t('workbench.serverAdmin.devices.factMachine'), client.deviceName),
          ],
    token: [
      ...said('label', t('workbench.serverAdmin.devices.factLabel'), entry.label),
      ...said(
        'made',
        t(
          entry.group === 'session'
            ? 'workbench.serverAdmin.devices.factSignedIn'
            : 'workbench.serverAdmin.devices.factAdded',
        ),
        when(entry.createdAt),
      ),
      ...said('expires', t('workbench.serverAdmin.devices.factExpires'), when(entry.expiresAt)),
      ...said('revoked', t('workbench.serverAdmin.devices.stateRevoked'), when(entry.revokedAt)),
      ...said('id', t('workbench.serverAdmin.devices.factId'), entry.id),
    ],
  };
}
