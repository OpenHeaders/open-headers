/**
 * The Paired devices page read with no page: how a ledger row becomes a
 * line (its list, its state, its user), which lines are listed and
 * counted, and what a line says from the facts its client said — its
 * name, the line under it as whole parts, and what the hover card adds.
 * A line whose client said less says less; nothing is guessed.
 */

import { getTranslator, loadCatalog } from '@openheaders/i18n';
import {
  type DeviceEntry,
  entriesOf,
  isEnded,
} from '@openheaders/ui/workbench/components/server-admin/devices/device-entry';
import {
  deviceCardFacts,
  deviceLine,
  isPersonLine,
} from '@openheaders/ui/workbench/components/server-admin/devices/device-line';
import {
  compareLastUsed,
  countEntries,
  listEntries,
} from '@openheaders/ui/workbench/components/server-admin/devices/devices-view';
import { formatDay } from '@openheaders/ui/workbench/components/server-admin/section-chrome';
import type { TokenRow } from '@openheaders/ui/workbench/settings/components/backend-tokens/use-token-ledger';
import { describe, expect, it } from 'vitest';
import { makeTokenRow } from '../helpers/token-row';

const NOW = 1_760_000_000_000;
const DAY = 86_400_000;
const t = getTranslator('en');

const USERS = new Map([
  ['u-jane', 'Jane Doe'],
  ['u-richard', 'Richard Roe'],
]);

const LAPTOP = makeTokenRow({
  id: 'tok-laptop',
  label: "Jane's MacBook",
  userId: 'u-jane',
  createdAt: NOW - 9 * DAY,
  lastUsedAt: NOW - 60_000,
  client: {
    kind: 'desktop',
    version: '2026.11.3',
    platform: 'macos',
    deviceName: 'Janes-MacBook-Pro.local',
    saidAt: NOW,
  },
});
const BUILD_BOX = makeTokenRow({
  id: 'tok-build',
  label: 'Build box',
  createdAt: NOW - 8 * DAY,
  lastUsedAt: NOW - 3 * DAY,
  client: { kind: 'cli', version: '2026.11.1', platform: 'ubuntu', saidAt: NOW },
});
const AGENT = makeTokenRow({
  id: 'tok-agent',
  label: 'Nightly agent',
  createdAt: NOW - 7 * DAY,
  lastUsedAt: NOW - DAY,
  client: { kind: 'agent', name: 'nightly-runner', version: '1.4.0', saidAt: NOW },
});
const OLDER_APP = makeTokenRow({
  id: 'tok-older',
  label: 'Older app',
  createdAt: NOW - 6 * DAY,
  lastUsedAt: NOW - 2 * DAY,
  client: { kind: 'desktop', saidAt: NOW },
});
const NEVER_USED = makeTokenRow({ id: 'tok-never', createdAt: NOW - 5 * DAY });
const SAME_MACHINE = makeTokenRow({
  id: 'tok-nm',
  label: 'NM: Chrome · ab12',
  kind: 'nmSession',
  createdAt: NOW - 4 * DAY,
  lastUsedAt: NOW - 1_000,
  client: { kind: 'extension', version: '2026.11.3', browser: 'chrome', platform: 'macos', saidAt: NOW },
});
const REVOKED = makeTokenRow({
  id: 'tok-revoked',
  label: 'Old laptop',
  userId: 'u-gone',
  createdAt: NOW - 30 * DAY,
  lastUsedAt: NOW - 20 * DAY,
  revokedAt: NOW - 10 * DAY,
});
const BEFORE_KINDS: TokenRow = { id: 'tok-early', createdAt: NOW - 41 * DAY, lastUsedAt: null, revokedAt: null };
const JANE_TAB = makeTokenRow({
  id: 'ses-jane',
  label: 'password:jane.doe@openheaders.io',
  userId: 'u-jane',
  kind: 'session',
  createdAt: NOW - 2 * DAY,
  expiresAt: NOW + 28 * DAY,
  lastUsedAt: NOW - 5_000,
  client: { kind: 'web', version: '2026.11.3', browser: 'firefox', platform: 'windows', saidAt: NOW },
});
const RICHARD_APP = makeTokenRow({
  id: 'ses-richard',
  label: 'device:desktop:Richards-PC',
  userId: 'u-richard',
  kind: 'session',
  createdAt: NOW - 40 * DAY,
  expiresAt: NOW - 10 * DAY,
  lastUsedAt: NOW - 11 * DAY,
  client: { kind: 'desktop', platform: 'windows', deviceName: 'Richards-PC', saidAt: NOW },
});
const NOBODY = makeTokenRow({
  id: 'ses-nobody',
  label: 'sso:john.doe@openheaders.io',
  kind: 'session',
  createdAt: NOW - DAY,
  expiresAt: NOW + 29 * DAY,
});

