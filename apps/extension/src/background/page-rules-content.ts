/**
 * The one script the rules act by inside a page, in the page's own world (see
 * `@openheaders/rule-engine/page-rules`). Packed as a file of its own: what it
 * imports is what every page a rule may act in runs.
 */

import { startPageRules } from '@openheaders/rule-engine/page-rules/runtime';

startPageRules();
