/** Where the build puts the page's script and its relay (`vite.config.ts`, `PAGE_SCRIPTS`). */

import type { PageScriptFiles } from '@openheaders/rule-engine/inject';
import { runtime } from '@utils/browser-runtime';

export const PAGE_RULES_FILES: PageScriptFiles = {
  relay: 'js/content/fire-bridge/index.js',
  lateRelay: 'js/content/fire-bridge-late/index.js',
  list: 'js/content/page-rules/index.js',
  requests: 'js/content/page-rules-requests/index.js',
  sockets: 'js/content/page-rules-sockets/index.js',
  streams: 'js/content/page-rules-streams/index.js',
};

/** The text of it all, for a debugger to run before a page's own code. */
export async function readPageRulesScript(): Promise<string> {
  const { list, requests, sockets, streams } = PAGE_RULES_FILES;
  const texts = [list, requests, sockets, streams].map(async (file) => (await fetch(runtime.getURL(file))).text());
  return (await Promise.all(texts)).join('\n');
}
