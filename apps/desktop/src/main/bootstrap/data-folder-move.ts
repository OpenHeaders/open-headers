/**
 * The way in for data a move to the Windows package brings.
 *
 * The classic app drives a move: it leaves a request note in its data
 * folder, starts the package with {@link FINISH_MOVE_SWITCH} and runs its
 * own uninstaller. The package, before it chooses its data folder, takes
 * the classic folder for its own — when it has none yet, the classic
 * folder carries the request, and the classic install is gone.
 *
 * The request is what tells a folder that was handed over from the live
 * folder of an install this package knows nothing of (an MSI install has
 * no entry of the classic installer's, and never moves). It stays in the
 * folder until the move is made, so a move the first start could not
 * finish is finished by a later one.
 *
 * One rename of the folder — no copy, no merge, no delete. Windows
 * refuses it while any process holds a file inside: that is waited out,
 * and past the wait the package must not start, or it would make an empty
 * folder of its own beside the user's data. A refusal that cannot pass
 * (another volume) is written into the request: the package then starts
 * on its own folder and the data stays where a classic install finds it.
 *
 * The classic folder's name is shared with `oh` and the hosts' config
 * directory (bootstrap/shared-config-files). Their files came along with
 * the rename, and are put back under the classic name, where `oh` reads
 * them.
 */

import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { errorCode, isAbsent, isPlainDirectory } from './data-folder-return';
import type { InstallKind } from './install-kind';
import { moveSharedConfigFiles, readSharedConfigFiles } from './shared-config-files';

/** The switch the classic app starts the package with, to finish a move. Permanent: an older classic app starts a newer package. */
export const FINISH_MOVE_SWITCH = '--finish-move-to-package';

/** The request note the classic app leaves in its data folder. Permanent, as the switch is. */
export const MOVE_REQUEST_FILE_NAME = 'move-to-package.json';

/**
 * The classic installer's entry among the user's installed programs,
 * named as its builder names it (a name derived from the app's id). It is
 * the last thing the classic uninstaller removes.
 */
export const CLASSIC_UNINSTALL_REGISTRY_KEY =
  'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\d8cc37c2-e13b-5d5f-a4c6-c5bf4ce53a9e';

/** How a start that does not carry on as the app ends. Permanent, as the switch is. */
export const FINISH_MOVE_EXIT = { classicStillInstalled: 6, dataHeld: 7 } as const;

const POLL_INTERVAL_MS = 500;
/** One minute for the classic uninstaller to finish. */
const UNINSTALL_WAIT_ATTEMPTS = 120;
/** Fifteen seconds for whatever still holds a file in the data to let go. */
const RENAME_ATTEMPTS = 30;
const WINDOWS_ANSWER_TIMEOUT_MS = 10_000;

/** What Windows answers a rename with while a process holds a file inside the folder. */
const HELD_CODES: ReadonlySet<string> = new Set(['EPERM', 'EBUSY', 'EACCES']);

export interface DataFolderMoveFacts {
  /** Only a Windows package takes the classic folder in. */
  readonly installKind: InstallKind | null;
  /** The package's data folder, about to be chosen. */
  readonly ownDir: string;
  /** The classic install's data folder. */
  readonly classicDir: string;
  /** The start was asked to finish a move: the classic uninstaller may still be running, and is waited for. */
  readonly awaitClassicUninstall: boolean;
}

export interface DataFolderMoveSeams {
  /** Whether the classic install is still registered; null when Windows did not say. Defaults to asking Windows. */
  readonly isClassicInstalled?: () => boolean | null;
  /** Defaults to `fs.renameSync`. */
  readonly rename?: (from: string, to: string) => void;
  /** Defaults to blocking this thread: the data folder is chosen before anything else may run. */
  readonly sleep?: (ms: number) => void;
}

/** Who asked for a switch: the person, on its row, or an update it is made in the place of. */
export type PackageSwitchAsker = 'hand' | 'update';

