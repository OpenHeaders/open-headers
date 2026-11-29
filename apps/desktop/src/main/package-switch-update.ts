/**
 * The automatic switch: a classic Windows install that switches to the
 * Windows package when the person restarts into an update.
 *
 * Nothing here happens by itself. Whether an offered update switches the
 * install is judged when the update is found
 * (`bootstrap/package-switch-update-rule`) and told to the page, which
 * says so beside the update. The person's own restart into that update is
 * the one trigger: the switch is made in the update's place, on a second
 * judgement made at the click. A switch that stops hands the restart back
 * — the update the person asked for is installed as it would have been.
 *
 * Each switch begun is written into the install's record before the
 * installer starts (`bootstrap/package-switch-record`), so an end nobody
 * heard still counts.
 *
 * While any switch is at work a restart into an update waits: two
 * installers must not meet.
 *
 * The page says that an update switches beside the buttons that restart
 * into it. A restart asked where there is no room to say so — a native
 * menu — is handed to the page.
 *
 * An install that is not the classic one does nothing here.
 */

import type { PackageSwitchUpdateOffer } from '@openheaders/core/bridge';
import type { InstallKind } from './bootstrap/install-kind';
import { packageSwitchEligibility } from './bootstrap/package-switch-eligibility';
import {
  loadPackageSwitchRecord,
  type PackageSwitchRecord,
  savePackageSwitchRecord,
  withAttempt,
  withStop,
} from './bootstrap/package-switch-record';
import { type UpdateSwitchVerdict, updateSwitchVerdict } from './bootstrap/package-switch-update-rule';
import type { PackageSwitchJudged, PackageSwitchRpc } from './package-switch-rpc';

/** The setting "Switch with an update": on until it is turned off. */
export function readSwitchWithUpdateSetting(settings: Record<string, unknown> | undefined): boolean {
  return settings?.['updates.switchWithUpdate'] !== false;
}

/** The slice of the updater's state this reads. */
export interface OfferedUpdate {
  readonly phase: string;
  readonly availableVersion: string | null;
  readonly lastCheckedAt: number | null;
}

export interface PackageSwitchUpdateOptions {
  readonly installKind: InstallKind | null;
  /** `app.getPath('userData')`: where the install's record lies — the folder a switch is made from. */
  readonly dataDir: string;
  readonly plane: Pick<PackageSwitchRpc, 'read' | 'working' | 'beginWithUpdate'>;
  /** The setting "Switch with an update", as it is now. */
  readonly isEnabled: () => boolean;
  /** Hands the offer to every open window. */
  readonly broadcast: (offer: PackageSwitchUpdateOffer) => void;
  readonly log: { info(message: string): void; warn(message: string): void };
  /** Test seams; default to the record's own file. */
  readonly seams?: {
    readonly loadRecord?: (dataDir: string) => PackageSwitchRecord | null;
    readonly saveRecord?: (dataDir: string, record: PackageSwitchRecord) => boolean;
  };
}

export interface PackageSwitchUpdate {
  /** The updater's state, at each change: an update newly found is judged. */
  updateStateChanged(state: OfferedUpdate): void;
  /** The setting changed: the offered update is judged again. */
  settingChanged(): void;
  /**
   * The person restarts into the update `version`. True where the restart
   * is taken: a switch began in the update's place — `carryOn` is called
   * if it stops — or one is at work already and the restart waits. False
   * where the update is the caller's to install now.
   */
  takeRestart(version: string | null, carryOn: () => void): Promise<boolean>;
  /**
   * Whether a restart into the update `version` is the page's to ask for:
   * true where that update switches this install and no switch is at work.
   * A native menu has no room to say that an update switches, so its
   * restart opens the page's dialog, which says so beside its button.
   */
  asksOnPage(version: string | null): boolean;
  /** Answers `oh.desktop.packageSwitch.getUpdateOffer`; undefined for any other type, and off a classic install. */
  dispatch(type: unknown): Promise<PackageSwitchUpdateOffer> | undefined;
}

const PENDING_PHASES: ReadonlySet<string> = new Set(['available', 'downloading', 'downloaded']);

interface Reading {
  readonly verdict: UpdateSwitchVerdict;
  readonly record: PackageSwitchRecord | null;
}

