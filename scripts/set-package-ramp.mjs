/**
 * Sets the ramp of a channel's Windows package pointer: how many classic
 * installs, per arch, move to the package by themselves at an update
 * (`lib/package-pointer.mjs`). Run by the Package Ramp workflow on a copy
 * of the live pointer; what it writes is uploaded in the pointer's place.
 *
 * Only the ramp changes. Both arches are named on every run, so nothing
 * is carried over unseen; setting both to 0 holds the automatic move and
 * leaves installs, updates and the switch by hand as they are.
 *
 * Usage: node scripts/set-package-ramp.mjs <live pointer copy> <output file> --arm64=<0-100> --x64=<0-100>
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { PACKAGE_ARCHES, parseRampShare, withRamp } from './lib/package-pointer.mjs';

function fail(message) {
  console.error(`set-package-ramp: ${message}`);
  process.exit(1);
}

const shares = {};
const positional = [];
for (const arg of process.argv.slice(2)) {
  const match = arg.match(/^--([a-z0-9]+)=(.*)$/);
  if (match && PACKAGE_ARCHES.includes(match[1])) {
    try {
      shares[match[1]] = parseRampShare(match[2]);
    } catch (error) {
      fail(`--${match[1]}: ${error.message}`);
    }
  } else if (arg.startsWith('--')) {
    fail(`unknown option '${arg}'`);
  } else {
    positional.push(arg);
  }
}
const [liveFile, outputFile] = positional;
if (!liveFile || !outputFile) {
  fail(
    `usage: set-package-ramp.mjs <live pointer copy> <output file> ${PACKAGE_ARCHES.map((arch) => `--${arch}=<0-100>`).join(' ')}`,
  );
}

let live;
try {
  live = JSON.parse(readFileSync(liveFile, 'utf8'));
} catch (error) {
  fail(`cannot read the live package pointer ${liveFile}: ${error.message}`);
}

let next;
try {
  next = withRamp(live, shares);
} catch (error) {
  fail(error.message);
}

writeFileSync(outputFile, `${JSON.stringify(next, null, 2)}\n`);
const before = typeof live.ramp === 'object' && live.ramp !== null ? live.ramp : {};
for (const arch of PACKAGE_ARCHES) {
  console.log(`set-package-ramp: ${arch} ${before[arch] ?? 0} -> ${next.ramp[arch]}`);
}
console.log(`set-package-ramp: ${next.version} (${next.tag}), stop ${next.stop}`);
