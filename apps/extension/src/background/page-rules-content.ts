/**
 * The script the rules act by inside a page, in the page's own world (see
 * `@openheaders/rule-engine/page-rules`): the part that keeps the list. Each
 * part is packed as a file of its own: what it imports is what every page a
 * rule may act in runs.
 */

import { startPageRules } from '@openheaders/rule-engine/page-rules/runtime';

startPageRules();