export function createPackageSwitchUpdate(options: PackageSwitchUpdateOptions): PackageSwitchUpdate {
  const loadRecord = options.seams?.loadRecord ?? loadPackageSwitchRecord;
  const saveRecord = options.seams?.saveRecord ?? savePackageSwitchRecord;
  const classic = options.installKind === 'nsis';
  /** The update that switches, as last judged; null while none does. */
  let offered: string | null = null;
  /** The update and the check the last judgement was made for. */
  let judgedFor: string | null = null;
  let pendingVersion: string | null = null;
  let judging = 0;
  /** A restart is being taken, from its click to a stop. */
  let taking = false;

  function setOffer(version: string | null): void {
    if (version === offered) return;
    offered = version;
    options.broadcast({ version });
  }

  /** An install that may not switch by hand has no record made for it. */
  function read(judged: PackageSwitchJudged, updateVersion: string): Reading {
    const record = packageSwitchEligibility(judged.facts).eligible ? loadRecord(options.dataDir) : null;
    const verdict = updateSwitchVerdict({ facts: judged.facts, enabled: options.isEnabled(), record, updateVersion });
    return { verdict, record };
  }

  async function judgeOffer(updateVersion: string): Promise<void> {
    const run = ++judging;
    try {
      const { verdict } = read(await options.plane.read(), updateVersion);
      // A newer judgement began meanwhile, or a restart took the offer.
      if (run !== judging || taking) return;
      if (!verdict.switches)
        options.log.info(`the update ${updateVersion} does not switch this install: ${verdict.hold}`);
      else options.log.info(`the update ${updateVersion} switches this install to the package ${verdict.version}`);
      setOffer(verdict.switches ? updateVersion : null);
    } catch (error) {
      options.log.warn(
        `whether the update switches could not be judged: ${error instanceof Error ? error.message : error}`,
      );
      if (run === judging && !taking) setOffer(null);
    }
  }

  function stopped(code: number | null, carryOn: () => void): void {
    taking = false;
    const record = loadRecord(options.dataDir);
    if (record !== null) saveRecord(options.dataDir, withStop(record, code));
    options.log.info(`the switch stopped${code === null ? '' : ` with ${code}`}: the update goes on by itself`);
    // The package was tried: this update switches no more.
    setOffer(null);
    carryOn();
  }

  async function takeRestart(version: string | null, carryOn: () => void): Promise<boolean> {
    if (!classic) return false;
    if (taking || options.plane.working()) {
      options.log.info('a switch is at work: the restart into the update waits for it');
      return true;
    }
    if (offered === null || version !== offered) return false;
    const updateVersion = offered;
    taking = true;
    try {
      const began = await options.plane.beginWithUpdate({
        admit: (judged) => {
          const { verdict, record } = read(judged, updateVersion);
          if (!verdict.switches || record === null) {
            options.log.info(
              `the update ${updateVersion} does not switch after all: ${verdict.switches ? 'no-record' : verdict.hold}`,
            );
            setOffer(null);
            return false;
          }
          if (!saveRecord(options.dataDir, withAttempt(record, verdict.version))) {
            options.log.warn('the switch could not be written down: the update goes on by itself');
            return false;
          }
          options.log.info(`switching to the package ${verdict.version} in the place of the update ${updateVersion}`);
          return true;
        },
        onStopped: (code) => stopped(code, carryOn),
      });
      if (!began) taking = false;
      return began;
    } catch (error) {
      taking = false;
      options.log.warn(`the switch with the update did not begin: ${error instanceof Error ? error.message : error}`);
      return false;
    }
  }

  return {
    updateStateChanged(state) {
      if (!classic || state.phase === 'checking') return;
      if (!PENDING_PHASES.has(state.phase) || state.availableVersion === null) {
        pendingVersion = null;
        judgedFor = null;
        judging++;
        if (!taking) setOffer(null);
        return;
      }
      pendingVersion = state.availableVersion;
      const key = `${state.availableVersion}@${state.lastCheckedAt}`;
      if (key === judgedFor) return;
      judgedFor = key;
      void judgeOffer(state.availableVersion);
    },
    settingChanged() {
      if (classic && pendingVersion !== null) void judgeOffer(pendingVersion);
    },
    takeRestart,
    asksOnPage(version) {
      return classic && !taking && !options.plane.working() && offered !== null && version === offered;
    },
    dispatch(type) {
      if (!classic || type !== 'oh.desktop.packageSwitch.getUpdateOffer') return undefined;
      return Promise.resolve({ version: offered });
    },
  };
}
