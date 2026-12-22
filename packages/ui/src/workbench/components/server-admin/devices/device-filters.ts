/**
 * What the Paired devices columns filter by: the kind of thing a line
 * is, the user it is bound to, its state, and when it was last used.
 * The keys are the table's columns'. A kind, a user and a state lead
 * with the mark their column draws them with (`filter-marks`).
 */

import type { DaemonClientFacts } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { compareNames } from '../compare-names';
import { dotMark, FILTER_MARK_PX, personMark } from '../filter-marks';
import type { FilterValue, ListFilters } from '../list-filter';
import { momentFilter } from '../moment-filter';
import { isDeactivated, isServiceAccount } from '../users/user-facts';
import type { DeviceEntry, DeviceState } from './device-entry';
import { CLIENT_KIND_WORDS } from './device-line';
import { NOBODY } from './device-owner';
import { STATE_TONE, STATE_WORDS } from './device-state-words';
import { kindMark } from './KindMark';

type DeviceType = DaemonClientFacts['kind'] | 'unknown';

const TYPES: ReadonlyArray<DaemonClientFacts['kind']> = ['extension', 'web', 'desktop', 'cli', 'agent', 'daemon'];
const STATES: readonly DeviceState[] = ['connected', 'idle', 'expired', 'revoked'];

/** What a line is: what its client said, and a browser where its own machine handed it a token before it said so. */
export function deviceType(entry: DeviceEntry): DeviceType {
  return entry.client?.kind ?? (entry.tokenKind === 'nmSession' ? 'extension' : 'unknown');
}

const userOf = (entry: DeviceEntry): string => entry.row.userId ?? NOBODY;

/** The users the ledger's lines are bound to, by name, and nobody last. */
function usersOffered(entries: readonly DeviceEntry[], t: Translate, locale: string): FilterValue[] {
  const bound = new Map<string, DeviceEntry>();
  for (const entry of entries) if (entry.userName !== null) bound.set(userOf(entry), entry);
  const users = [...bound].map(([value, { userName, user }]) => {
    const label = userName ?? '';
    return {
      value,
      label,
      mark: personMark({
        userId: value,
        name: label,
        service: user !== null && isServiceAccount(user),
        deactivated: user !== null && isDeactivated(user),
      }),
    };
  });
  users.sort((a, b) => compareNames(a.label, b.label, locale));
  return [...users, { value: NOBODY, label: t('workbench.serverAdmin.devices.noUser') }];
}

/** `entries` is the whole ledger: a user picked keeps their name when their last line leaves the list. */
export function deviceFilters(
  entries: readonly DeviceEntry[],
  now: number,
  t: Translate,
  locale: string,
): ListFilters<DeviceEntry> {
  return {
    entry: {
      values: [
        ...TYPES.map((kind) => ({
          value: kind,
          label: t(CLIENT_KIND_WORDS[kind]),
          mark: kindMark(kind, FILTER_MARK_PX),
        })),
        { value: 'unknown', label: t('workbench.serverAdmin.list.unknownType') },
      ],
      has: (entry, value) => deviceType(entry) === value,
    },
    user: { values: usersOffered(entries, t, locale), has: (entry, value) => userOf(entry) === value },
    state: {
      values: STATES.map((state) => ({
        value: state,
        label: t(STATE_WORDS[state]),
        mark: dotMark(STATE_TONE[state]),
      })),
      has: (entry, value) => entry.state === value,
    },
    lastUsed: momentFilter((entry) => entry.lastUsedAt, now, t),
  };
}
