/**
 * The served tab's page policy: its words, as measured on a built tab in
 * two engines; the frame named by a hash and by nothing wider; a fact
 * that would widen the text refused. And the text the hash is of: the
 * frame's script exactly as its document carries it.
 */

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { servedPagePolicy } from '../../src/scripts/page-policy';
import { scriptSandboxDocument, scriptSandboxInlineScript } from '../../src/scripts/sandbox-document';

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('base64');

const FRAME_SCRIPT = 'addEventListener("message", () => {});';
const HASH = sha256(FRAME_SCRIPT);

/** A policy's directives by name, each with its words in order. */
function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy.split('; ').map((directive) => {
      const [name, ...words] = directive.split(' ');
      return [name, words];
    }),
  );
}

describe('servedPagePolicy', () => {
  it('says the measured words, the frame named by its hash', () => {
    expect(servedPagePolicy({ frameScriptSha256: HASH, readsFrom: [] })).toBe(
      [
        "default-src 'none'",
        `script-src 'self' 'sha256-${HASH}' 'wasm-unsafe-eval'`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        'frame-src blob:',
        'media-src blob: data:',
        "manifest-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
  });

  it('allows no inline script and no run-time code', () => {
    const scripts = directives(servedPagePolicy({ frameScriptSha256: HASH, readsFrom: [] })).get('script-src');
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  it('names an origin the page reads from where it connects, and nowhere else', () => {
    const policy = directives(
      servedPagePolicy({ frameScriptSha256: HASH, readsFrom: ['https://updates.openheaders.io'] }),
    );
    expect(policy.get('connect-src')).toEqual(["'self'", 'https://updates.openheaders.io']);
    for (const [name, words] of policy) {
      if (name !== 'connect-src') expect(words, name).not.toContain('https://updates.openheaders.io');
    }
  });

  it.each([
    ['empty', ''],
    ['a hash in hex', createHash('sha256').update(FRAME_SCRIPT).digest('hex')],
    ['a hash of another length', createHash('sha1').update(FRAME_SCRIPT).digest('base64')],
    ['the hash with its prefix', `sha256-${HASH}`],
    ['a hash that goes on into a word of its own', `${HASH}' 'unsafe-inline`],
    ['a hash that goes on into a directive of its own', `${HASH}'; script-src *`],
  ])('refuses %s as the frame script’s hash', (_what, frameScriptSha256) => {
    expect(() => servedPagePolicy({ frameScriptSha256, readsFrom: [] })).toThrow(/SHA-256 in base64/);
  });

  it.each([
    ['every origin', '*'],
    ['a scheme alone', 'https:'],
    ['plain HTTP', 'http://updates.openheaders.io'],
    ['an origin with a path', 'https://updates.openheaders.io/versions'],
    ['an origin that goes on into a second one', 'https://updates.openheaders.io https://openheaders.io'],
    ['an origin that goes on into a directive of its own', 'https://updates.openheaders.io; img-src *'],
    ['a wildcard host', 'https://*.openheaders.io'],
  ])('refuses %s as an origin the page reads from', (_what, origin) => {
    expect(() => servedPagePolicy({ frameScriptSha256: HASH, readsFrom: [origin] })).toThrow(/https:\/\/host/);
  });

  it('is one line a header can carry', () => {
    const policy = servedPagePolicy({ frameScriptSha256: HASH, readsFrom: ['https://updates.openheaders.io:8443'] });
    expect(policy).toMatch(/^[\x20-\x7e]+$/);
  });
});

describe('scriptSandboxInlineScript', () => {
  it('is the text between the document’s script tags, so a hash of it names the frame', () => {
    const script = 'const closing = "</script>";\r\nconst lines = `one\rtwo\nthree`;';
    const document = scriptSandboxDocument(script);
    const from = document.indexOf('<script>') + '<script>'.length;
    const carried = document.slice(from, document.lastIndexOf('</script>'));
    expect(carried).toBe(scriptSandboxInlineScript(script));
  });

  it('leaves a script with nothing to escape as it is', () => {
    expect(scriptSandboxInlineScript(FRAME_SCRIPT)).toBe(FRAME_SCRIPT);
  });

  it('never carries the closing tag, in any case of its letters', () => {
    expect(scriptSandboxInlineScript('"</script>" + "</SCRIPT>" + "</ScRiPt >"')).not.toMatch(/<\/script/i);
  });

  it('writes every line ending as the line feed a browser reads it as', () => {
    expect(scriptSandboxInlineScript('a\r\nb\rc\nd')).toBe('a\nb\nc\nd');
  });
});
