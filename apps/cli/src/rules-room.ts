/**
 * `oh` as the rules' room — the second process a check of a spec's text
 * runs in (the rules unit's `node/rules-process-room`): the one ask on
 * its input, the one result on its output, and nothing of the command
 * line's own. The entry answers the word before its boots, so the room
 * reads no config, counts no session and asks no feed.
 *
 * The engine is the one file each build holds (the unit's `node-engine`
 * door), built before the bundle by the manifest's `build:rules-engine`.
 * No suite imports this module: a suite's run has no engine file, and
 * the room's proof is each pack script's own run of the word in the
 * artifact (`scripts/rules-room-probe.mjs`).
 */

import { answerOneAsk } from '@openheaders/spec-rules/node/rules-process-room';

export async function answerAsRulesRoom(): Promise<void> {
  await answerOneAsk(() => import('@openheaders/spec-rules/node-engine'), process.stdin, process.stdout);
}
