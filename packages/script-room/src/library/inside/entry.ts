/**
 * The library's entry — what a room evaluates at the first touch of a
 * library name (`../../inside/library-stand-ins`): it hands a value
 * over under each name of `../names`, and each value goes by the name
 * it is given under, as on a platform.
 *
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host. The text is
 * evaluated as the body of a function, and `handOver` is that
 * function's one parameter (`HAND_OVER_PARAMETER`).
 */

import { LIBRARY_NAMES, type LibraryValues } from '../names';
import { structuredClone } from './structured-clone';
import { TextDecoder, TextEncoder } from './text-codecs';

declare const handOver: (values: LibraryValues) => void;

const values = { TextEncoder, TextDecoder, structuredClone };

for (const name of LIBRARY_NAMES) {
  Object.defineProperty(values[name], 'name', { value: name, configurable: true });
}

handOver(values);
