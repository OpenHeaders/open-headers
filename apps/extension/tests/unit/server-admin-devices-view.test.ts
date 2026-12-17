/**
 * The Paired devices page read with no page: how a ledger row becomes a
 * line (its list, its state, its user), which lines are listed and
 * counted, what a line says from the facts its client said — its name
 * and what it runs on, as whole parts — what the open line lists, a
 * term a fact, and the marks it is drawn with. A line whose client said
 * less says less; nothing is guessed.
 */

import { GlobalOutlined, KeyOutlined, LaptopOutlined, RobotOutlined } from '@ant-design/icons';
import { getTranslator, loadCatalog } from '@openheaders/i18n';
import {
  AppleGlyph,
  ChromeGlyph,
  EdgeGlyph,
  FirefoxGlyph,
  UbuntuGlyph,
  WindowsGlyph,
} from '@openheaders/ui/shared/host-glyph';
import { CliIcon } from '@openheaders/ui/shared/icons';
import {
  type DeviceEntry,
  entriesOf,
  isEnded,
} from '@openheaders/ui/workbench/components/server-admin/devices/device-entry';
import { deviceFilters, deviceType } from '@openheaders/ui/workbench/components/server-admin/devices/device-filters';
import { deviceLine } from '@openheaders/ui/workbench/components/server-admin/devices/device-line';
import { brandMark, lineMark } from '@openheaders/ui/workbench/components/server-admin/devices/device-marks';
import {
  type DeviceFact,
  deviceOpenFacts,
} from '@openheaders/ui/workbench/components/server-admin/devices/device-open-facts';
import {
  compareDevice,
  compareLastUsed,
  compareState,
  countEntries,
  listEntries,
  listOf,
  searchEntries,
} from '@openheaders/ui/workbench/components/server-admin/devices/devices-view';
import { formatDayTime } from '@openheaders/ui/workbench/components/server-admin/section-chrome';
import type { TokenRow } from '@openheaders/ui/workbench/settings/components/backend-tokens/use-token-ledger';
import { describe, expect, it } from 'vitest';
import { makeDirectoryUser } from '../helpers/directory-user';
import { makeTokenRow } from '../helpers/token-row';

const NOW = 1_760_000_000_000;
const DAY = 86_400_000;
const t = getTranslator('en');

const JANE = makeDirectoryUser({ userId: 'u-jane', displayName: 'Jane Doe' });
const USERS = new Map([
  ['u-jane', JANE],
  ['u-richard', makeDirectoryUser({ userId: 'u-richard', displayName: 'Richard Roe' })],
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

const moment = (ms: number): string => formatDayTime('en', ms);

/** An open line's facts as a spec reads them: the term and the value, in order. */
function said(facts: readonly DeviceFact[]): string[] {
  return facts.map((fact) => `${fact.term}: ${fact.value}`);
}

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

  it("carries the bound user's directory record, for their colour and kind, and none where it is not known", () => {
    expect(entry('tok-laptop').user).toBe(JANE);
    expect(entry('ses-jane').user).toBe(JANE);
    expect(entry('tok-revoked').user).toBeNull();
    expect(entry('tok-build').user).toBeNull();
  });
});

