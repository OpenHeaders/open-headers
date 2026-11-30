/**
 * How a switch to the Windows package ended, as one usage event: what a
 * report is sent as, and that an end learned before anyone listens waits
 * for whoever does, and that a stop the app restarts out of is kept in
 * the data folder for the next start. The exit codes the event may carry
 * are held to the installer's own source.
 */

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { TELEMETRY_INSTALLER_EXIT_CODES, TelemetryEventSchema } from '@openheaders/core/telemetry';
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSTALLER_CANCELLED_EXIT, INSTALLER_PC_REFUSES_EXITS } from '@/main/bootstrap/package-switch-record';
import {
  createPackageSwitchReports,
  KEPT_STOP_FILE_NAME,
  keepStop,
  type PackageSwitchReport,
  packageSwitchEvent,
  takeKeptStop,
} from '@/main/bootstrap/package-switch-report';

const REPO_DIR = path.resolve(import.meta.dirname, '../../../../../..');
const INSTALLER_OUTCOME = readFileSync(path.join(REPO_DIR, 'native/windows-installer/src/outcome.rs'), 'utf8');

/** Every exit code the installer's failures map to, as its source writes them. */
function installerExitCodes(): number[] {
  const table =
    /pub fn exit_code\(self\) -> i32 \{\s*match self \{([\s\S]*?)\n {8}\}/.exec(INSTALLER_OUTCOME)?.[1] ?? '';
  return [...table.matchAll(/=> (\d+),/g)].map((arm) => Number(arm[1]));
}

describe('how a switch to the package ended, as a usage event', () => {
  it('holds the exit codes the event may carry to the installer’s own list', () => {
    const codes = installerExitCodes();
    expect(codes.length).toBeGreaterThan(10);
    expect([...TELEMETRY_INSTALLER_EXIT_CODES]).toEqual(codes);
    expect(TELEMETRY_INSTALLER_EXIT_CODES).toContain(INSTALLER_CANCELLED_EXIT);
    for (const code of INSTALLER_PC_REFUSES_EXITS) expect(TELEMETRY_INSTALLER_EXIT_CODES).toContain(code);
  });

  it.each<[string, PackageSwitchReport, Record<string, unknown>]>([
    [
      'a stop with an update the person cancelled',
      { asked: 'update', outcome: 'stopped', exitCode: 40, installKind: 'nsis' },
      { name: 'package_switch', asked: 'update', outcome: 'stopped', exitCode: 40, installKind: 'nsis' },
    ],
    [
      'a stop by hand the installer never named',
      { asked: 'hand', outcome: 'stopped', exitCode: null, installKind: 'nsis' },
      { name: 'package_switch', asked: 'hand', outcome: 'stopped', installKind: 'nsis' },
    ],
    [
      'a switch made',
      { asked: 'update', outcome: 'switched', installKind: 'msix' },
      { name: 'package_switch', asked: 'update', outcome: 'switched', installKind: 'msix' },
    ],
    [
      'an end nobody heard',
      { asked: 'hand', outcome: 'unheard', installKind: 'nsis' },
      { name: 'package_switch', asked: 'hand', outcome: 'unheard', installKind: 'nsis' },
    ],
    [
      'data that stayed behind',
      { asked: 'update', outcome: 'data-left', installKind: 'msix' },
      { name: 'package_switch', asked: 'update', outcome: 'data-left', installKind: 'msix' },
    ],
  ])('sends %s as an event the vocabulary takes', (_case, report, event) => {
    expect(packageSwitchEvent(report)).toEqual(event);
    expect(v.safeParse(TelemetryEventSchema, packageSwitchEvent(report)).success).toBe(true);
  });

  it.each([0, 3, 41, -1, 3221225477])(
    'leaves out the exit code %s, which the installer’s list does not hold',
    (exitCode) => {
      const event = packageSwitchEvent({ asked: 'hand', outcome: 'stopped', exitCode, installKind: 'nsis' });
      expect(event).toEqual({ name: 'package_switch', asked: 'hand', outcome: 'stopped', installKind: 'nsis' });
      expect(v.safeParse(TelemetryEventSchema, event).success).toBe(true);
    },
  );
});

describe('an end learned before anyone listens', () => {
  const SWITCHED: PackageSwitchReport = { asked: 'update', outcome: 'switched', installKind: 'msix' };
  const UNHEARD: PackageSwitchReport = { asked: 'hand', outcome: 'unheard', installKind: 'nsis' };
  const STOPPED: PackageSwitchReport = { asked: 'update', outcome: 'stopped', exitCode: 21, installKind: 'nsis' };

  it('waits, and is told first and once when someone does', () => {
    const reports = createPackageSwitchReports();
    reports.report(SWITCHED);
    reports.report(UNHEARD);
    const teller = vi.fn<(report: PackageSwitchReport) => void>();
    reports.hear(teller);
    expect(teller.mock.calls).toEqual([[SWITCHED], [UNHEARD]]);

    reports.hear(teller);
    expect(teller).toHaveBeenCalledTimes(2);
  });

  it('is told at once from then on', () => {
    const reports = createPackageSwitchReports();
    const teller = vi.fn<(report: PackageSwitchReport) => void>();
    reports.hear(teller);
    expect(teller).not.toHaveBeenCalled();
    reports.report(STOPPED);
    expect(teller.mock.calls).toEqual([[STOPPED]]);
  });
});

describe('a stop the app restarts out of', () => {
  let dataDir = '';

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'oh-switch-stop-'));
  });

  afterEach(() => {
    rmSync(dataDir, { recursive: true, force: true });
  });

  function stopFile(): string {
    return path.join(dataDir, KEPT_STOP_FILE_NAME);
  }

  it.each<[string, number | null]>([
    ['with the installer’s exit code', 21],
    ['the person cancelled', INSTALLER_CANCELLED_EXIT],
    ['the installer never named', null],
  ])('is kept in the data folder and told by the next start: one %s', (_name, code) => {
    expect(keepStop(dataDir, code)).toBe(true);
    expect(existsSync(stopFile())).toBe(true);

    expect(takeKeptStop(dataDir)).toEqual({ code });
  });

  it('is told once: taking it removes it', () => {
    keepStop(dataDir, 21);

    expect(takeKeptStop(dataDir)).toEqual({ code: 21 });
    expect(existsSync(stopFile())).toBe(false);
    expect(takeKeptStop(dataDir)).toBeNull();
  });

  it('is the last one where two were kept', () => {
    keepStop(dataDir, 21);
    keepStop(dataDir, INSTALLER_CANCELLED_EXIT);

    expect(takeKeptStop(dataDir)).toEqual({ code: INSTALLER_CANCELLED_EXIT });
  });

  it('is none where no stop was kept', () => {
    expect(takeKeptStop(dataDir)).toBeNull();
  });

  it('is not kept where the folder refuses it', () => {
    expect(keepStop(path.join(dataDir, 'gone'), 21)).toBe(false);
    expect(takeKeptStop(path.join(dataDir, 'gone'))).toBeNull();
  });

  it.each<[string, string]>([
    ['is not JSON', '{ code'],
    ['is not an object', '21'],
    ['names no code', '{}'],
    ['has a code that is no whole number', '{"code":2.5}'],
    ['has a code that is no number', '{"code":"21"}'],
  ])('is none, and is removed, when the file %s', (_name, text) => {
    writeFileSync(stopFile(), text);

    expect(takeKeptStop(dataDir)).toBeNull();
    expect(existsSync(stopFile())).toBe(false);
  });
});
