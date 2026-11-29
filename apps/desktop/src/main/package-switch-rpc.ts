/**
 * Main-process half of the `oh.desktop.packageSwitch.*` channels: a
 * classic Windows install switching to the Windows package. This plane
 * joins the three parts of the app's side — what is read of this PC and
 * of the feed (`package-switch-facts`), the rule that judges it
 * (`bootstrap/package-switch-eligibility`) and the start of the installer
 * program (`package-switch`) — and keeps the one state the page shows.
 *
 * The page's opening reads with the package's folder alone; the click
 * reads again with Windows asked too, here, where the page's own answer
 * is never trusted. One switch at a time.
 *
 * While the installer works its window has the person: the app's own
 * windows leave the screen once it is started, and a switch that stops
 * brings them back with the stop already on the page. For as long, a
 * classic update that is already downloaded is kept from installing
 * itself at a quit: the quit a switch ends in would start that installer
 * beside the move's uninstaller.
 *
 * A switch has two ways in. By hand, from its row: a stop is the row's to
 * say. With an update, in that update's place (`package-switch-update`):
 * more than the rule must hold, the installer asks the person nothing
 * while the app listens, and a stop leaves no line — the windows come
 * back, the staged update is free again, and the update carries on.
 *
 * Every stop is told once, to whoever counts how switches end.
 *
 * An install that is not the classic one answers nothing here: no other
 * install gains a channel.
 */

import type { PackageSwitchState } from '@openheaders/core/bridge';
import type { PackageSwitchAsker } from './bootstrap/data-folder-move';
import { requestQuit } from './bootstrap/lifecycle';
import { type PackageSwitchFacts, packageSwitchEligibility } from './bootstrap/package-switch-eligibility';
import { type PackageSwitchEnd, packageSwitchPlan, startPackageSwitch } from './package-switch';
import { carriedInstallerPath, type PackageSwitchInstall, readPackageSwitchFacts } from './package-switch-facts';
import type { UpdateChannel } from './update-feed';

/** How long a restart into an update waits for this PC to be read before the update goes on by itself. */
const UPDATE_CLICK_WAIT_MS = 10_000;

export interface PackageSwitchRpcOptions {
  /** This install, as its own process knows it. */
  readonly install: PackageSwitchInstall;
  /** `app.getPath('temp')`. */
  readonly tempDir: string;
  /** `process.execPath`. */
  readonly executablePath: string;
  /** `process.pid`. */
  readonly pid: number;
  /** The update channel this install follows now. */
  readonly getChannel: () => UpdateChannel;
  readonly fetch: typeof fetch;
  /** Hands the state to every open window. */
  readonly broadcast: (state: PackageSwitchState) => void;
  /** Takes the app's windows off the screen; what it answers shows them again. */
  readonly hideWindows: () => () => void;
  /**
   * Keeps a classic update that is already downloaded from installing
   * itself at a quit; what it answers lets it again. The quit a switch
   * ends in is the one the move's uninstaller waits for.
   */
  readonly holdStagedUpdate: () => () => void;
  /**
   * Hears each switch that stopped with this install as it was, by either
   * way in: who asked, and the installer's exit code — null where it
   * ended without saying, or never started.
   */
  readonly tellStop: (asked: PackageSwitchAsker, code: number | null) => void;
  readonly log: { info(message: string): void; warn(message: string): void };
  /** Test seams; default to the app's own readers, start, quit and wait. */
  readonly seams?: {
    readonly readFacts?: typeof readPackageSwitchFacts;
    readonly start?: typeof startPackageSwitch;
    readonly quit?: () => void;
    readonly updateClickWaitMs?: number;
  };
}

/** This PC and the feed as one reading found them, and the channel it was read on. */
export interface PackageSwitchJudged {
  readonly channel: UpdateChannel;
  readonly facts: PackageSwitchFacts;
}

/** What a switch made with an update adds to one made by hand. */
export interface UpdateSwitchHooks {
  /**
   * Whether the update switches this install, judged on the click's own
   * reading — Windows asked too. A yes is the last word before the
   * installer starts: what must be written down first is written here.
   */
  readonly admit: (judged: PackageSwitchJudged) => boolean;
  /**
   * The switch stopped with this install as it was: its windows are
   * back and its staged update is free again. `code` is the installer's
   * exit code; null where it ended without saying, or never started.
   */
  readonly onStopped: (code: number | null) => void;
}

export interface PackageSwitchRpc {
  /** Answers the two `oh.desktop.packageSwitch.*` channels; undefined for any other type, and off a classic install. */
  dispatch(type: unknown): Promise<PackageSwitchState> | undefined;
  /** Reads this PC and the feed as the page's opening does: the package's folder alone, Windows not asked. */
  read(): Promise<PackageSwitchJudged>;
  /** Whether a switch is at work, from its click to a stop. */
  working(): boolean;
  /**
   * Begins a switch in an update's place. False where none began — one is
   * at work, this PC was not read in time, the rule or the hooks said no
   * — and the update is the caller's to carry on with. True where one
   * began: from there a stop is told through the hooks.
   */
  beginWithUpdate(hooks: UpdateSwitchHooks): Promise<boolean>;
}

const WORKING: PackageSwitchState = { phase: 'working' };