export type DataFolderMove =
  | { readonly outcome: 'nothing-to-move' }
  /**
   * `asked` is whose switch brought the data. `sharedFilesLeft` names the
   * files of `oh` and the hosts that could not be put back where they are
   * read.
   */
  | {
      readonly outcome: 'moved';
      readonly from: string;
      readonly asked: PackageSwitchAsker;
      readonly sharedFilesLeft: readonly string[];
    }
  | { readonly outcome: 'classic-still-installed'; readonly from: string }
  | { readonly outcome: 'held'; readonly from: string; readonly code: string }
  | {
      readonly outcome: 'ineligible';
      readonly from: string;
      readonly asked: PackageSwitchAsker;
      readonly code: string;
    };

const NOTHING_TO_MOVE: DataFolderMove = { outcome: 'nothing-to-move' };

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Asks Windows whether the classic installer's entry is still there. */
function askWindowsForClassicInstall(): boolean | null {
  const reg = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe');
  try {
    execFileSync(reg, ['query', CLASSIC_UNINSTALL_REGISTRY_KEY], {
      stdio: 'ignore',
      timeout: WINDOWS_ANSWER_TIMEOUT_MS,
      windowsHide: true,
    });
    return true;
  } catch (error) {
    // `reg query` ends with 1 for a key that is not there.
    return error instanceof Error && 'status' in error && error.status === 1 ? false : null;
  }
}

type MoveRequest =
  | { readonly state: 'absent' | 'ineligible' }
  | { readonly state: 'pending'; readonly asked: PackageSwitchAsker };

/**
 * The request's presence is the classic app's word; its content carries a
 * verdict, or who asked. A request written before it said who was asked
 * for by hand: no other way existed then.
 */
function readMoveRequest(classicDir: string): MoveRequest {
  let text: string;
  try {
    text = fs.readFileSync(path.join(classicDir, MOVE_REQUEST_FILE_NAME), 'utf8');
  } catch {
    return { state: 'absent' };
  }
  try {
    const request: unknown = JSON.parse(text);
    if (typeof request !== 'object' || request === null) return { state: 'pending', asked: 'hand' };
    if ('verdict' in request && request.verdict === 'ineligible') return { state: 'ineligible' };
    return { state: 'pending', asked: 'asked' in request && request.asked === 'update' ? 'update' : 'hand' };
  } catch {
    return { state: 'pending', asked: 'hand' };
  }
}

function recordIneligible(classicDir: string, code: string): void {
  try {
    fs.writeFileSync(
      path.join(classicDir, MOVE_REQUEST_FILE_NAME),
      `${JSON.stringify({ verdict: 'ineligible', code }, null, 2)}\n`,
    );
  } catch {
    // The folder cannot be written either: the next start reaches the same verdict.
  }
}

export function moveDataFolderToPackage(facts: DataFolderMoveFacts, seams: DataFolderMoveSeams = {}): DataFolderMove {
  if (facts.installKind !== 'msix') return NOTHING_TO_MOVE;
  if (!isAbsent(facts.ownDir)) return NOTHING_TO_MOVE;
  const from = facts.classicDir;
  if (!isPlainDirectory(from)) return NOTHING_TO_MOVE;
  // Read before the rename: the request goes with the folder it is taken in from.
  const request = readMoveRequest(from);
  if (request.state !== 'pending') return NOTHING_TO_MOVE;
  const { asked } = request;

  const isClassicInstalled = seams.isClassicInstalled ?? askWindowsForClassicInstall;
  const sleep = seams.sleep ?? sleepSync;
  let installed = isClassicInstalled();
  for (
    let attempt = 1;
    facts.awaitClassicUninstall && installed !== false && attempt < UNINSTALL_WAIT_ATTEMPTS;
    attempt++
  ) {
    sleep(POLL_INTERVAL_MS);
    installed = isClassicInstalled();
  }
  if (installed !== false) return { outcome: 'classic-still-installed', from };

  const rename = seams.rename ?? fs.renameSync;
  for (let attempt = 1; ; attempt++) {
    try {
      rename(from, facts.ownDir);
      break;
    } catch (error) {
      const code = errorCode(error);
      if (!HELD_CODES.has(code)) {
        recordIneligible(from, code);
        return { outcome: 'ineligible', from, asked, code };
      }
      if (attempt === RENAME_ATTEMPTS) return { outcome: 'held', from, code };
      sleep(POLL_INTERVAL_MS);
    }
  }
  try {
    fs.rmSync(path.join(facts.ownDir, MOVE_REQUEST_FILE_NAME), { force: true });
  } catch {
    // The request stays in a folder that is the package's now: no start reads it there.
  }
  const shared = readSharedConfigFiles(facts.ownDir);
  const sharedFilesLeft = shared === null ? [] : moveSharedConfigFiles(facts.ownDir, from, shared.names);
  return { outcome: 'moved', from, asked, sharedFilesLeft };
}

