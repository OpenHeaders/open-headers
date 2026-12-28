/**
 * The eight letters a mock's path ends in on a server (the mocks plan —
 * ruling 26: one address, a path a mock). They are worked out from the
 * workspace and the mock under a secret the server keeps: the same
 * after a Start and after a restart, and not to be worked out by anyone
 * who holds the two ids alone. The letters are the part of an address
 * that cannot be guessed, and the part a door finds its mock by.
 */

import { createHmac } from 'node:crypto';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const LETTERS = 8;
const BASE = BigInt(ALPHABET.length);

export type MockPathLetters = (workspaceId: string, mockUid: string) => string;

export function createMockPathLetters(secret: Buffer): MockPathLetters {
  return (workspaceId, mockUid) => {
    const digest = createHmac('sha256', secret).update(`${workspaceId}\n${mockUid}`).digest('hex');
    let rest = BigInt(`0x${digest}`);
    let letters = '';
    for (let i = 0; i < LETTERS; i += 1) {
      letters += ALPHABET[Number(rest % BASE)];
      rest /= BASE;
    }
    return letters;
  };
}
