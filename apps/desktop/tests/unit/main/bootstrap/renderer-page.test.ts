/**
 * A renderer page as a window holds it: the address its navigation
 * rule compares to is the very page it loads — the bundle's file on a
 * built app, the dev server's page while one runs.
 */

import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isOwnPage } from '@/main/bootstrap/navigation-rule';
import { type PageLoader, rendererPage } from '@/main/bootstrap/renderer-page';

function loader(): PageLoader & { loaded: string[] } {
  const loaded: string[] = [];
  return {
    loaded,
    loadURL: async (url) => {
      loaded.push(`url ${url}`);
    },
    loadFile: async (file) => {
      loaded.push(`file ${file}`);
    },
  };
}

describe('rendererPage', () => {
  const FILE = '/Applications/Open Headers.app/Contents/Resources/app.asar/out/renderer/index.html';

  it("loads the bundle's file and names its file address on a built app", async () => {
    const page = rendererPage(FILE, undefined);
    const win = loader();
    await page.load(win);
    expect(win.loaded).toEqual([`file ${FILE}`]);
    expect(page.address).toBe(pathToFileURL(FILE).href);
    expect(page.address).toContain('Open%20Headers.app');
  });

  it("loads and names the dev server's page while one runs", async () => {
    const page = rendererPage(FILE, 'http://localhost:5173/sandbox.html');
    const win = loader();
    await page.load(win);
    expect(win.loaded).toEqual(['url http://localhost:5173/sandbox.html']);
    expect(page.address).toBe('http://localhost:5173/sandbox.html');
  });

  it('treats an empty dev address as none', () => {
    expect(rendererPage(FILE, '').address).toBe(pathToFileURL(FILE).href);
  });

  it('names an address the navigation rule takes for the page, as a window reports it on a reload', () => {
    const page = rendererPage(FILE, undefined);
    expect(isOwnPage(page.address, `file://${FILE.replaceAll(' ', '%20')}`, process.platform)).toBe(true);
    expect(isOwnPage(page.address, `file://${FILE}`, process.platform)).toBe(true);
  });
});
