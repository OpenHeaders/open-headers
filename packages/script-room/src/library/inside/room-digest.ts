/**
 * Digests as the library gets them — asked of the room (`../digest`),
 * which has the platform compute one and answers later. The room takes
 * ONE ask at a time, so the asks stand in a row here: each is made once
 * the one before it was answered, whatever that came to, and a script
 * that asks for many at once is answered each in its turn.
 *
 * An ask is written the moment it is asked for, so its bytes are the
 * ones the script held then, and it carries no more than a room reads
 * in one (`MOST_DIGEST_BYTES`), a key and what it signs together.
 *
 * A run's asks end with the run ({@link runEnded}): one still waiting
 * its turn is never made under a later run in the same room. The one
 * that was out is the room's to answer, and the next run's first ask
 * waits behind it.
 */

import { base64ToBytes, bytesToBase64 } from '../base64-bytes';
import { ASK_PARTS_BY, type DigestHash, MOST_DIGEST_BYTES } from '../digest-ask';
import { LIBRARY_DIGEST_FUNCTION } from '../names';
import { roomFunction } from './room-function';

const ask = roomFunction(LIBRARY_DIGEST_FUNCTION);

/** Which run is asking. An ask of a run before it, still in the row, is not made. */
let run = 0;
/** Settles once the last ask in the row was answered. */
let last: Promise<unknown> = Promise.resolve();

function settled(): void {}

/** One ask of the room, made in its turn. An ask whose run ended before its turn is never answered. */
function inTurn(text: string): Promise<string> {
  const asking = run;
  return new Promise<string>((answer) => {
    last = last.then(() => {
      if (asking !== run) return undefined;
      // The room may refuse at once, and the row goes on behind a refusal as behind an answer.
      const made = (async () => ask(text))();
      answer(made);
      return made.then(settled, settled);
    });
  });
}

/** The digest of `data` under `hash`; with a `key`, the signature of `data` by it. */
export async function digestOf(hash: DigestHash, data: Uint8Array, key?: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  if ((key?.byteLength ?? 0) + data.byteLength > MOST_DIGEST_BYTES) {
    throw new DOMException(
      `crypto.subtle reads ${MOST_DIGEST_BYTES} bytes at the most in one call here, a key and its data together`,
      'OperationError',
    );
  }
  const parts = key === undefined ? [hash, bytesToBase64(data)] : [hash, bytesToBase64(key), bytesToBase64(data)];
  return base64ToBytes(await inTurn(parts.join(ASK_PARTS_BY)));
}

/** A run ended: what it left in the row is not made under the next run. */
export function runEnded(): void {
  run += 1;
}
