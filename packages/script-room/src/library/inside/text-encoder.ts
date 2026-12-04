/**
 * `TextEncoder` for an engine that has none, as the script editor
 * declares it: a text as its UTF-8 bytes.
 *
 * Encoding is the core's one rule (`utf8ToBase64`, written for the
 * runner's own need); its bytes are read back out of the base64 as any
 * bytes that crossed the wall are, by the engine's own built-in
 * (`./engine-base64`). So this module runs in the engine and nowhere
 * else.
 */

import { utf8ToBase64 } from '@openheaders/core/scripts/utf8-base64';
import { base64ToBytes } from './engine-base64';

export class TextEncoder {
  get encoding(): 'utf-8' {
    return 'utf-8';
  }

  encode(input = ''): Uint8Array {
    return base64ToBytes(utf8ToBase64(`${input}`));
  }
}
