/**
 * The parts of the Windows package pointer
 * (`desktop/<channel>/windows-package.json`) that more than one script
 * writes: the arches a release ships a package for, and the ramp.
 *
 * The ramp says how many classic installs move to the package by
 * themselves at an update — one whole number from 0 to 100 per arch, the
 * share of the installs on a PC of that arch. A release always writes it
 * closed: a new release moves nobody until its ramp is raised by hand
 * (`set-package-ramp.mjs`). An install reads an arch the ramp does not
 * name as 0.
 */

export const PACKAGE_ARCHES = ['x64', 'arm64'];

/** The ramp a release writes: nobody moves by themselves. */
export function closedRamp() {
  return Object.fromEntries(PACKAGE_ARCHES.map((arch) => [arch, 0]));
}

/** One arch's share as it is typed: a whole number from 0 to 100. Throws on anything else. */
export function parseRampShare(text) {
  if (typeof text !== 'string' || !/^(0|[1-9]\d?|100)$/.test(text)) {
    throw new Error(`a ramp share is a whole number from 0 to 100, got '${text}'`);
  }
  return Number(text);
}

/**
 * `pointer` with its ramp set to `shares` and nothing else touched. Every
 * arch is named, so a raise never carries a share nobody typed. Throws on
 * a pointer that is not a release's.
 */
export function withRamp(pointer, shares) {
  if (typeof pointer !== 'object' || pointer === null || Array.isArray(pointer)) {
    throw new Error('the package pointer is not an object');
  }
  if (typeof pointer.version !== 'string' || typeof pointer.packages !== 'object' || pointer.packages === null) {
    throw new Error('the package pointer names no release: the channel has published no package');
  }
  const ramp = {};
  for (const arch of PACKAGE_ARCHES) {
    const share = shares[arch];
    if (!Number.isInteger(share) || share < 0 || share > 100) {
      throw new Error(`the ramp names no share for ${arch}`);
    }
    if (share > 0 && pointer.packages[arch] === undefined) {
      throw new Error(`the package pointer names no ${arch} package to move to`);
    }
    ramp[arch] = share;
  }
  return { ...pointer, ramp };
}
