/** The relay as it goes into a page that is open already (`./fire-bridge-content`
 *  is the one from a page's start): the page's own code runs, so no rule is
 *  handed over here. */

import { relayPageRules } from './page-rules-relay';

relayPageRules({ isAtStart: false });
