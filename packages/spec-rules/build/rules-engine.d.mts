/**
 * The rules engine as one file for Node, as a host imports it through
 * the unit's `node-engine` door: the file `./node-engine.mjs` builds,
 * whose doors are the room's own.
 */

export { lintSpecText, rulesFileStanding } from '../src/engine/rules-engine';
