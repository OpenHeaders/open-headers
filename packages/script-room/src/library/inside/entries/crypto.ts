/**
 * The entry of `crypto` — one group of the room's library (`../../names`), a text of
 * its own: evaluated at the first touch of `crypto`, and at no other
 * moment.
 *
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host.
 */

import { crypto } from '../crypto';
import { handOverGroup } from '../hand-over';
import { runEnded } from '../room-digest';

handOverGroup<'crypto'>({ crypto }, runEnded);
