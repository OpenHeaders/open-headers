/**
 * The library's entry — what a room evaluates at the first touch of a
 * library name (`../../inside/library-stand-ins`): it hands a value
 * over under each name of `../names`, and each value goes by the name
 * it is given under, as on a platform. With them it hands over what the
 * library must be told: that a run ended.
 *
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host. The text is
 * evaluated as the body of a function, and `handOver` is that
 * function's one parameter (`HAND_OVER_PARAMETER`).
 */

import { LIBRARY_NAMES, type Library } from '../names';
import { crypto } from './crypto';
import { structuredClone } from './structured-clone';
import { TextDecoder, TextEncoder } from './text-codecs';
import { clearInterval, clearTimeout, runEnded, setInterval, setTimeout } from './timers';
import { URL } from './url';
import { URLSearchParams } from './url-search-params';

declare const handOver: (library: Library) => void;

const values = {
  TextEncoder,
  TextDecoder,
  structuredClone,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  crypto,
  URL,
  URLSearchParams,
};

for (const name of LIBRARY_NAMES) {
  const value = values[name];
  if (typeof value === 'function') Object.defineProperty(value, 'name', { value: name, configurable: true });
}

handOver({ values, runEnded });
