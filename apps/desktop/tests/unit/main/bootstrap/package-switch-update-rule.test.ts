/**
 * Whether an offered update switches a classic install to the Windows
 * package: everything that must hold beyond the switch by hand, one case
 * for each thing that holds it back, and the order they are asked in.
 */

import { describe, expect, it } from 'vitest';
import type { PackageOffer, PackageSwitchFacts } from '@/main/bootstrap/package-switch-eligibility';
import type { PackageSwitchRecord } from '@/main/bootstrap/package-switch-record';
import {
  UPDATE_SWITCH_CANCELS,
  UPDATE_SWITCH_TRIES,
  type UpdateSwitchFacts,
  type UpdateSwitchHold,
  updateSwitchVerdict,
} from '@/main/bootstrap/package-switch-update-rule';

const APP_VERSION = '2026.11.3-beta.14';
const UPDATE_VERSION = '2026.11.3-beta.15';
const HOME = 'C:\\Users\\John Doe';

function makeOffer(overrides: Partial<Extract<PackageOffer, { state: 'read' }>> = {}): PackageOffer {
  return { state: 'read', version: UPDATE_VERSION, stop: false, forThisArch: true, ramp: 100, ...overrides };
}

function makeFacts(overrides: Partial<PackageSwitchFacts> = {}): PackageSwitchFacts {
  return {
    installKind: 'nsis',
    windowsBuild: 26200,
    hasInstaller: true,
    treeIsPcArch: true,
    dataDir: `${HOME}\\AppData\\Roaming\\OpenHeaders`,
    classicDir: `${HOME}\\AppData\\Roaming\\OpenHeaders`,
    classicDirIsPlain: true,
    packageDir: `${HOME}\\AppData\\Local\\OpenHeaders-Data`,
    packageDirIsAbsent: true,
    packageInstalled: false,
    appVersion: APP_VERSION,
    offer: makeOffer(),
    ...overrides,
  };
}

function makeRecord(overrides: Partial<PackageSwitchRecord> = {}): PackageSwitchRecord {
  return { bucket: 0, tries: 0, cancels: 0, lastTriedVersion: null, never: null, ...overrides };
}

/** An install every rule lets switch with the update it is offered. */
function makeCase(overrides: Partial<UpdateSwitchFacts> = {}): UpdateSwitchFacts {
  return { facts: makeFacts(), enabled: true, record: makeRecord(), updateVersion: UPDATE_VERSION, ...overrides };
}

function held(hold: UpdateSwitchHold) {
  return { switches: false, hold };
}

describe('whether an update switches the install', () => {
  it('switches where everything holds, to the package the channel offers', () => {
    expect(updateSwitchVerdict(makeCase())).toEqual({ switches: true, version: UPDATE_VERSION });
  });

  it.each<[UpdateSwitchHold, Partial<UpdateSwitchFacts>]>([
    ['not-eligible', { facts: makeFacts({ packageInstalled: true }) }],
    ['not-eligible', { facts: makeFacts({ installKind: 'msi' }) }],
    ['not-eligible', { facts: makeFacts({ offer: makeOffer({ stop: true }) }) }],
    ['not-eligible', { facts: makeFacts({ offer: { state: 'unread' } }) }],
    ['switched-off', { enabled: false }],
    ['another-arch', { facts: makeFacts({ treeIsPcArch: false }) }],
    ['no-record', { record: null }],
    ['came-back', { record: makeRecord({ never: 'came-back' }) }],
    ['this-pc', { record: makeRecord({ never: 'this-pc' }) }],
    ['out-of-tries', { record: makeRecord({ tries: UPDATE_SWITCH_TRIES, lastTriedVersion: '2026.11.3-beta.12' }) }],
    ['cancelled-twice', { record: makeRecord({ tries: 2, cancels: UPDATE_SWITCH_CANCELS }) }],
    ['outside-ramp', { facts: makeFacts({ offer: makeOffer({ ramp: 0 }) }) }],
    ['package-tried', { record: makeRecord({ tries: 1, lastTriedVersion: UPDATE_VERSION }) }],
    ['package-tried', { record: makeRecord({ tries: 1, lastTriedVersion: '2026.11.3-beta.16' }) }],
    ['package-behind-update', { updateVersion: '2026.11.3-beta.16' }],
  ])('does not switch: %s', (hold, overrides) => {
    expect(updateSwitchVerdict(makeCase(overrides))).toEqual(held(hold));
  });

  it('is three tries in all and two cancels', () => {
    expect(UPDATE_SWITCH_TRIES).toBe(3);
    expect(UPDATE_SWITCH_CANCELS).toBe(2);
  });

  it('tries again with an update that offers a newer package, until the tries are spent', () => {
    const afterTwo = makeRecord({ tries: 2, cancels: 1, lastTriedVersion: '2026.11.3-beta.14' });
    expect(updateSwitchVerdict(makeCase({ record: afterTwo }))).toEqual({ switches: true, version: UPDATE_VERSION });
    expect(updateSwitchVerdict(makeCase({ record: { ...afterTwo, tries: 3 } }))).toEqual(held('out-of-tries'));
  });

  it('switches to a package newer than the update it replaces', () => {
    const facts = makeFacts({ offer: makeOffer({ version: '2026.11.3-beta.16' }) });
    expect(updateSwitchVerdict(makeCase({ facts }))).toEqual({ switches: true, version: '2026.11.3-beta.16' });
  });

  describe('the ramp', () => {
    it.each<[number, number, boolean]>([
      [0, 0, false],
      [0, 1, true],
      [1, 1, false],
      [49, 50, true],
      [50, 50, false],
      [99, 99, false],
      [99, 100, true],
    ])('bucket %d under a share of %d: %s', (bucket, ramp, switches) => {
      const verdict = updateSwitchVerdict(
        makeCase({ facts: makeFacts({ offer: makeOffer({ ramp }) }), record: makeRecord({ bucket }) }),
      );
      expect(verdict.switches).toBe(switches);
    });
  });

  describe('the order', () => {
    it("asks the switch's own rule first: an install that may not switch reads no record", () => {
      expect(
        updateSwitchVerdict(
          makeCase({ facts: makeFacts({ packageDirIsAbsent: false }), enabled: false, record: null }),
        ),
      ).toEqual(held('not-eligible'));
    });

    it('asks the setting before anything of the record', () => {
      expect(updateSwitchVerdict(makeCase({ enabled: false, record: makeRecord({ never: 'came-back' }) }))).toEqual(
        held('switched-off'),
      );
    });

    it('lets an end that is for good speak before the tries and the ramp', () => {
      const record = makeRecord({ never: 'came-back', tries: 3, cancels: 2, bucket: 99 });
      expect(updateSwitchVerdict(makeCase({ record }))).toEqual(held('came-back'));
    });
  });
});
