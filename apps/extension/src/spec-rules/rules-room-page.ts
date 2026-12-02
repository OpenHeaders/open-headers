/**
 * The rules' room page — its name, and whether a manifest serves it as
 * a sandboxed page. One fact for the build (the room is built only for
 * a browser whose manifest names it) and for the page that mounts it
 * (the rules run only where the manifest names it): Chrome and Edge
 * today. A manifest is read as a value of no known shape.
 */

export const RULES_ROOM_PAGE = 'spec-rules.html';

export function manifestNamesRulesRoom(manifest: unknown): boolean {
  if (typeof manifest !== 'object' || manifest === null || !('sandbox' in manifest)) return false;
  const { sandbox } = manifest;
  if (typeof sandbox !== 'object' || sandbox === null || !('pages' in sandbox)) return false;
  return Array.isArray(sandbox.pages) && sandbox.pages.includes(RULES_ROOM_PAGE);
}
