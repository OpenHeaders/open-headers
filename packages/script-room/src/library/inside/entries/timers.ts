/**
 * The timers' entry — one group of the room's library (`../../names`), a text of
 * its own: evaluated at the first touch of one of the four timer names, and at no other
 * moment.
 *
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host.
 */

import { handOverGroup } from '../hand-over';
import { clearInterval, clearTimeout, runEnded, setInterval, setTimeout } from '../timers';

handOverGroup<'timers'>({ setTimeout, clearTimeout, setInterval, clearInterval }, runEnded);
