/**
 * The served tab's page policy — what a server sends, as a
 * `Content-Security-Policy` header, with every file of the tab's bundle.
 * The page loads its own files and nothing else's: no script but its
 * own, no picture, font or media from another site, no connection but
 * to its own origin and the origins its build names, and no other site
 * may show it in a frame.
 *
 * Three of its words are there for the script rooms' frame
 * (`./sandbox-document`), which is an inline document and so is held by
 * its page's policy as well as its own: the frame's script is named by
 * its hash, never by the wide word for inline script; WebAssembly may be
 * compiled, since the engine a script runs in is compiled to it; and a
 * worker may be started from a blob, since the frame's workers are.
 * Inline styles stay allowed, for styles alone: the UI library and the
 * editor write them at run time.
 *
 * The hash is known only once the tab is built, so the tab's build
 * writes the policy's text into the bundle, as `SERVED_PAGE_POLICY_FILE`
 * at its root, and whatever serves the bundle sends that text.
 */

/** The file at a built bundle's root that holds the policy's text, alone and on one line. */
export const SERVED_PAGE_POLICY_FILE = 'page-policy.txt';

export interface ServedPagePolicyFacts {
  /** The SHA-256 of the rooms' frame script as its document carries it, in base64. */
  readonly frameScriptSha256: string;
  /** The origins other than its own that the page reads from. */
  readonly readsFrom: readonly string[];
}

const SHA256_BASE64 = /^[A-Za-z0-9+/]{43}=$/;
const HTTPS_ORIGIN = /^https:\/\/[a-z0-9.-]+(:\d+)?$/;

/** The policy's text. A fact that is not what it is named would widen it, so it is refused. */
export function servedPagePolicy(facts: ServedPagePolicyFacts): string {
  if (!SHA256_BASE64.test(facts.frameScriptSha256)) {
    throw new Error(
      `The page policy names the frame's script by a SHA-256 in base64; got "${facts.frameScriptSha256}".`,
    );
  }
  for (const origin of facts.readsFrom) {
    if (!HTTPS_ORIGIN.test(origin)) {
      throw new Error(`The page policy names an origin the page reads from as https://host; got "${origin}".`);
    }
  }
  return [
    "default-src 'none'",
    `script-src 'self' 'sha256-${facts.frameScriptSha256}' 'wasm-unsafe-eval'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${["'self'", ...facts.readsFrom].join(' ')}`,
    "worker-src 'self' blob:",
    'frame-src blob:',
    'media-src blob: data:',
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}