const LEDGER = [
  LAPTOP,
  BUILD_BOX,
  AGENT,
  OLDER_APP,
  NEVER_USED,
  SAME_MACHINE,
  REVOKED,
  BEFORE_KINDS,
  JANE_TAB,
  RICHARD_APP,
  NOBODY,
];
const CONNECTED = new Set(['tok-laptop', 'tok-nm', 'ses-jane', 'tok-revoked', 'ses-richard']);
const ENTRIES = entriesOf(LEDGER, CONNECTED, USERS, NOW);

function entry(id: string): DeviceEntry {
  const found = ENTRIES.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`no line ${id}`);
  return found;
}

function ids(entries: readonly DeviceEntry[]): string[] {
  return entries.map((listed) => listed.id);
}

const day = (ms: number): string => formatDay('en', ms);

describe('a ledger row as a line', () => {
  it('stands a sign-in under sessions and everything else under devices', () => {
    expect(ids(ENTRIES.filter((listed) => listed.group === 'session'))).toEqual([
      'ses-jane',
      'ses-richard',
      'ses-nobody',
    ]);
    // A same-machine browser and a row made before the kind was kept are devices.
    expect(entry('tok-nm').group).toBe('device');
    expect(entry('tok-early').group).toBe('device');
    expect(entry('tok-early').tokenKind).toBe('apiToken');
  });

  it('reads the state by what ended first: revoked, then expired, then whether its peer is connected', () => {
    expect(entry('tok-laptop').state).toBe('connected');
    expect(entry('tok-build').state).toBe('idle');
    // Both are in the connected set: an ended line is never connected.
    expect(entry('tok-revoked').state).toBe('revoked');
    expect(entry('ses-richard').state).toBe('expired');
    expect(isEnded(entry('tok-revoked'))).toBe(true);
    expect(isEnded(entry('ses-richard'))).toBe(true);
    expect(isEnded(entry('tok-build'))).toBe(false);
  });

  it('names the bound user from the directory, by a cut id where it does not know them, and not at all where none', () => {
    expect(entry('tok-laptop').userName).toBe('Jane Doe');
    expect(entry('tok-revoked').userName).toBe('u-gone');
    expect(entry('tok-build').userName).toBeNull();
    expect(entry('tok-laptop').row).toBe(LAPTOP);
  });
});

describe('which lines are listed and counted', () => {
  it('lists the newest first', () => {
    expect(ids(listEntries(ENTRIES, '', 'everything'))).toEqual([
      'ses-nobody',
      'ses-jane',
      'tok-nm',
      'tok-never',
      'tok-older',
      'tok-agent',
      'tok-build',
      'tok-laptop',
      'tok-revoked',
      'ses-richard',
      'tok-early',
    ]);
  });

  it('narrows by a label, a user or a machine name, in any case', () => {
    expect(ids(listEntries(ENTRIES, '  BUILD ', 'everything'))).toEqual(['tok-build']);
    expect(ids(listEntries(ENTRIES, 'jane doe', 'everything'))).toEqual(['ses-jane', 'tok-laptop']);
    expect(ids(listEntries(ENTRIES, 'richards-pc', 'everything'))).toEqual(['ses-richard']);
    expect(listEntries(ENTRIES, 'nobody at all', 'everything')).toEqual([]);
  });

  it('narrows to a pressed count: connected now, the devices and the sessions that may still connect, the ended', () => {
    expect(ids(listEntries(ENTRIES, '', 'connected'))).toEqual(['ses-jane', 'tok-nm', 'tok-laptop']);
    expect(ids(listEntries(ENTRIES, '', 'devices'))).toEqual([
      'tok-nm',
      'tok-never',
      'tok-older',
      'tok-agent',
      'tok-build',
      'tok-laptop',
      'tok-early',
    ]);
    expect(ids(listEntries(ENTRIES, '', 'sessions'))).toEqual(['ses-nobody', 'ses-jane']);
    expect(ids(listEntries(ENTRIES, '', 'ended'))).toEqual(['tok-revoked', 'ses-richard']);
    // A search narrows a pressed count further.
    expect(ids(listEntries(ENTRIES, 'jane', 'devices'))).toEqual(['tok-laptop']);
  });

  it('counts the whole ledger, each line once among those that may connect or the ended', () => {
    expect(countEntries(ENTRIES)).toEqual({ connected: 3, devices: 7, sessions: 2, ended: 2 });
    expect(countEntries([])).toEqual({ connected: 0, devices: 0, sessions: 0, ended: 0 });
  });

  it('orders the Last used column never used first, then the stalest', () => {
    const order = [...ENTRIES].filter((listed) => listed.group === 'device').sort(compareLastUsed);
    expect(ids(order).slice(0, 2).sort()).toEqual(['tok-early', 'tok-never']);
    expect(ids(order).slice(2)).toEqual(['tok-revoked', 'tok-build', 'tok-older', 'tok-agent', 'tok-laptop', 'tok-nm']);
    expect(compareLastUsed(entry('tok-never'), entry('tok-early'))).toBe(0);
  });
});

