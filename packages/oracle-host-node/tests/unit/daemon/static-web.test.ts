/**
 * Static web serving (Phase 4a) — exercised against a real bound socket
 * over a staged mini-bundle: index at `/`, SPA fallback on
 * extension-less paths, immutable caching under `/assets/`, asset-miss
 * 404s (never HTML under a `.js` URL), traversal/dotfile refusal, the
 * GET/HEAD method gate, and the bundle's page policy on every file
 * served.
 */

import * as fs from 'node:fs';
import { createServer, request as httpRequest, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { SERVED_PAGE_POLICY_FILE } from '@openheaders/core/scripts/page-policy';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStaticWebHandler } from '../../../src/daemon/static-web';

let rootDir: string;
let baseUrl: string;
let server: Server;

beforeAll(async () => {
  rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oh-static-web-'));
  fs.writeFileSync(path.join(rootDir, 'index.html'), '<!doctype html><title>Open Headers</title>');
  fs.writeFileSync(path.join(rootDir, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  fs.writeFileSync(path.join(rootDir, 'manifest.webmanifest'), '{"name":"Open Headers"}');
  fs.writeFileSync(path.join(rootDir, 'sw.js'), 'self.addEventListener("fetch", function () {});');
  fs.mkdirSync(path.join(rootDir, 'assets'));
  fs.writeFileSync(path.join(rootDir, 'assets', 'index-abc123.js'), 'console.log("openheaders.io");');
  fs.writeFileSync(path.join(rootDir, '.secret'), 'never served');
  const handler = createStaticWebHandler({ rootDir });
  server = createServer((req, res) => {
    if (handler(req, res)) return;
    res.statusCode = 400;
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(rootDir, { recursive: true, force: true });
});

describe('createStaticWebHandler', () => {
  it('serves index.html at / with revalidation caching', async () => {
    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await res.text()).toContain('Open Headers');
  });

  it('falls back to index.html on extension-less client routes', async () => {
    const res = await fetch(`${baseUrl}/workbench/rules`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await res.text()).toContain('Open Headers');
  });

  it('serves hashed assets immutable with the right MIME', async () => {
    const res = await fetch(`${baseUrl}/assets/index-abc123.js`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await res.text()).toContain('openheaders.io');
  });

  it('serves root-level assets with revalidation caching', async () => {
    const res = await fetch(`${baseUrl}/favicon.svg`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/svg+xml');
    expect(res.headers.get('cache-control')).toBe('no-cache');
  });

  it('serves the PWA manifest and service worker revalidating (a stale sw.js would pin old caches)', async () => {
    const manifest = await fetch(`${baseUrl}/manifest.webmanifest`);
    expect(manifest.status).toBe(200);
    expect(manifest.headers.get('content-type')).toBe('application/manifest+json');
    expect(manifest.headers.get('cache-control')).toBe('no-cache');
    const sw = await fetch(`${baseUrl}/sw.js`);
    expect(sw.status).toBe(200);
    expect(sw.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(sw.headers.get('cache-control')).toBe('no-cache');
  });

  it('404s an asset miss instead of falling back to HTML', async () => {
    const res = await fetch(`${baseUrl}/assets/index-stalehash.js`);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  });

  it('refuses traversal and dotfile paths without touching the filesystem', async () => {
    // fetch normalizes dot segments client-side, so drive node:http with
    // the raw paths — the server must reject them itself.
    function statusForRawPath(rawPath: string): Promise<number> {
      // Options form: a URL-string request would re-normalize the path.
      const { hostname, port } = new URL(baseUrl);
      return new Promise((resolve, reject) => {
        const req = httpRequest({ hostname, port, path: rawPath }, (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        });
        req.on('error', reject);
        req.end();
      });
    }
    expect(await statusForRawPath('/assets/%2e%2e/index.html')).toBe(404);
    expect(await statusForRawPath('/..%2f..%2fetc%2fpasswd')).toBe(404);
    expect(await statusForRawPath('/.secret')).toBe(404);
    expect(await statusForRawPath('/%00.js')).toBe(404);
  });

  it('answers HEAD with headers only and refuses other methods', async () => {
    const head = await fetch(`${baseUrl}/assets/index-abc123.js`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(Number(head.headers.get('content-length'))).toBeGreaterThan(0);
    expect(await head.text()).toBe('');
    const post = await fetch(`${baseUrl}/`, { method: 'POST' });
    expect(post.status).toBe(405);
    expect(post.headers.get('allow')).toBe('GET, HEAD');
  });

  describe('the bundle’s page policy', () => {
    const POLICY = "default-src 'none'; script-src 'self' 'sha256-of-the-frame' 'wasm-unsafe-eval'";
    // The document, a client-side route, a hashed script, the service
    // worker (a worker takes the policy of its own response) and a picture.
    const SERVED = ['/', '/workbench/rules', '/assets/index-abc123.js', '/sw.js', '/favicon.svg'];

    async function policyOf(urlPath: string, method = 'GET'): Promise<string | null> {
      const res = await fetch(`${baseUrl}${urlPath}`, { method });
      await res.arrayBuffer();
      return res.headers.get('content-security-policy');
    }

    it('rides no response of a bundle that holds none', async () => {
      for (const urlPath of SERVED) expect(await policyOf(urlPath), urlPath).toBeNull();
    });

    it('rides every file served of a bundle that holds one, and is picked up without a restart', async () => {
      const policyFile = path.join(rootDir, SERVED_PAGE_POLICY_FILE);
      fs.writeFileSync(policyFile, POLICY);
      try {
        for (const urlPath of SERVED) expect(await policyOf(urlPath), urlPath).toBe(POLICY);
        expect(await policyOf('/', 'HEAD')).toBe(POLICY);
        expect(await policyOf('/assets/index-stalehash.js')).toBeNull();
      } finally {
        fs.rmSync(policyFile);
      }
      expect(await policyOf('/')).toBeNull();
    });
  });
});
