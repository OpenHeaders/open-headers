/**
 * The addresses' entry — one group of the room's library (`../../names`), a text of
 * its own: evaluated at the first touch of `URL` or `URLSearchParams`, and at no other
 * moment.
 *
 * This module is bundled to text by the unit's build
 * (`build/inside-text.mjs`) and is imported by no host.
 */

import { handOverGroup } from '../hand-over';
import { URL } from '../url';
import { URLSearchParams } from '../url-search-params';

handOverGroup<'addresses'>({ URL, URLSearchParams });
