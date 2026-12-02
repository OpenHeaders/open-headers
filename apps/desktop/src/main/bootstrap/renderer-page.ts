/**
 * A page of the app's renderer bundle as a window holds it — one fact
 * for how the window loads the page and for the address the window's
 * navigation rule compares to (`navigation-rule.ts`): the dev server's
 * page while one runs, the bundle's own file otherwise.
 */

import { pathToFileURL } from 'node:url';

/** The two ways a window loads a page. */
export interface PageLoader {
  loadURL(url: string): Promise<void>;
  loadFile(file: string): Promise<void>;
}

export interface RendererPage {
  /** The page's address, as the window's navigation rule knows it. */
  address: string;
  /** Loads the page into a window. */
  load(win: PageLoader): Promise<void>;
}

/**
 * The page at `file` in the bundle, or at `devAddress` where a dev
 * server serves it.
 */
export function rendererPage(file: string, devAddress: string | undefined): RendererPage {
  if (devAddress) return { address: devAddress, load: (win) => win.loadURL(devAddress) };
  return { address: pathToFileURL(file).href, load: (win) => win.loadFile(file) };
}
