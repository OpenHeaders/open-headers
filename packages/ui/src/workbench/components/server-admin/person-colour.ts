/**
 * A person's colour: one of the workspace palette's, picked by their
 * account id, so it is the same on every page and every reload and a
 * rename keeps it. Two people of the same initials are told apart by it.
 */

import { WORKSPACE_PALETTE } from '../workspace/workspace-colors';

/** How much of the palette colour a person's fill keeps: a shade darker, so white initials read on every colour. */
const FILL_SHADE = 0.88;

/** FNV-1a over the id's code points: an even spread over short ids. */
function hashOf(text: string): number {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export function personColour(userId: string): string {
  return WORKSPACE_PALETTE[hashOf(userId) % WORKSPACE_PALETTE.length];
}

/** The fill a person's avatar is drawn with: their colour, a shade darker. */
export function personFill(userId: string): string {
  const colour = personColour(userId);
  const channels = [1, 3, 5].map((at) => Math.round(Number.parseInt(colour.slice(at, at + 2), 16) * FILL_SHADE));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}
