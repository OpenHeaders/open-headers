/**
 * The script sandbox page — its name, and whether a manifest serves it
 * as a sandboxed page. One fact for the build (the page, and the rooms'
 * worker it carries, are built only for a browser whose manifest names
 * it) and for the pages that mount it (scripts run only where the
 * manifest names it): Chrome and Edge today. A manifest is read as a
 * value of no known shape.
 */

export const SCRIPT_SANDBOX_PAGE = 'sandbox.html';

export function manifestNamesScriptSandbox(manifest: unknown): boolean {
  if (typeof manifest !== 'object' || manifest === null || !('sandbox' in manifest)) return false;
  const { sandbox } = manifest;
  if (typeof sandbox !== 'object' || sandbox === null || !('pages' in sandbox)) return false;
  return Array.isArray(sandbox.pages) && sandbox.pages.includes(SCRIPT_SANDBOX_PAGE);
}
