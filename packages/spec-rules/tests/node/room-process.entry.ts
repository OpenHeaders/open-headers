/**
 * The room as a host's entry mounts it, for the suite's real processes:
 * the engine's file is named on the command line, the ask comes on the
 * input and the result goes on the output.
 */

import { answerOneAsk } from '../../src/node/rules-process-room';

const [engine = ''] = process.argv.slice(2);

await answerOneAsk(() => import(/* @vite-ignore */ engine), process.stdin, process.stdout);
