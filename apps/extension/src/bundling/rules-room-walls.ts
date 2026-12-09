/**
 * The two walls of the rules' room, said of a module's path — what the
 * build checks so the room and the rest of the extension never share a
 * file.
 *
 * Outward: the rules engine builds code as it loads, so no page of the
 * extension but the room may hold it. Every way to the engine goes
 * through the rules unit's `engine/` and `realm/` folders, and its
 * packages live under one scope; a module of either in the extension's
 * own build fails that build.
 *
 * Inward: the room holds nothing but the rules. Its build may hold its
 * own entry, the rules unit and what that unit installs, and the
 * bundler's own helpers; any other module of the app in it fails the
 * room's build.
 */

const RULES_UNIT = '/packages/spec-rules/src/';
const ENGINE_FOLDERS = [`${RULES_UNIT}engine/`, `${RULES_UNIT}realm/`];
const ENGINE_PACKAGES = '/node_modules/@stoplight/';
const ROOM_ENTRY = '/apps/extension/src/spec-rules/room.ts';
const ROOM_PAGE = '/apps/extension/spec-rules.html';
const BUNDLER_HELPERS = ['\0', 'vite/', '__vite-browser-external'];

function withForwardSlashes(moduleId: string): string {
  return moduleId.replaceAll('\\', '/');
}

/** Whether a module is the rules engine or a way to it. */
export function holdsRulesEngine(moduleId: string): boolean {
  const id = withForwardSlashes(moduleId);
  return id.includes(ENGINE_PACKAGES) || ENGINE_FOLDERS.some((folder) => id.includes(folder));
}

/**
 * Whether a module is the bundler's own helper, not a file: a virtual
 * id, or the empty stand-in it gives a package that asks for a Node
 * built-in.
 */
export function isBundlerHelper(moduleId: string): boolean {
  return BUNDLER_HELPERS.some((prefix) => moduleId.startsWith(prefix));
}

/** Whether a module may be part of the room's own build. */
export function belongsInRulesRoom(moduleId: string): boolean {
  if (isBundlerHelper(moduleId)) return true;
  const id = withForwardSlashes(moduleId).split('?')[0];
  return id.includes('/node_modules/') || id.includes(RULES_UNIT) || id.endsWith(ROOM_ENTRY) || id.endsWith(ROOM_PAGE);
}
