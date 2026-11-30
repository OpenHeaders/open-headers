/**
 * How a switch to the Windows package ended, told as one usage event.
 *
 * Three kinds of start know an end. A classic app hears a stop while it
 * runs. A package learns at its start that it took the data in, or that
 * the data stayed where it lay; a classic app learns at its start that a
 * switch it gave its go to never ended in a package. Those two are known
 * before a data folder is chosen, long before the usage client is up:
 * they wait here until someone tells them on.
 *
 * One end is kept on disk: a stop made with an update. The app restarts
 * into that update at once, before a send could finish, so the stop is
 * written into the data folder and the next start tells it. Every other
 * report that waits is told in the same start, or not at all.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  type TelemetryEvent,
  type TelemetryInstallKind,
  type TelemetryPackageSwitchOutcome,
  toTelemetryInstallerExitCode,
} from '@openheaders/core/telemetry';
import type { PackageSwitchAsker } from './data-folder-move';

export interface PackageSwitchReport {
  readonly asked: PackageSwitchAsker;
  readonly outcome: TelemetryPackageSwitchOutcome;
  /** The installer's exit code where a stop named one. */
  readonly exitCode?: number | null;
  /** The kind of install that tells: the classic one, or the package. */
  readonly installKind: TelemetryInstallKind;
}

/** The event a report is sent as; an exit code the installer's list does not hold is left out. */
export function packageSwitchEvent(report: PackageSwitchReport): TelemetryEvent {
  const exitCode = toTelemetryInstallerExitCode(report.exitCode ?? null);
  return {
    name: 'package_switch',
    asked: report.asked,
    outcome: report.outcome,
    ...(exitCode !== null ? { exitCode } : {}),
    installKind: report.installKind,
  };
}

export const KEPT_STOP_FILE_NAME = 'package-switch-stop.json';

/** A stop written down for the next start to tell: the installer's exit code, null where it named none. */
export interface KeptStop {
  readonly code: number | null;
}

/** Writes a stop into the data folder for the next start to tell; false where the folder refuses it. */
export function keepStop(dataDir: string, code: number | null): boolean {
  try {
    fs.writeFileSync(path.join(dataDir, KEPT_STOP_FILE_NAME), `${JSON.stringify({ code })}\n`);
    return true;
  } catch {
    return false;
  }
}

/**
 * The stop the last run wrote down, taken out of the folder so that it is
 * told once. Null where there is none, where it cannot be removed, and
 * where what lies there is no stop.
 */
export function takeKeptStop(dataDir: string): KeptStop | null {
  const file = path.join(dataDir, KEPT_STOP_FILE_NAME);
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
    fs.rmSync(file);
  } catch {
    return null;
  }
  try {
    const kept: unknown = JSON.parse(text);
    if (typeof kept !== 'object' || kept === null || !('code' in kept)) return null;
    const { code } = kept;
    return code === null || (typeof code === 'number' && Number.isInteger(code)) ? { code } : null;
  } catch {
    return null;
  }
}

type Teller = (report: PackageSwitchReport) => void;

export interface PackageSwitchReports {
  /** Tells one end of a switch — at once where someone listens, else once someone does. */
  report(report: PackageSwitchReport): void;
  /** From here on reports go to `teller`, the ones that waited first. */
  hear(teller: Teller): void;
}

export function createPackageSwitchReports(): PackageSwitchReports {
  let teller: Teller | null = null;
  const waiting: PackageSwitchReport[] = [];
  return {
    report(report) {
      if (teller !== null) teller(report);
      else waiting.push(report);
    },
    hear(next) {
      teller = next;
      for (const report of waiting.splice(0)) next(report);
    },
  };
}

/** This process's own: the start tells into it before the engine is up, the engine hears it once its stores are. */
const reports = createPackageSwitchReports();

export const reportPackageSwitch = reports.report;
export const hearPackageSwitchReports = reports.hear;