describe('what a line says from its facts', () => {
  it('names a device by its label and says what it runs on, then when it was added', () => {
    expect(deviceLine(entry('tok-laptop'), t, 'en')).toEqual({
      name: "Jane's MacBook",
      parts: ['Desktop app', 'macOS', 'Janes-MacBook-Pro.local', `added ${day(LAPTOP.createdAt)}`],
    });
    expect(deviceLine(entry('tok-build'), t, 'en').parts).toEqual([
      'Command line',
      'Ubuntu',
      `added ${day(BUILD_BOX.createdAt)}`,
    ]);
  });

  it("says a browser page's browser with its operating system, and an agent's own name and version", () => {
    expect(deviceLine(entry('tok-nm'), t, 'en')).toEqual({
      name: 'NM: Chrome · ab12',
      parts: ['Browser extension', 'Chrome on macOS', `added ${day(SAME_MACHINE.createdAt)}`],
    });
    expect(deviceLine(entry('tok-agent'), t, 'en').parts).toEqual([
      'Agent',
      'nightly-runner 1.4.0',
      `added ${day(AGENT.createdAt)}`,
    ]);
  });

  it('says less where less was said, and only when it was added where nothing was', () => {
    expect(deviceLine(entry('tok-older'), t, 'en').parts).toEqual(['Desktop app', `added ${day(OLDER_APP.createdAt)}`]);
    // The line starts with its day, so the day's word starts the line.
    expect(deviceLine(entry('tok-never'), t, 'en')).toEqual({
      name: null,
      parts: [`Added ${day(NEVER_USED.createdAt)}`],
    });
  });

  it('names a sign-in by its user and says the client in one phrase, then when it was made and when it ends', () => {
    expect(isPersonLine(entry('ses-jane'))).toBe(true);
    expect(deviceLine(entry('ses-jane'), t, 'en')).toEqual({
      name: 'Jane Doe',
      parts: ['Firefox on Windows', `signed in ${day(JANE_TAB.createdAt)}`, `expires ${day(NOW + 28 * DAY)}`],
    });
    expect(deviceLine(entry('ses-richard'), t, 'en').parts).toEqual([
      'Desktop app on Windows',
      'Richards-PC',
      `signed in ${day(RICHARD_APP.createdAt)}`,
      `expires ${day(NOW - 10 * DAY)}`,
    ]);
  });

  it('names a sign-in bound to no user by its label, as a device is', () => {
    expect(isPersonLine(entry('ses-nobody'))).toBe(false);
    expect(deviceLine(entry('ses-nobody'), t, 'en')).toEqual({
      name: 'sso:john.doe@openheaders.io',
      parts: [`Signed in ${day(NOBODY.createdAt)}`, `expires ${day(NOW + 29 * DAY)}`],
    });
  });

  it('says the line in the reader’s language', async () => {
    await loadCatalog('de');
    const german = getTranslator('de');
    expect(deviceLine(entry('tok-nm'), german, 'de').parts.slice(0, 2)).toEqual([
      'Browser-Erweiterung',
      'Chrome unter macOS',
    ]);
  });
});

describe('what the hover card adds', () => {
  it("adds the client's version where it said one, and the token's whole ID always", () => {
    expect(deviceCardFacts(entry('tok-laptop'), t)).toEqual([
      { term: 'Version', value: '2026.11.3' },
      { term: 'ID', value: 'tok-laptop' },
    ]);
    expect(deviceCardFacts(entry('tok-never'), t)).toEqual([{ term: 'ID', value: 'tok-never' }]);
  });

  it("adds a sign-in's label where the line is named by its user, and not where the label is the name", () => {
    expect(deviceCardFacts(entry('ses-jane'), t)).toEqual([
      { term: 'Label', value: 'password:jane.doe@openheaders.io' },
      { term: 'Version', value: '2026.11.3' },
      { term: 'ID', value: 'ses-jane' },
    ]);
    expect(deviceCardFacts(entry('ses-nobody'), t)).toEqual([{ term: 'ID', value: 'ses-nobody' }]);
  });
});