/** The reading, or null once the wait is over; a reading that fails still fails. */
function within<T>(reading: Promise<T>, waitMs: number): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(null), waitMs);
    reading.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function createPackageSwitchRpc(options: PackageSwitchRpcOptions): PackageSwitchRpc {
  const readFacts = options.seams?.readFacts ?? readPackageSwitchFacts;
  const startSwitch = options.seams?.start ?? startPackageSwitch;
  const quit = options.seams?.quit ?? (() => requestQuit({ reason: 'package-switch' }));
  const updateClickWaitMs = options.seams?.updateClickWaitMs ?? UPDATE_CLICK_WAIT_MS;
  let working = false;
  let lastStop: { readonly code: number | null } | null = null;
  let showWindows: (() => void) | null = null;
  let releaseStagedUpdate: (() => void) | null = null;

  async function judge(askWindows: boolean): Promise<PackageSwitchJudged> {
    const channel = options.getChannel();
    const facts = await readFacts(options.install, { channel, askWindows }, { fetch: options.fetch, log: options.log });
    return { channel, facts };
  }

  function idle({ channel, facts }: PackageSwitchJudged): PackageSwitchState {
    return {
      phase: 'idle',
      verdict: packageSwitchEligibility(facts),
      channel,
      offeredVersion: facts.offer.state === 'read' ? facts.offer.version : null,
      packageDataDir: facts.packageDir,
      lastStop,
    };
  }

  async function getState(): Promise<PackageSwitchState> {
    if (working) return WORKING;
    const judged = await judge(false);
    // A switch may have begun while this PC was read.
    return working ? WORKING : idle(judged);
  }

  /** A switch by hand is over with this install as it was: the page gets its line, and the verdict as it is now. */
  async function stoppedByHand(code: number | null): Promise<void> {
    lastStop = { code };
    try {
      options.broadcast(idle(await judge(false)));
    } finally {
      // After the telling, so the stop is on the page when it is seen;
      // and whatever the read said, so no stop leaves the app off screen.
      showWindows?.();
      showWindows = null;
    }
  }

  /**
   * A switch with an update is over with this install as it was. No line
   * on the row; the windows are shown before the update is handed back,
   * because a restart into it reads whether the window was on screen.
   */
  function stoppedWithUpdate(code: number | null, judged: PackageSwitchJudged, hooks: UpdateSwitchHooks): void {
    try {
      options.broadcast(idle(judged));
    } finally {
      showWindows?.();
      showWindows = null;
      hooks.onStopped(code);
    }
  }

  /**
   * Starts the installer where this reading lets a switch begin. Called
   * with `working` set, and leaves it set only where a switch began.
   * With an update, a yes of the hooks is a switch begun: a start Windows
   * then refuses is a stop, told through them.
   */
  async function begin(
    judged: PackageSwitchJudged,
    asked: PackageSwitchAsker,
    hooks?: UpdateSwitchHooks,
  ): Promise<boolean> {
    const installer = carriedInstallerPath(options.install);
    const admitted =
      installer !== null && packageSwitchEligibility(judged.facts).eligible && (hooks?.admit(judged) ?? true);
    if (installer === null || !admitted) {
      working = false;
      return false;
    }
    const started = await startSwitch(
      packageSwitchPlan({
        installer,
        tempDir: options.tempDir,
        executablePath: options.executablePath,
        pid: options.pid,
        classicDir: judged.facts.classicDir,
        channel: judged.channel,
        asked,
      }),
      { quit, log: options.log },
    );
    if (!started.started) {
      working = false;
      options.tellStop(asked, null);
      if (!hooks) {
        lastStop = { code: null };
        return false;
      }
      hooks.onStopped(null);
      return true;
    }
    lastStop = null;
    releaseStagedUpdate = options.holdStagedUpdate();
    showWindows = options.hideWindows();
    void started.ended
      .then((end: PackageSwitchEnd) => {
        // Handed over: the app is quitting, and no window is left to tell.
        if (end.outcome === 'handed-over') return;
        working = false;
        // This install stays: its own update applies again at a quit.
        releaseStagedUpdate?.();
        releaseStagedUpdate = null;
        // Told before the update is handed back: carrying on with it quits the app.
        options.tellStop(asked, end.code);
        return hooks ? stoppedWithUpdate(end.code, judged, hooks) : stoppedByHand(end.code);
      })
      .catch((error: unknown) => {
        options.log.warn(`the switch's end could not be told: ${error instanceof Error ? error.message : error}`);
      });
    options.broadcast(WORKING);
    return true;
  }

  async function start(): Promise<PackageSwitchState> {
    if (working) return WORKING;
    working = true;
    try {
      const judged = await judge(true);
      return (await begin(judged, 'hand')) ? WORKING : idle(judged);
    } catch (error) {
      working = false;
      throw error;
    }
  }

  async function beginWithUpdate(hooks: UpdateSwitchHooks): Promise<boolean> {
    if (options.install.installKind !== 'nsis' || working) return false;
    working = true;
    try {
      const judged = await within(judge(true), updateClickWaitMs);
      if (judged === null) {
        options.log.warn('this PC was not read in time for a switch with the update');
        working = false;
        return false;
      }
      return await begin(judged, 'update', hooks);
    } catch (error) {
      working = false;
      throw error;
    }
  }

  return {
    dispatch(type) {
      if (options.install.installKind !== 'nsis') return undefined;
      if (type === 'oh.desktop.packageSwitch.getState') return getState();
      if (type === 'oh.desktop.packageSwitch.start') return start();
      return undefined;
    },
    read: () => judge(false),
    working: () => working,
    beginWithUpdate,
  };
}
