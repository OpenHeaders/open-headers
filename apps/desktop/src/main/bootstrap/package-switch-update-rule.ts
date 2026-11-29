/**
 * Whether an update this install is offered switches it to the Windows
 * package — the automatic switch, which rides the person's own restart
 * into an update and takes that update's place.
 *
 * More must hold than for a switch by hand
 * (`package-switch-eligibility`): the setting that allows it, a tree of
 * the PC's own arch, a record that can be kept and does not end it, a
 * bucket under the share the feed gives this arch, and a package that is
 * newer than the last one tried and no older than the update it replaces
 * — so the same package is never tried twice, and the switch never gives
 * the person less than the update they asked for.
 *
 * What is read is handed in: the rule itself reads nothing.
 */

import { compareCalVer } from '../versions-manifest';
import { type PackageSwitchFacts, packageSwitchEligibility } from './package-switch-eligibility';
import type { PackageSwitchRecord } from './package-switch-record';

/** Switches begun by itself, in all: after them the install is left to the switch by hand. */
export const UPDATE_SWITCH_TRIES = 3;
/** Cancels after which the install is left alone. */
export const UPDATE_SWITCH_CANCELS = 2;

/** Why an update does not switch this install. For the log; nothing of it is shown. */
export type UpdateSwitchHold =
  | 'not-eligible'
  | 'switched-off'
  | 'another-arch'
  | 'no-record'
  | 'came-back'
  | 'this-pc'
  | 'out-of-tries'
  | 'cancelled-twice'
  | 'outside-ramp'
  | 'package-tried'
  | 'package-behind-update';

export interface UpdateSwitchFacts {
  /** This PC and the feed, as a switch by hand reads them. */
  readonly facts: PackageSwitchFacts;
  /** The setting "Switch with an update". */
  readonly enabled: boolean;
  /** The install's record; null where it cannot be read or kept. */
  readonly record: PackageSwitchRecord | null;
  /** The update the install is offered. */
  readonly updateVersion: string;
}

/** `version` is the package the switch installs in the update's place. */
export type UpdateSwitchVerdict =
  | { readonly switches: true; readonly version: string }
  | { readonly switches: false; readonly hold: UpdateSwitchHold };

function held(hold: UpdateSwitchHold): UpdateSwitchVerdict {
  return { switches: false, hold };
}

export function updateSwitchVerdict({ facts, enabled, record, updateVersion }: UpdateSwitchFacts): UpdateSwitchVerdict {
  const eligibility = packageSwitchEligibility(facts);
  if (!eligibility.eligible) return held('not-eligible');
  if (!enabled) return held('switched-off');
  if (!facts.treeIsPcArch) return held('another-arch');
  if (record === null) return held('no-record');
  if (record.never !== null) return held(record.never);
  if (record.tries >= UPDATE_SWITCH_TRIES) return held('out-of-tries');
  if (record.cancels >= UPDATE_SWITCH_CANCELS) return held('cancelled-twice');
  const share = facts.offer.state === 'read' ? facts.offer.ramp : 0;
  if (record.bucket >= share) return held('outside-ramp');
  const { version } = eligibility;
  if (record.lastTriedVersion !== null && compareCalVer(version, record.lastTriedVersion) <= 0) {
    return held('package-tried');
  }
  if (compareCalVer(version, updateVersion) < 0) return held('package-behind-update');
  return { switches: true, version };
}