describe('which lines are listed and counted', () => {
  it('stands each line in one list: what ended apart, then a sign-in or a device', () => {
    expect(listOf(entry('tok-laptop'))).toBe('devices');
    expect(listOf(entry('ses-jane'))).toBe('sessions');
    expect(listOf(entry('tok-revoked'))).toBe('ended');
    expect(listOf(entry('ses-richard'))).toBe('ended');
  });

  it('lists the newest first, and the ended the last to end first', () => {
    expect(ids(listEntries(ENTRIES, 'devices'))).toEqual([
      'tok-nm',
      'tok-never',
      'tok-older',
      'tok-agent',
      'tok-build',
      'tok-laptop',
      'tok-early',
    ]);
    expect(ids(listEntries(ENTRIES, 'sessions'))).toEqual(['ses-nobody', 'ses-jane']);
    const ended = entriesOf(
      [
        makeTokenRow({ id: 'tok-revoked-5d', createdAt: NOW - 9 * DAY, revokedAt: NOW - 5 * DAY }),
        makeTokenRow({ id: 'ses-expired-1d', kind: 'session', createdAt: NOW - 3 * DAY, expiresAt: NOW - DAY }),
        makeTokenRow({ id: 'tok-revoked-2d', createdAt: NOW - 8 * DAY, revokedAt: NOW - 2 * DAY }),
      ],
      new Set(),
      USERS,
      NOW,
    );
    expect(ids(listEntries(ended, 'ended'))).toEqual(['ses-expired-1d', 'tok-revoked-2d', 'tok-revoked-5d']);
  });

  it('narrows by a label, a user or a machine name, in any case, within the list', () => {
    const sought = (list: 'devices' | 'sessions' | 'ended', query: string): string[] =>
      ids(searchEntries(listEntries(ENTRIES, list), query));
    expect(sought('devices', '  BUILD ')).toEqual(['tok-build']);
    expect(sought('devices', 'jane doe')).toEqual(['tok-laptop']);
    expect(sought('sessions', 'jane doe')).toEqual(['ses-jane']);
    expect(sought('ended', 'richards-pc')).toEqual(['ses-richard']);
    expect(sought('devices', 'nobody at all')).toEqual([]);
  });

  it('counts the whole ledger, each line once', () => {
    expect(countEntries(ENTRIES)).toEqual({ devices: 7, sessions: 2, ended: 2 });
    expect(countEntries([])).toEqual({ devices: 0, sessions: 0, ended: 0 });
  });

  it('orders the Last used column never used first, then the stalest', () => {
    const order = [...ENTRIES].filter((listed) => listed.group === 'device').sort(compareLastUsed);
    expect(ids(order).slice(0, 2).sort()).toEqual(['tok-early', 'tok-never']);
    expect(ids(order).slice(2)).toEqual(['tok-revoked', 'tok-build', 'tok-older', 'tok-agent', 'tok-laptop', 'tok-nm']);
    expect(compareLastUsed(entry('tok-never'), entry('tok-early'))).toBe(0);
  });

  it('orders the Device column by the name each line is drawn with, and Status connected first', () => {
    const devices = listEntries(ENTRIES, 'devices');
    expect(ids([...devices].sort((a, b) => compareDevice(a, b, t, 'en')))).toEqual([
      'tok-build',
      'tok-laptop',
      'tok-agent',
      'tok-nm',
      'tok-older',
      // Two with no name, in the list's own order.
      'tok-never',
      'tok-early',
    ]);
    expect(ids([...devices].sort(compareState)).slice(0, 2)).toEqual(['tok-nm', 'tok-laptop']);
    expect(compareState(entry('ses-richard'), entry('tok-revoked'))).toBeLessThan(0);
  });
});

describe('what the columns filter by', () => {
  const filters = deviceFilters(ENTRIES, NOW, t, 'en');
  const held = (column: string, value: string): string[] =>
    ids(ENTRIES.filter((listed) => filters[column].has(listed, value)));

  it('tells a line’s type from its client, and a same-machine browser’s before its client said any', () => {
    expect(deviceType(entry('tok-laptop'))).toBe('desktop');
    expect(deviceType(entry('tok-never'))).toBe('unknown');
    const quiet = entriesOf([makeTokenRow({ id: 'tok-quiet', kind: 'nmSession' })], new Set(), USERS, NOW)[0];
    expect(deviceType(quiet)).toBe('extension');
    expect(held('entry', 'cli')).toEqual(['tok-build']);
    expect(held('entry', 'unknown')).toEqual(['tok-never', 'tok-revoked', 'tok-early', 'ses-nobody']);
  });

  it('offers each user the ledger names once, by name, one the directory lost by their cut id, and no user last', () => {
    expect(filters.user.values.map(({ label }) => label)).toEqual(['Jane Doe', 'Richard Roe', 'u-gone', 'No user']);
    expect(held('user', 'u-jane')).toEqual(['tok-laptop', 'ses-jane']);
    expect(held('user', 'oh:nobody')).toHaveLength(7);
  });

  it('holds what is connected now, an ended line never', () => {
    expect(held('state', 'connected')).toEqual(['tok-laptop', 'tok-nm', 'ses-jane']);
    expect(held('state', 'expired')).toEqual(['ses-richard']);
    expect(held('lastUsed', 'never')).toEqual(['tok-never', 'tok-early', 'ses-nobody']);
  });
});

