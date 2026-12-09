/**
 * Write the rules engine as one file for Node (`./node-engine.mjs`
 * holds the rule), for a host that loads it.
 *
 *   node build/write-node-engine.mjs
 *
 * It is no part of the unit's own build: a host with a page takes the
 * engine from the unit's sources, and its build runs nothing of this.
 */

import { statSync } from 'node:fs';
import { join } from 'node:path';
import { buildNodeEngine, NODE_ENGINE_FILE, NODE_ENGINE_FOLDER } from './node-engine.mjs';

await buildNodeEngine(NODE_ENGINE_FOLDER);
const { size } = statSync(join(NODE_ENGINE_FOLDER, NODE_ENGINE_FILE));
console.log(`write-node-engine: wrote the rules engine for Node (${size} bytes)`);
