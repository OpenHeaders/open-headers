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
 * Nothing is kept on disk. A report that waits is told in the same start,
 * or not at all.
 */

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

/** This process's own: the start tells into it before the engine is up, the engine hears it once the client is. */
const reports = createPackageSwitchReports();

export const reportPackageSwitch = reports.report;
export const hearPackageSwitchReports = reports.hear;
