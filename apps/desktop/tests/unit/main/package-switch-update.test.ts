/**
 * The automatic switch's main-process side: when an offered update is
 * judged, what the page is told, what the person's restart into that
 * update does, and what is written into the install's record on the way.
 * The rule and the record are pinned where they live; the plane is a
 * stand-in here.
 */

import type { PackageSwitchUpdateOffer } from '@openheaders/core/bridge';
import { describe, expect, it, vi } from 'vitest';
import type { InstallKind } from '@/main/bootstrap/install-kind';
import type { PackageSwitchFacts } from '@/main/bootstrap/package-switch-eligibility';
import type { PackageSwitchRecord } from '@/main/bootstrap/package-switch-record';
import type { PackageSwitchJudged, UpdateSwitchHooks } from '@/main/package-switch-rpc';
import {
  createPackageSwitchUpdate,
  type OfferedUpdate,
  type PackageSwitchUpdateOptions,
  readSwitchWithUpdateSetting,
} from '@/main/package-switch-update';

const APP_VERSION = '2026.11.3-beta.14';
const UPDATE_VERSION = '2026.11.3-beta.15';
const HOME = 'C:\\Users\\John Doe';
const DATA_DIR = `${HOME}\\AppData\\Roaming\\OpenHeaders`;
const GET_OFFER = 'oh.desktop.packageSwitch.getUpdateOffer';

function makeFacts(overrides: Partial<PackageSwitchFacts> = {}): PackageSwitchFacts {
  return {
    installKind: 'nsis',
    windowsBuild: 26200,
    hasInstaller: true,
    treeIsPcArch: true,
    dataDir: DATA_DIR,
    classicDir: DATA_DIR,
    classicDirIsPlain: true,
    packageDir: `${HOME}\\AppData\\Local\\OpenHeaders-Data`,
    packageDirIsAbsent: true,
    packageInstalled: false,
    appVersion: APP_VERSION,
    offer: { state: 'read', version: UPDATE_VERSION, stop: false, forThisArch: true, ramp: 100 },
    ...overrides,
  };
}

function makeRecord(overrides: Partial<PackageSwitchRecord> = {}): PackageSwitchRecord {
  return { bucket: 0, tries: 0, cancels: 0, lastTriedVersion: null, never: null, ...overrides };
}

function found(overrides: Partial<OfferedUpdate> = {}): OfferedUpdate {
  return { phase: 'downloaded', availableVersion: UPDATE_VERSION, lastCheckedAt: 1_000, ...overrides };
}

interface RigOptions {
  installKind?: InstallKind | null;
  record?: PackageSwitchRecord | null;
  enabled?: boolean;
}

function makeRig(rigOptions: RigOptions = {}) {
  let facts = makeFacts();
  let record: PackageSwitchRecord | null = rigOptions.record === undefined ? makeRecord() : rigOptions.record;
  let enabled = rigOptions.enabled ?? true;
  let working = false;
  let hooks: UpdateSwitchHooks | null = null;
  /** What the plane's click reading says, and whether the installer then starts. */
  let clickFacts: PackageSwitchFacts | null = null;
  const judged = (): PackageSwitchJudged => ({ channel: 'beta', facts });
  const read = vi.fn(async () => judged());
  const beginWithUpdate = vi.fn(async (given: UpdateSwitchHooks) => {
    hooks = given;
    const began = given.admit({ channel: 'beta', facts: clickFacts ?? facts });
    working = began;
    return began;
  });
  const broadcast = vi.fn<(offer: PackageSwitchUpdateOffer) => void>();
  const saved: PackageSwitchRecord[] = [];
  const saveRecord = vi.fn((_dir: string, next: PackageSwitchRecord) => {
    record = next;
    saved.push(next);
    return true;
  });
  const loadRecord = vi.fn((_dir: string) => record);
  const log = { info: vi.fn(), warn: vi.fn() };
  const options: PackageSwitchUpdateOptions = {
    installKind: rigOptions.installKind === undefined ? 'nsis' : rigOptions.installKind,
    dataDir: DATA_DIR,
    plane: { read, working: () => working, beginWithUpdate },
    isEnabled: () => enabled,
    broadcast,
    log,
    seams: { loadRecord, saveRecord },
  };
  const update = createPackageSwitchUpdate(options);
  return {
    update,
    read,
    beginWithUpdate,
    broadcast,
    saveRecord,
    loadRecord,
    saved,
    log,
    record: () => record,
    setFacts: (next: Partial<PackageSwitchFacts>) => {
      facts = makeFacts(next);
    },
    setClickFacts: (next: Partial<PackageSwitchFacts>) => {
      clickFacts = makeFacts(next);
    },
    setEnabled: (next: boolean) => {
      enabled = next;
    },
    setWorking: (next: boolean) => {
      working = next;
    },
    /** The installer stops the switch that began. */
    stop: (code: number | null) => {
      working = false;
      hooks?.onStopped(code);
    },
  };
}