/**
 * Where a move's data still lies while the package runs on a folder of
 * its own: the classic folder, as long as it carries a request no start
 * could finish — judged impossible, or left beside a classic install that
 * stayed. Null where nothing was left behind.
 */
export function dataLeftByMove(facts: Pick<DataFolderMoveFacts, 'installKind' | 'classicDir'>): string | null {
  if (facts.installKind !== 'msix') return null;
  if (!isPlainDirectory(facts.classicDir)) return null;
  return readMoveRequest(facts.classicDir).state === 'absent' ? null : facts.classicDir;
}

/** A move in flight ends within minutes of its request: one older than this was left behind. */
const LEFT_REQUEST_AGE_MS = 10 * 60_000;

/** What a classic app found of a request in its own data folder. */
export type LeftMoveRequest =
  /** None there — or one that cannot be removed, which the next start meets again. */
  | { readonly found: 'none' }
  /** One young enough to be a switch under way: it stays, and is a left one in `dueInMs`. */
  | { readonly found: 'under-way'; readonly dueInMs: number }
  /**
   * A left one, removed: a switch that had the app's go and never ended
   * in a package. `asked` is whose switch it was; null for a request that
   * only carried a package's verdict.
   */
  | { readonly found: 'left'; readonly asked: PackageSwitchAsker | null };

/**
 * Takes a request out of a classic install's own data folder once it is
 * a left one. A classic app that runs is not being moved — but it may
 * start while a switch is under way, in the seconds between its go and
 * its uninstaller's end, and that switch's request has to stay: the
 * package takes the data in on its word. So only a request older than any
 * move in flight goes.
 */
export function withdrawLeftMoveRequest(classicDir: string, now: number = Date.now()): LeftMoveRequest {
  const note = path.join(classicDir, MOVE_REQUEST_FILE_NAME);
  try {
    const age = now - fs.lstatSync(note).mtimeMs;
    if (age < LEFT_REQUEST_AGE_MS) return { found: 'under-way', dueInMs: LEFT_REQUEST_AGE_MS - age };
    const request = readMoveRequest(classicDir);
    fs.rmSync(note);
    return { found: 'left', asked: request.state === 'pending' ? request.asked : null };
  } catch {
    return { found: 'none' };
  }
}

export interface LeftMoveRequestSeams {
  /** Defaults to the clock. */
  readonly now?: () => number;
  /** Defaults to a timer that does not keep the app alive. */
  readonly later?: (look: () => void, ms: number) => void;
}

/**
 * A classic start's look at its own data folder for a left request, and
 * one more look where the request was too young to tell: an installer
 * whose move stops after the app's go starts the app again at once, so
 * that start always finds a young request. An app still running when the
 * request has aged is not being moved either. `onLeft` hears each request
 * removed.
 */
export function watchForLeftMoveRequest(
  classicDir: string,
  onLeft: (asked: PackageSwitchAsker | null) => void,
  seams: LeftMoveRequestSeams = {},
): void {
  const now = seams.now ?? Date.now;
  const later = seams.later ?? ((look, ms) => void setTimeout(look, ms).unref());
  const look = (again: boolean): void => {
    const left = withdrawLeftMoveRequest(classicDir, now());
    if (left.found === 'left') onLeft(left.asked);
    else if (left.found === 'under-way' && again) later(() => look(false), left.dueInMs);
  };
  look(true);
}
