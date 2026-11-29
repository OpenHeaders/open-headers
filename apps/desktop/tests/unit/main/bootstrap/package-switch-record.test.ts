/**
 * What a classic install remembers of switching by itself: the file it
 * keeps in its data folder, what a try and a stop write into it, and the
 * mark a folder gets when it comes back from a package. The installer's
 * exit codes are held to the installer's own source.
 */

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BUCKET_COUNT,
  INSTALLER_CANCELLED_EXIT,
  INSTALLER_PC_REFUSES_EXITS,
  loadPackageSwitchRecord,
  markDataCameBack,
  PACKAGE_SWITCH_RECORD_FILE_NAME,
  type PackageSwitchRecord,
  savePackageSwitchRecord,
  withAttempt,
  withStop,
} from '@/main/bootstrap/package-switch-record';

const REPO_DIR = path.resolve(__dirname, '../../../../../..');
const INSTALLER_OUTCOME = readFileSync(path.join(REPO_DIR, 'native/windows-installer/src/outcome.rs'), 'utf8');

let dataDir = '';

beforeEach(() => {
  dataDir = mkdtempSync(path.join(tmpdir(), 'oh-switch-record-'));
});

afterEach(() => {
  rmSync(dataDir, { recursive: true, force: true });
});

function makeRecord(overrides: Partial<PackageSwitchRecord> = {}): PackageSwitchRecord {
  return { bucket: 37, tries: 0, cancels: 0, lastTriedVersion: null, never: null, ...overrides };
}

function recordFile(): string {
  return path.join(dataDir, PACKAGE_SWITCH_RECORD_FILE_NAME);
}

function onDisk(): unknown {
  return JSON.parse(readFileSync(recordFile(), 'utf8'));
}

describe("an install's record", () => {
  it('is minted once, written into the data folder, and read back the same', () => {
    const mintBucket = vi.fn(() => 37);

    expect(loadPackageSwitchRecord(dataDir, { mintBucket })).toEqual(makeRecord());
    expect(onDisk()).toEqual(makeRecord());
    expect(loadPackageSwitchRecord(dataDir, { mintBucket })).toEqual(makeRecord());
    expect(mintBucket).toHaveBeenCalledOnce();
  });

  it('mints a bucket by chance, within the buckets there are', () => {
    for (let run = 0; run < 50; run++) {
      rmSync(recordFile(), { force: true });
      const record = loadPackageSwitchRecord(dataDir);
      expect(record?.bucket).toBeGreaterThanOrEqual(0);
      expect(record?.bucket).toBeLessThan(BUCKET_COUNT);
      expect(Number.isInteger(record?.bucket)).toBe(true);
    }
  });

  it('is none where the folder cannot keep it', () => {
    expect(loadPackageSwitchRecord(path.join(dataDir, 'gone'), { mintBucket: () => 37 })).toBeNull();
    expect(savePackageSwitchRecord(path.join(dataDir, 'gone'), makeRecord())).toBe(false);
  });

  it.each<[string, string]>([
    ['is not JSON', '{ bucket'],
    ['is not an object', '37'],
    ['is a list', '[]'],
    ['has a bucket past the last', JSON.stringify(makeRecord({ bucket: 100 }))],
    ['has a bucket that is no whole number', JSON.stringify({ ...makeRecord(), bucket: 3.5 })],
    ['has tries below none', JSON.stringify(makeRecord({ tries: -1 }))],
    ['has cancels that are no number', JSON.stringify({ ...makeRecord(), cancels: 'two' })],
    ['names a version that is none', JSON.stringify({ ...makeRecord(), lastTriedVersion: 'soon' })],
    ['names an end it does not know', JSON.stringify({ ...makeRecord(), never: 'bored' })],
    ['lacks a field', JSON.stringify({ bucket: 37, tries: 0, cancels: 0 })],
  ])('is none, and is left as it lies, when the file %s', (_name, text) => {
    writeFileSync(recordFile(), text);

    expect(loadPackageSwitchRecord(dataDir, { mintBucket: () => 5 })).toBeNull();
    expect(readFileSync(recordFile(), 'utf8')).toBe(text);
  });

  it('reads every field it wrote', () => {
    const record = makeRecord({ tries: 2, cancels: 1, lastTriedVersion: '2026.11.3-beta.15', never: 'this-pc' });
    expect(savePackageSwitchRecord(dataDir, record)).toBe(true);
    expect(loadPackageSwitchRecord(dataDir)).toEqual(record);
  });
});

