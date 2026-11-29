/**
 * What a classic install remembers of switching to the Windows package by
 * itself, with an update: one small file in its data folder.
 *
 * The bucket is this install's place in a ramp — a number minted once, by
 * chance, that is never sent anywhere and is no id of anything else. The
 * tries and the cancels bound how often a switch is begun by itself, and
 * `never` ends it for good. The file lies with the data, so it travels
 * into the package's folder with a switch and back with the way home: an
 * install whose data came back from a package is not switched by itself
 * again.
 *
 * A switch made by hand reads and writes nothing here.
 */

import { randomInt } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { isVersionString } from '../versions-manifest';
import { errorCode } from './data-folder-return';

export const PACKAGE_SWITCH_RECORD_FILE_NAME = 'package-switch-record.json';

/** Buckets run from 0 to one below this: a share of 100 takes every install in. */
export const BUCKET_COUNT = 100;

/** Why an install is never switched by itself again. */
export type NeverByItself =
  /** Its data came back from a package: the person left the package once. */
  | 'came-back'
  /** The installer said this PC takes no package. */
  | 'this-pc';

export interface PackageSwitchRecord {
  /** 0 to 99: under the feed's share for this arch, the install switches with an update. */
  readonly bucket: number;
  /** Switches begun with an update, each counted before its installer started. */
  readonly tries: number;
  /** How many of them the person cancelled. */
  readonly cancels: number;
  /** The package the last try was for; null before any. */
  readonly lastTriedVersion: string | null;
  readonly never: NeverByItself | null;
}

/** The installer's exit code for a run the person cancelled (`native/windows-installer`, `outcome.rs`). */
export const INSTALLER_CANCELLED_EXIT = 40;
/** Its exit codes for a PC that takes no package: Windows too old, S mode, a policy. */
export const INSTALLER_PC_REFUSES_EXITS: readonly number[] = [10, 11, 12];

export interface PackageSwitchRecordSeams {
  /** Defaults to chance. */
  readonly mintBucket?: () => number;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseRecord(text: string): PackageSwitchRecord | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw)) return null;
  const { bucket, tries, cancels, lastTriedVersion, never } = raw;
  if (!isCount(bucket) || bucket >= BUCKET_COUNT || !isCount(tries) || !isCount(cancels)) return null;
  if (lastTriedVersion !== null && !isVersionString(lastTriedVersion)) return null;
  if (never !== null && never !== 'came-back' && never !== 'this-pc') return null;
  return { bucket, tries, cancels, lastTriedVersion, never };
}

/** Writes the record; false where the folder refuses it. */
export function savePackageSwitchRecord(dataDir: string, record: PackageSwitchRecord): boolean {
  try {
    fs.writeFileSync(path.join(dataDir, PACKAGE_SWITCH_RECORD_FILE_NAME), `${JSON.stringify(record, null, 2)}\n`);
    return true;
  } catch {
    return false;
  }
}

function mintRecord(seams: PackageSwitchRecordSeams): PackageSwitchRecord {
  const bucket = (seams.mintBucket ?? (() => randomInt(BUCKET_COUNT)))();
  return { bucket, tries: 0, cancels: 0, lastTriedVersion: null, never: null };
}

/**
 * The install's record, minted and written where there is none yet. Null
 * where it cannot be read or kept: an install that cannot remember what
 * it tried is not switched by itself.
 */
export function loadPackageSwitchRecord(
  dataDir: string,
  seams: PackageSwitchRecordSeams = {},
): PackageSwitchRecord | null {
  let text: string;
  try {
    text = fs.readFileSync(path.join(dataDir, PACKAGE_SWITCH_RECORD_FILE_NAME), 'utf8');
  } catch (error) {
    if (errorCode(error) !== 'ENOENT') return null;
    const minted = mintRecord(seams);
    return savePackageSwitchRecord(dataDir, minted) ? minted : null;
  }
  return parseRecord(text);
}

/** A switch is about to begin for this package: it counts from here, whatever becomes of it. */
export function withAttempt(record: PackageSwitchRecord, packageVersion: string): PackageSwitchRecord {
  return { ...record, tries: record.tries + 1, lastTriedVersion: packageVersion };
}

/** The installer stopped a switch with this exit code; null where it ended without saying. */
export function withStop(record: PackageSwitchRecord, exitCode: number | null): PackageSwitchRecord {
  if (exitCode === INSTALLER_CANCELLED_EXIT) return { ...record, cancels: record.cancels + 1 };
  if (exitCode !== null && INSTALLER_PC_REFUSES_EXITS.includes(exitCode)) return { ...record, never: 'this-pc' };
  return record;
}

/**
 * Marks a data folder that came back from a package. The record came
 * with it where the install had one; where it had none — a switch by
 * hand — one is made, so the mark has a place.
 */
export function markDataCameBack(dataDir: string, seams: PackageSwitchRecordSeams = {}): boolean {
  let text: string | null = null;
  try {
    text = fs.readFileSync(path.join(dataDir, PACKAGE_SWITCH_RECORD_FILE_NAME), 'utf8');
  } catch {
    // None came with the folder.
  }
  const record = (text === null ? null : parseRecord(text)) ?? mintRecord(seams);
  return savePackageSwitchRecord(dataDir, { ...record, never: 'came-back' });
}