describe('what a line says from its facts', () => {
  it('names a device by its label and says what it runs on: its kind, its operating system, the machine', () => {
    expect(deviceLine(entry('tok-laptop'), t)).toEqual({
      name: "Jane's MacBook",
      parts: ['Desktop app', 'macOS', 'Janes-MacBook-Pro.local'],
    });
    expect(deviceLine(entry('tok-build'), t).parts).toEqual(['Command line', 'Ubuntu']);
  });

  it("says a browser page's browser with its operating system, and an agent's own name and version", () => {
    expect(deviceLine(entry('tok-nm'), t)).toEqual({
      name: 'NM: Chrome · ab12',
      parts: ['Browser extension', 'Chrome on macOS'],
    });
    expect(deviceLine(entry('tok-agent'), t).parts).toEqual(['Agent', 'nightly-runner 1.4.0']);
  });

  it('says less where less was said, and the name alone where nothing was', () => {
    expect(deviceLine(entry('tok-older'), t).parts).toEqual(['Desktop app']);
    expect(deviceLine(entry('tok-never'), t)).toEqual({ name: null, parts: [] });
  });

  it('names a sign-in by what it signed in from, the kind under it where the name said a browser, and the machine', () => {
    expect(deviceLine(entry('ses-jane'), t)).toEqual({ name: 'Firefox on Windows', parts: ['Browser tab'] });
    expect(deviceLine(entry('ses-richard'), t)).toEqual({ name: 'Desktop app on Windows', parts: ['Richards-PC'] });
  });

  it('names a sign-in whose client said nothing by nothing: its label is the open line’s, never the line’s', () => {
    expect(deviceLine(entry('ses-nobody'), t)).toEqual({ name: null, parts: [] });
  });

  it('says the line in the reader’s language', async () => {
    await loadCatalog('de');
    expect(deviceLine(entry('tok-nm'), getTranslator('de')).parts).toEqual([
      'Browser-Erweiterung',
      'Chrome unter macOS',
    ]);
  });
});

describe('what an open line lists', () => {
  it('lists what the client said of itself, a term a fact, and only what it said', () => {
    expect(said(deviceOpenFacts(entry('tok-laptop'), t, 'en').client)).toEqual([
      'Kind: Desktop app',
      'Version: 2026.11.3',
      'Operating system: macOS',
      'Machine name: Janes-MacBook-Pro.local',
    ]);
    expect(said(deviceOpenFacts(entry('tok-nm'), t, 'en').client)).toEqual([
      'Kind: Browser extension',
      'Version: 2026.11.3',
      'Browser: Chrome',
      'Operating system: macOS',
    ]);
    expect(said(deviceOpenFacts(entry('tok-agent'), t, 'en').client)).toEqual([
      'Kind: Agent',
      'Name: nightly-runner',
      'Version: 1.4.0',
    ]);
    expect(said(deviceOpenFacts(entry('tok-older'), t, 'en').client)).toEqual(['Kind: Desktop app']);
    expect(deviceOpenFacts(entry('tok-never'), t, 'en').client).toEqual([]);
  });

  it("lists a device's label, when it was added and its whole ID; the day it was revoked where it was", () => {
    expect(said(deviceOpenFacts(entry('tok-laptop'), t, 'en').token)).toEqual([
      "Label: Jane's MacBook",
      `Added: ${moment(LAPTOP.createdAt)}`,
      'ID: tok-laptop',
    ]);
    expect(said(deviceOpenFacts(entry('tok-never'), t, 'en').token)).toEqual([
      `Added: ${moment(NEVER_USED.createdAt)}`,
      'ID: tok-never',
    ]);
    expect(said(deviceOpenFacts(entry('tok-revoked'), t, 'en').token)).toEqual([
      'Label: Old laptop',
      `Added: ${moment(REVOKED.createdAt)}`,
      `Revoked: ${moment(NOW - 10 * DAY)}`,
      'ID: tok-revoked',
    ]);
  });

  it("lists a sign-in's label, when it was made and when it ends, a past end included", () => {
    expect(said(deviceOpenFacts(entry('ses-jane'), t, 'en').token)).toEqual([
      'Label: password:jane.doe@openheaders.io',
      `Signed in: ${moment(JANE_TAB.createdAt)}`,
      `Expires: ${moment(NOW + 28 * DAY)}`,
      'ID: ses-jane',
    ]);
    expect(said(deviceOpenFacts(entry('ses-richard'), t, 'en').token)).toContain(`Expires: ${moment(NOW - 10 * DAY)}`);
  });
});

