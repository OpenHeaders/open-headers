/**
 * The script sandbox document — what a browser page mounts in a hidden
 * `sandbox="allow-scripts"` iframe as `srcdoc`, for the frame its script
 * rooms live in. ONE self-contained document: the frame's script inline,
 * the policy as a meta tag, nothing referenced — so the frame needs no
 * network, no served page, no precache of its own, and an offline tab
 * runs its scripts as an online one does. The opaque origin is the
 * iframe attribute's (a meta tag cannot carry the `sandbox` directive,
 * and there is no URL to reach the document by, so nothing else could
 * ever navigate to it top-level); the meta policy is the belt inside:
 * no fetch, no frame, no form, and no code made at run time. Two things
 * are allowed, and nothing else: WebAssembly may be compiled
 * (`'wasm-unsafe-eval'`), since the engine a script runs in is compiled
 * to it, and a worker may be started from a blob (`worker-src blob:`),
 * since the frame's origin is opaque and the text its workers start
 * from rides in the frame's own script.
 *
 * The web build bundles the frame's script and hands the document to
 * the tab as a virtual module; the extension keeps its manifest-declared
 * sandbox page (its manifest's sandbox CSP is that page's own).
 */

export const SCRIPT_SANDBOX_DOCUMENT_CSP =
  "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:; base-uri 'none'; form-action 'none'";

/**
 * The frame's script as the document carries it. A page under a policy
 * of its own names the frame by the hash of this text (`./page-policy`):
 * an inline frame is held by its page's policy too.
 */
export function scriptSandboxInlineScript(script: string): string {
  // An inline script must never contain the closing tag; the frame's
  // source carries none, but the escape costs nothing. And a browser
  // reads every line ending of a document as a line feed, which is all a
  // script's own line ending means: written so here, the text hashed is
  // the text a browser checks.
  return script.replace(/<\/script/gi, '<\\/script').replace(/\r\n?/g, '\n');
}

/** The document around one inline script. */
export function scriptSandboxDocument(inlineScript: string): string {
  const inline = scriptSandboxInlineScript(inlineScript);
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8">',
    `<meta http-equiv="Content-Security-Policy" content="${SCRIPT_SANDBOX_DOCUMENT_CSP}">`,
    '<title>Open Headers — script sandbox</title>',
    '</head>',
    '<body>',
    `<script>${inline}</script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