describe('a try', () => {
  it('counts from before its installer starts, and names its package', () => {
    const tried = withAttempt(makeRecord(), '2026.11.3-beta.15');
    expect(tried).toEqual(makeRecord({ tries: 1, lastTriedVersion: '2026.11.3-beta.15' }));
    expect(withAttempt(tried, '2026.11.3-beta.16')).toEqual(
      makeRecord({ tries: 2, lastTriedVersion: '2026.11.3-beta.16' }),
    );
  });
});

describe('a stop', () => {
  const tried = makeRecord({ tries: 1, lastTriedVersion: '2026.11.3-beta.15' });

  it('counts a cancel', () => {
    expect(withStop(tried, INSTALLER_CANCELLED_EXIT)).toEqual({ ...tried, cancels: 1 });
    expect(withStop({ ...tried, cancels: 1 }, INSTALLER_CANCELLED_EXIT)).toEqual({ ...tried, cancels: 2 });
  });

  it.each(INSTALLER_PC_REFUSES_EXITS)('ends it for a PC that takes no package (%d)', (code) => {
    expect(withStop(tried, code)).toEqual({ ...tried, never: 'this-pc' });
  });

  it.each<number | null>([1, 2, 20, 21, 22, 23, 30, 32, 33, 35, null])('changes nothing else (%s)', (code) => {
    expect(withStop(tried, code)).toEqual(tried);
  });

  it("reads the installer's own exit codes", () => {
    const codeOf = (failure: string): number | null => {
      const code = new RegExp(`Failure::${failure}(?: \\| Failure::\\w+)* => (\\d+),`).exec(INSTALLER_OUTCOME)?.[1];
      return code === undefined ? null : Number(code);
    };

    expect(codeOf('Cancelled')).toBe(INSTALLER_CANCELLED_EXIT);
    expect(['WindowsTooOld', 'SMode', 'PolicyBlocks'].map(codeOf)).toEqual(INSTALLER_PC_REFUSES_EXITS);
  });
});

describe('a data folder that came back from a package', () => {
  it('is marked in the record that came back with it, which keeps the rest', () => {
    const record = makeRecord({ tries: 1, lastTriedVersion: '2026.11.3-beta.15' });
    savePackageSwitchRecord(dataDir, record);

    expect(markDataCameBack(dataDir, { mintBucket: () => 5 })).toBe(true);
    expect(onDisk()).toEqual({ ...record, never: 'came-back' });
  });

  it('gets a record for the mark where the install had none: a switch by hand writes none', () => {
    expect(existsSync(recordFile())).toBe(false);

    expect(markDataCameBack(dataDir, { mintBucket: () => 5 })).toBe(true);
    expect(onDisk()).toEqual(makeRecord({ bucket: 5, never: 'came-back' }));
  });

  it('gets a new record where the one that came back cannot be read', () => {
    writeFileSync(recordFile(), '{ bucket');

    expect(markDataCameBack(dataDir, { mintBucket: () => 5 })).toBe(true);
    expect(onDisk()).toEqual(makeRecord({ bucket: 5, never: 'came-back' }));
  });

  it('says so where the folder refuses the mark', () => {
    expect(markDataCameBack(path.join(dataDir, 'gone'), { mintBucket: () => 5 })).toBe(false);
  });
});
