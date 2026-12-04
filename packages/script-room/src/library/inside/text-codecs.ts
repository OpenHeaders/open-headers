/**
 * `TextEncoder` and `TextDecoder` for an engine that has neither, as
 * the script editor declares them. UTF-8 and no other encoding: a
 * decoder asked for another one says so in one sentence, where a
 * platform would carry a table for each.
 *
 * Encoding is the core's one rule (`utf8ToBase64`, written for the
 * runner's own need); the engine's `atob` reads its bytes back out.
 * Decoding is the standard's decoder: a byte that cannot go on the
 * sequence before it ends that sequence as U+FFFD and starts its own,
 * so a broken text comes out as long as every platform writes it.
 */

import { utf8ToBase64 } from '@openheaders/core/scripts/utf8-base64';

const REPLACEMENT = 0xfffd;

/** The labels the standard reads as UTF-8. */
const UTF8_LABELS: ReadonlySet<string> = new Set([
  'unicode-1-1-utf-8',
  'unicode11utf8',
  'unicode20utf8',
  'utf-8',
  'utf8',
  'x-unicode20utf8',
]);

/** How many code units are made into a text at once: few enough for the engine's own stack. */
const UNITS_AT_ONCE = 1024;

export class TextEncoder {
  get encoding(): 'utf-8' {
    return 'utf-8';
  }

  encode(input = ''): Uint8Array {
    const binary = atob(utf8ToBase64(`${input}`));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  }
}

type Bytes = ArrayBufferView | ArrayBuffer | SharedArrayBuffer;

function bytesOf(input: Bytes | undefined): Uint8Array {
  if (input === undefined) return new Uint8Array(0);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (input instanceof ArrayBuffer || input instanceof SharedArrayBuffer) return new Uint8Array(input);
  throw new TypeError('TextDecoder.decode takes a buffer or a view of one');
}

/** What a lead byte opens: how many bytes follow it, the bits it brings, and the range its first follower must be in. */
interface Sequence {
  following: number;
  point: number;
  low: number;
  high: number;
}

function sequenceOf(lead: number): Sequence | undefined {
  if (lead >= 0xc2 && lead <= 0xdf) return { following: 1, point: lead & 0x1f, low: 0x80, high: 0xbf };
  if (lead >= 0xe0 && lead <= 0xef) {
    return { following: 2, point: lead & 0x0f, low: lead === 0xe0 ? 0xa0 : 0x80, high: lead === 0xed ? 0x9f : 0xbf };
  }
  if (lead >= 0xf0 && lead <= 0xf4) {
    return { following: 3, point: lead & 0x07, low: lead === 0xf0 ? 0x90 : 0x80, high: lead === 0xf4 ? 0x8f : 0xbf };
  }
  return undefined;
}

export class TextDecoder {
  readonly #fatal: boolean;
  readonly #ignoreBOM: boolean;

  constructor(label = 'utf-8', options: { fatal?: boolean; ignoreBOM?: boolean } = {}) {
    if (!UTF8_LABELS.has(`${label}`.trim().toLowerCase())) {
      throw new RangeError(`TextDecoder: "${label}" is not an encoding a script has here, only utf-8`);
    }
    this.#fatal = Boolean(options?.fatal);
    this.#ignoreBOM = Boolean(options?.ignoreBOM);
  }

  get encoding(): string {
    return 'utf-8';
  }

  get fatal(): boolean {
    return this.#fatal;
  }

  get ignoreBOM(): boolean {
    return this.#ignoreBOM;
  }

  decode(input?: Bytes): string {
    const bytes = bytesOf(input);
    const end = bytes.length;
    const marked = end >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    let at = marked && !this.#ignoreBOM ? 3 : 0;

    const parts: string[] = [];
    let units: number[] = [];
    const broken = (): void => {
      if (this.#fatal) throw new TypeError('TextDecoder: the bytes are not UTF-8');
      units.push(REPLACEMENT);
    };

    while (at < end) {
      const lead = bytes[at] ?? 0;
      at += 1;
      if (lead < 0x80) units.push(lead);
      else {
        const sequence = sequenceOf(lead);
        if (sequence === undefined) broken();
        else {
          let { point, low, high } = sequence;
          let taken = 0;
          // A byte out of range is left where it is: it starts the next sequence.
          for (; taken < sequence.following && at < end; taken += 1) {
            const next = bytes[at] ?? 0;
            if (next < low || next > high) break;
            point = (point << 6) | (next & 0x3f);
            low = 0x80;
            high = 0xbf;
            at += 1;
          }
          if (taken < sequence.following) broken();
          else if (point > 0xffff) units.push(0xd800 | ((point - 0x10000) >> 10), 0xdc00 | ((point - 0x10000) & 0x3ff));
          else units.push(point);
        }
      }
      if (units.length >= UNITS_AT_ONCE) {
        parts.push(String.fromCharCode(...units));
        units = [];
      }
    }
    parts.push(String.fromCharCode(...units));
    return parts.join('');
  }
}
