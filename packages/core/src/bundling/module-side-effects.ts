/**
 * Which modules a bundler may leave out when nothing of theirs is used.
 *
 * A bundler keeps a module's top-level code unless it is told the module
 * has none that matters. The collection import's compile check
 * (`../import/postman/compile-check.ts`) and the parser it asks say
 * nothing either way, and other modules reach the import folder for its
 * reports and its spec reader: left alone, every bundle that does so
 * carries the parser whole, the ones that never translate a script
 * included. An app's build config hands `moduleHasSideEffects` to its
 * bundler (`treeshake.moduleSideEffects`).
 */

/** The compile check: the core's own module and the parser. Their top-level code builds values of their own alone. */
const COMPILE_CHECK = ['/node_modules/acorn/', '/import/postman/compile-check.ts'];

/** Whether a bundler's module id is one of the compile check's, for a build that gives them a chunk of their own. */
export function isCompileCheckModule(id: string): boolean {
  const path = id.replaceAll('\\', '/');
  return COMPILE_CHECK.some((part) => path.includes(part));
}

export function moduleHasSideEffects(id: string): boolean {
  return !isCompileCheckModule(id);
}
