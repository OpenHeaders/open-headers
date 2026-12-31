/**
 * Where a workspace's folder may stand on this host. A folder is named
 * by a caller — typed into the bind form, from another device as well —
 * and every pass after the bind writes, removes and runs git beneath it,
 * so the bind is where the folder is asked about.
 *
 *   - Where a folder may stand is the host's word, and only its operator
 *     chooses freely. Anyone else binds beneath the one folder the host
 *     declares, and binds none where it declares no such folder.
 *   - Two bound folders never hold one another, whoever asks: a tree's
 *     boundary is its own folder, and a folder inside another tree's
 *     would be both trees' to write.
 *   - No bound folder stands inside git's directory or the sidecar.
 *
 * A folder is judged as the disk reaches it — every link on the way
 * followed — so a link beneath the declared folder carries no bind out
 * of it. The names that do not stand yet are the bind's to make and are
 * judged as written. What a caller held to the declared folder binds is
 * the folder as judged, never the text they sent: the two differ where
 * the text climbs back out of a link.
 */

import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { isReservedTreeName } from '@openheaders/core/workspace-tree';
import { failureCode, isGone } from '../git';

/** Who asks for a folder, as the door they came through says it. */
export interface TreeFolderAsker {
  /** The host's own operator — at the host's own window, or a peer that signs in as the operator. */
  operator: boolean;
}

/** The folders an asker may choose from. */
export type TreeFolderGround =
  /** Any folder of the host. */
  | { kind: 'any' }
  /** Beneath the folder the host declares. */
  | { kind: 'under'; root: string }
  /** None: the host declares no folder and the asker is not its operator. */
  | { kind: 'none' };

/** Why a folder is not the asker's to bind — the wire's `WorkspaceTreeFolderRefusalWire`. */
export type TreeFolderRefusal =
  | { why: 'outside-root'; root: string }
  | { why: 'no-root' | 'overlaps-binding' | 'reserved-name' };

export type TreeFolderJudged =
  /** `folder` is what the bind is made at. */
  { ok: true; folder: string } | { ok: false; refusal: TreeFolderRefusal };

export interface JudgeTreeFolderAsk {
  /** The folder as the caller named it. */
  rootDir: string;
  ground: TreeFolderGround;
  /** The folder of every binding this host keeps. */
  boundFolders: readonly string[];
}

/** The ground of an asker on a host that declares `declaredRoot`, or none. */
export function treeFolderGroundOf(asker: TreeFolderAsker, declaredRoot: string | undefined): TreeFolderGround {
  if (asker.operator) return { kind: 'any' };
  return declaredRoot === undefined ? { kind: 'none' } : { kind: 'under', root: declaredRoot };
}

async function standsAt(target: string): Promise<boolean> {
  try {
    await fs.lstat(target);
    return true;
  } catch {
    return false;
  }
}

/**
 * `target` as the disk reaches it: every link on the way followed, the
 * names that do not stand yet kept as written. Null where what stands
 * on the way cannot be followed — a link to nothing, a loop, a
 * directory that may not be read — and where nothing of it stands at
 * all (a drive or a share that is not there).
 */
async function reachedAs(target: string): Promise<string | null> {
  const yetToStand: string[] = [];
  let standing = path.resolve(target);
  for (;;) {
    try {
      return path.join(await fs.realpath(standing), ...yetToStand);
    } catch (err) {
      if (!isGone(failureCode(err)) || (await standsAt(standing))) return null;
      const above = path.dirname(standing);
      if (above === standing) return null;
      yetToStand.unshift(path.basename(standing));
      standing = above;
    }
  }
}

/** The names from `above` down to `below` — none where they are one folder, null where `below` is not within `above`. */
function namesBeneath(above: string, below: string): string[] | null {
  const relative = path.relative(above, below);
  if (relative === '') return [];
  if (path.isAbsolute(relative)) return null;
  const names = relative.split(path.sep);
  return names[0] === '..' ? null : names;
}

/** Whether the folder `folder` stands beneath `root`, both as the disk reaches them. */
export async function isTreeFolderUnder(root: string, folder: string): Promise<boolean> {
  const reached = await reachedAs(folder);
  if (reached === null) return false;
  const names = namesBeneath((await reachedAs(root)) ?? path.resolve(root), reached);
  return names !== null && names.length > 0;
}

/**
 * Whether the asker may bind a workspace to `rootDir`, and the folder
 * the bind is then made at. Nothing of the folder is read or made here
 * beyond what resolving its path asks of the disk; an asker with no
 * ground is answered before the disk is asked anything.
 */
export async function judgeTreeFolder(ask: JudgeTreeFolderAsk): Promise<TreeFolderJudged> {
  const { ground, rootDir } = ask;
  if (ground.kind === 'none') return { ok: false, refusal: { why: 'no-root' } };

  const reached = await reachedAs(rootDir);
  const resolved = reached ?? path.resolve(rootDir);

  // The names the asker chose: beneath the declared folder for one held
  // to it — the folder itself is the host's, never a workspace's — and
  // the whole path for the operator.
  let chosen: string[];
  if (ground.kind === 'under') {
    const root = (await reachedAs(ground.root)) ?? path.resolve(ground.root);
    const beneath = reached === null ? null : namesBeneath(root, reached);
    if (beneath === null || beneath.length === 0) {
      return { ok: false, refusal: { why: 'outside-root', root: ground.root } };
    }
    chosen = beneath;
  } else {
    chosen = resolved.split(path.sep);
  }
  if (chosen.some(isReservedTreeName)) return { ok: false, refusal: { why: 'reserved-name' } };

  for (const bound of ask.boundFolders) {
    const other = (await reachedAs(bound)) ?? path.resolve(bound);
    if (namesBeneath(other, resolved) !== null || namesBeneath(resolved, other) !== null) {
      return { ok: false, refusal: { why: 'overlaps-binding' } };
    }
  }

  // The operator's folder stays as they named it; anyone else's is the
  // folder that was judged.
  return { ok: true, folder: ground.kind === 'any' ? rootDir : resolved };
}
