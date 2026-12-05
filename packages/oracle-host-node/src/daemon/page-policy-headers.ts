/**
 * The served tab's page policy, as the headers a response of the web
 * bundle carries. The policy's text is the bundle's own: the tab's build
 * writes it at the bundle's root (`@openheaders/core/scripts/page-policy`
 * says why, and its words), and every handler that answers with a file
 * of the bundle sends it.
 *
 * A bundle with no such file is served with no policy. The file is read
 * when a response is served, and again once it changed: a bundle rebuilt
 * under a running host names a new script, and the policy of the one
 * before it would refuse the tab its script rooms.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { SERVED_PAGE_POLICY_FILE } from '@openheaders/core/scripts/page-policy';

/** The policy's headers for one response of the bundle: the one header, or none. */
export type PagePolicyHeaders = () => Readonly<Record<string, string>>;

const NO_POLICY: Readonly<Record<string, string>> = {};

// A header's value is one line of visible ASCII; a text that is not one is no policy.
const ONE_HEADER_LINE = /^[\x20-\x7e]+$/;

function headersOf(text: string): Readonly<Record<string, string>> {
  const policy = text.trim();
  return ONE_HEADER_LINE.test(policy) ? { 'content-security-policy': policy } : NO_POLICY;
}

export function pagePolicyHeaders(rootDir: string): PagePolicyHeaders {
  const filePath = path.join(path.resolve(rootDir), SERVED_PAGE_POLICY_FILE);
  let last: { mtimeMs: number; size: number; headers: Readonly<Record<string, string>> } | null = null;
  return () => {
    try {
      const { mtimeMs, size } = fs.statSync(filePath);
      if (last === null || last.mtimeMs !== mtimeMs || last.size !== size) {
        last = { mtimeMs, size, headers: headersOf(fs.readFileSync(filePath, 'utf8')) };
      }
      return last.headers;
    } catch {
      last = null;
      return NO_POLICY;
    }
  };
}
