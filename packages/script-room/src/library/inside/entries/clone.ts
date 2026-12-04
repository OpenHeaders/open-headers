/**
 * The clone's entry — one group of the room's library (`../../names`), a text of
 * its own: evaluated at the first touch of `structuredClone`, and at no other
 * moment.
 *
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host.
 */

import { handOverGroup } from '../hand-over';
import { structuredClone } from '../structured-clone';

handOverGroup<'clone'>({ structuredClone });
