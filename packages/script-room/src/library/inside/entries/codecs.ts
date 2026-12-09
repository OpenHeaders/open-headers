/**
 * The codecs' entry — one group of the room's library (`../../names`), a text of
 * its own: evaluated at the first touch of `TextEncoder` or `TextDecoder`, and at no other
 * moment.
 *
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host.
 */

import { handOverGroup } from '../hand-over';
import { TextDecoder } from '../text-decoder';
import { TextEncoder } from '../text-encoder';

handOverGroup<'codecs'>({ TextEncoder, TextDecoder });