/** Lets a judgement that was begun reach its end. */
async function settled(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
}

async function offered(rig: ReturnType<typeof makeRig>): Promise<void> {
  rig.update.updateStateChanged(found());
  await settled();
}

describe('the setting', () => {
  it('is on until it is turned off', () => {
    expect(readSwitchWithUpdateSetting(undefined)).toBe(true);
    expect(readSwitchWithUpdateSetting({})).toBe(true);
    expect(readSwitchWithUpdateSetting({ 'updates.switchWithUpdate': true })).toBe(true);
    expect(readSwitchWithUpdateSetting({ 'updates.switchWithUpdate': false })).toBe(false);
  });
});

describe('an install that is not the classic one', () => {
  it.each<InstallKind | null>(['msix', 'msi', 'dev', null])('does nothing (%s)', async (installKind) => {
    const rig = makeRig({ installKind });
    const carryOn = vi.fn();

    rig.update.updateStateChanged(found());
    rig.update.settingChanged();
    await settled();

    expect(rig.update.dispatch(GET_OFFER)).toBeUndefined();
    expect(await rig.update.takeRestart(UPDATE_VERSION, carryOn)).toBe(false);
    expect(rig.read).not.toHaveBeenCalled();
    expect(rig.beginWithUpdate).not.toHaveBeenCalled();
    expect(rig.loadRecord).not.toHaveBeenCalled();
    expect(rig.broadcast).not.toHaveBeenCalled();
    expect(carryOn).not.toHaveBeenCalled();
  });
});

describe('an update that is found', () => {
  it('is judged, and the page is told it switches', async () => {
    const rig = makeRig();
    expect(await rig.update.dispatch(GET_OFFER)).toEqual({ version: null });

    await offered(rig);

    expect(rig.read).toHaveBeenCalledOnce();
    expect(rig.broadcast.mock.calls).toEqual([[{ version: UPDATE_VERSION }]]);
    expect(await rig.update.dispatch(GET_OFFER)).toEqual({ version: UPDATE_VERSION });
    expect(rig.saveRecord).not.toHaveBeenCalled();
  });

  it('answers only its own channel', () => {
    const rig = makeRig();
    expect(rig.update.dispatch('oh.desktop.packageSwitch.getState')).toBeUndefined();
    expect(rig.update.dispatch('oh.updates.getState')).toBeUndefined();
  });

  it.each<[string, RigOptions, Partial<PackageSwitchFacts>]>([
    ['the setting is off', { enabled: false }, {}],
    [
      'the install is outside the ramp',
      {},
      { offer: { state: 'read', version: UPDATE_VERSION, stop: false, forThisArch: true, ramp: 0 } },
    ],
    ['the record ends it', { record: makeRecord({ never: 'came-back' }) }, {}],
    ['the record cannot be kept', { record: null }, {}],
    ['a package is installed', {}, { packageInstalled: true }],
  ])('tells the page nothing where %s', async (_name, rigOptions, facts) => {
    const rig = makeRig(rigOptions);
    rig.setFacts(facts);

    await offered(rig);

    expect(rig.broadcast).not.toHaveBeenCalled();
    expect(await rig.update.dispatch(GET_OFFER)).toEqual({ version: null });
  });

  it('reads no record for an install that may not switch at all', async () => {
    const rig = makeRig();
    rig.setFacts({ installKind: 'msi' });

    await offered(rig);

    expect(rig.loadRecord).not.toHaveBeenCalled();
  });

  it('is judged once for a check, and again at the next check', async () => {
    const rig = makeRig();
    rig.update.updateStateChanged(found({ phase: 'available' }));
    rig.update.updateStateChanged(found({ phase: 'downloading' }));
    rig.update.updateStateChanged(found({ phase: 'downloaded' }));
    await settled();
    expect(rig.read).toHaveBeenCalledOnce();

    rig.update.updateStateChanged(found({ phase: 'checking' }));
    rig.update.updateStateChanged(found({ lastCheckedAt: 2_000 }));
    await settled();
    expect(rig.read).toHaveBeenCalledTimes(2);
    expect(rig.broadcast).toHaveBeenCalledOnce();
  });

  it('keeps what it told the page while the next check runs', async () => {
    const rig = makeRig();
    await offered(rig);

    rig.update.updateStateChanged(found({ phase: 'checking' }));

    expect(await rig.update.dispatch(GET_OFFER)).toEqual({ version: UPDATE_VERSION });
  });

  it('takes the offer back when the next check finds the ramp closed', async () => {
    const rig = makeRig();
    await offered(rig);

    rig.setFacts({ offer: { state: 'read', version: UPDATE_VERSION, stop: false, forThisArch: true, ramp: 0 } });
    rig.update.updateStateChanged(found({ lastCheckedAt: 2_000 }));
    await settled();

    expect(rig.broadcast.mock.calls).toEqual([[{ version: UPDATE_VERSION }], [{ version: null }]]);
  });

  it.each(['idle', 'error'])('takes the offer back when the update is gone (%s)', async (phase) => {
    const rig = makeRig();
    await offered(rig);

    rig.update.updateStateChanged({ phase, availableVersion: null, lastCheckedAt: 2_000 });

    expect(rig.broadcast.mock.calls).toEqual([[{ version: UPDATE_VERSION }], [{ version: null }]]);
  });

  it('is judged again when the setting changes', async () => {
    const rig = makeRig();
    await offered(rig);

    rig.setEnabled(false);
    rig.update.settingChanged();
    await settled();
    expect(await rig.update.dispatch(GET_OFFER)).toEqual({ version: null });

    rig.setEnabled(true);
    rig.update.settingChanged();
    await settled();
    expect(await rig.update.dispatch(GET_OFFER)).toEqual({ version: UPDATE_VERSION });
  });

  it('leaves the setting alone while no update is offered', async () => {
    const rig = makeRig();
    rig.update.settingChanged();
    await settled();
    expect(rig.read).not.toHaveBeenCalled();
  });

  it('tells the page nothing when this PC cannot be read', async () => {
    const rig = makeRig();
    rig.read.mockRejectedValueOnce(new Error('EIO'));

    await offered(rig);

    expect(rig.broadcast).not.toHaveBeenCalled();
    expect(rig.log.warn).toHaveBeenCalledOnce();
  });
});

