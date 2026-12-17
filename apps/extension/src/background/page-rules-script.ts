/** Where the build puts the page's script (`vite.config.ts`, `PAGE_SCRIPTS`). */

import { runtime } from '@utils/browser-runtime';

export const PAGE_RULES_SCRIPT = 'js/content/page-rules/index.js';

/** Its text, for a debugger to run before a page's own code. */
export async function readPageRulesScript(): Promise<string> {
  const packed = await fetch(runtime.getURL(PAGE_RULES_SCRIPT));
  return packed.text();
}