describe('the marks a line is drawn with', () => {
  const MARKED = entriesOf(
    [
      makeTokenRow({ id: 'tok-nm-quiet', label: 'NM: Firefox · 2858', kind: 'nmSession', createdAt: NOW - DAY }),
      makeTokenRow({
        id: 'tok-paired',
        label: 'Front desk Edge',
        createdAt: NOW - DAY,
        client: { kind: 'extension', browser: 'edge', platform: 'windows', saidAt: NOW },
      }),
    ],
    new Set(),
    USERS,
    NOW,
  );
  const marked = (id: string): DeviceEntry => MARKED.find((candidate) => candidate.id === id) ?? entry(id);

  it('draws a browser by its own logo, and leads its line with the operating system', () => {
    expect(lineMark(marked('tok-nm'))).toEqual({ Mark: ChromeGlyph, logo: true });
    expect(brandMark(marked('tok-nm'))).toBe(AppleGlyph);
    expect(lineMark(marked('tok-paired'))).toEqual({ Mark: EdgeGlyph, logo: true });
    expect(brandMark(marked('tok-paired'))).toBe(WindowsGlyph);
  });

  it('draws what a thing is where it is no browser, its line led by the operating system it said', () => {
    expect(lineMark(marked('tok-laptop'))).toEqual({ Mark: LaptopOutlined, logo: false });
    expect(brandMark(marked('tok-laptop'))).toBe(AppleGlyph);
    expect(lineMark(marked('tok-build'))).toEqual({ Mark: CliIcon, logo: false });
    expect(brandMark(marked('tok-build'))).toBe(UbuntuGlyph);
    expect(lineMark(marked('tok-agent'))).toEqual({ Mark: RobotOutlined, logo: false });
    expect(brandMark(marked('tok-agent'))).toBeNull();
  });

  it('draws a key where nothing was said, and a globe for a browser its own machine handed a token before it said which', () => {
    expect(lineMark(marked('tok-never'))).toEqual({ Mark: KeyOutlined, logo: false });
    expect(brandMark(marked('tok-never'))).toBeNull();
    expect(lineMark(marked('tok-nm-quiet'))).toEqual({ Mark: GlobalOutlined, logo: false });
    expect(brandMark(marked('tok-nm-quiet'))).toBeNull();
  });

  it('draws a sign-in as a device is drawn: by its browser or what it is, its line led by the operating system', () => {
    expect(lineMark(marked('ses-jane'))).toEqual({ Mark: FirefoxGlyph, logo: true });
    expect(brandMark(marked('ses-jane'))).toBe(WindowsGlyph);
    expect(lineMark(marked('ses-richard'))).toEqual({ Mark: LaptopOutlined, logo: false });
    expect(brandMark(marked('ses-richard'))).toBe(WindowsGlyph);
    expect(lineMark(marked('ses-nobody'))).toEqual({ Mark: KeyOutlined, logo: false });
  });
});