describe('the restart into an update', () => {
  it('is the update service own where no offered update switches', async () => {
    const rig = makeRig({ enabled: false });
    await offered(rig);

    expect(await rig.update.takeRestart(UPDATE_VERSION, vi.fn())).toBe(false);
    expect(rig.beginWithUpdate).not.toHaveBeenCalled();
  });

  it('is the update service own for another update than the one that was judged', async () => {
    const rig = makeRig();
    await offered(rig);

    expect(await rig.update.takeRestart('2026.11.3-beta.16', vi.fn())).toBe(false);
    expect(await rig.update.takeRestart(null, vi.fn())).toBe(false);
    expect(rig.beginWithUpdate).not.toHaveBeenCalled();
  });

  it('begins the switch in the update place, the try written down before the installer starts', async () => {
    const rig = makeRig();
    const carryOn = vi.fn();
    await offered(rig);

    expect(await rig.update.takeRestart(UPDATE_VERSION, carryOn)).toBe(true);

    expect(rig.beginWithUpdate).toHaveBeenCalledOnce();
    expect(rig.saved).toEqual([makeRecord({ tries: 1, lastTriedVersion: UPDATE_VERSION })]);
    expect(carryOn).not.toHaveBeenCalled();
    // The line stays on the page while the installer works.
    expect(rig.broadcast).toHaveBeenCalledOnce();
  });

  it('judges again on the click own reading: a ramp closed meanwhile holds', async () => {
    const rig = makeRig();
    await offered(rig);
    rig.setClickFacts({ offer: { state: 'read', version: UPDATE_VERSION, stop: false, forThisArch: true, ramp: 0 } });

    expect(await rig.update.takeRestart(UPDATE_VERSION, vi.fn())).toBe(false);

    expect(rig.saveRecord).not.toHaveBeenCalled();
    expect(rig.broadcast.mock.calls).toEqual([[{ version: UPDATE_VERSION }], [{ version: null }]]);
  });

  it('is the update service own where the try cannot be written down', async () => {
    const rig = makeRig();
    await offered(rig);
    rig.saveRecord.mockReturnValueOnce(false);

    expect(await rig.update.takeRestart(UPDATE_VERSION, vi.fn())).toBe(false);
    expect(rig.log.warn).toHaveBeenCalledWith('the switch could not be written down: the update goes on by itself');
  });

  it('is the update service own where the switch cannot begin', async () => {
    const rig = makeRig();
    await offered(rig);
    rig.beginWithUpdate.mockRejectedValueOnce(new Error('EIO'));
    const carryOn = vi.fn();

    expect(await rig.update.takeRestart(UPDATE_VERSION, carryOn)).toBe(false);
    expect(carryOn).not.toHaveBeenCalled();

    // And a later restart is taken as any first one.
    expect(await rig.update.takeRestart(UPDATE_VERSION, carryOn)).toBe(true);
  });

  it.each<[string, number | null, Partial<PackageSwitchRecord>]>([
    ['the download did not finish', 21, {}],
    ['the person cancelled', 40, { cancels: 1 }],
    ['this PC takes no package', 12, { never: 'this-pc' }],
    ['the installer ended without a word', null, {}],
  ])('hands the restart back when %s, and the same package is not offered again', async (_name, code, written) => {
    const rig = makeRig();
    const carryOn = vi.fn();
    await offered(rig);
    await rig.update.takeRestart(UPDATE_VERSION, carryOn);

    rig.stop(code);

    expect(carryOn).toHaveBeenCalledOnce();
    expect(rig.record()).toEqual(makeRecord({ tries: 1, lastTriedVersion: UPDATE_VERSION, ...written }));
    expect(rig.broadcast.mock.calls).toEqual([[{ version: UPDATE_VERSION }], [{ version: null }]]);
    expect(rig.broadcast.mock.invocationCallOrder[1]).toBeLessThan(carryOn.mock.invocationCallOrder[0] ?? 0);

    // The check that follows judges the same package as tried.
    rig.update.updateStateChanged(found({ lastCheckedAt: 2_000 }));
    await settled();
    expect(await rig.update.dispatch(GET_OFFER)).toEqual({ version: null });
    expect(await rig.update.takeRestart(UPDATE_VERSION, carryOn)).toBe(false);
  });

  it('waits while its own switch is at work: a second restart installs nothing beside it', async () => {
    const rig = makeRig();
    const carryOn = vi.fn();
    await offered(rig);
    await rig.update.takeRestart(UPDATE_VERSION, carryOn);

    expect(await rig.update.takeRestart(UPDATE_VERSION, vi.fn())).toBe(true);
    expect(rig.beginWithUpdate).toHaveBeenCalledOnce();
    expect(rig.saved).toHaveLength(1);
  });

  it('waits while a switch by hand is at work', async () => {
    const rig = makeRig({ enabled: false });
    await offered(rig);
    rig.setWorking(true);

    expect(await rig.update.takeRestart(UPDATE_VERSION, vi.fn())).toBe(true);
    expect(rig.beginWithUpdate).not.toHaveBeenCalled();
  });

  it('keeps the offer through a state change while its switch is at work', async () => {
    const rig = makeRig();
    await offered(rig);
    await rig.update.takeRestart(UPDATE_VERSION, vi.fn());

    rig.update.updateStateChanged(found({ lastCheckedAt: 2_000 }));
    await settled();

    expect(rig.broadcast).toHaveBeenCalledOnce();
  });
});

describe('a restart asked where there is no room to say that the update switches', () => {
  it('is the page to ask for, for the update that switches', async () => {
    const rig = makeRig();
    expect(rig.update.asksOnPage(UPDATE_VERSION)).toBe(false);

    await offered(rig);

    expect(rig.update.asksOnPage(UPDATE_VERSION)).toBe(true);
    expect(rig.update.asksOnPage('2026.11.3-beta.16')).toBe(false);
    expect(rig.update.asksOnPage(null)).toBe(false);
    // Asking is not restarting: nothing began.
    expect(rig.beginWithUpdate).not.toHaveBeenCalled();
  });

  it('is the caller own where no offered update switches', async () => {
    const rig = makeRig({ enabled: false });
    await offered(rig);

    expect(rig.update.asksOnPage(UPDATE_VERSION)).toBe(false);
  });

  it('is not the page to ask for while a switch is at work: its windows are off the screen', async () => {
    const rig = makeRig();
    await offered(rig);
    await rig.update.takeRestart(UPDATE_VERSION, vi.fn());

    expect(rig.update.asksOnPage(UPDATE_VERSION)).toBe(false);
  });

  it('is not the page to ask for while a switch by hand is at work', async () => {
    const rig = makeRig();
    await offered(rig);
    rig.setWorking(true);

    expect(rig.update.asksOnPage(UPDATE_VERSION)).toBe(false);
  });

  it('is the caller own once the switch stopped: the update goes on by itself', async () => {
    const rig = makeRig();
    await offered(rig);
    await rig.update.takeRestart(UPDATE_VERSION, vi.fn());

    rig.stop(21);

    expect(rig.update.asksOnPage(UPDATE_VERSION)).toBe(false);
  });

  it.each<InstallKind | null>(['msix', 'msi', 'dev', null])(
    'is the caller own off a classic install (%s)',
    async (kind) => {
      const rig = makeRig({ installKind: kind });
      await offered(rig);

      expect(rig.update.asksOnPage(UPDATE_VERSION)).toBe(false);
    },
  );
});
