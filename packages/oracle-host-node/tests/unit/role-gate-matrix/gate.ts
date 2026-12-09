import type { Rig } from './rig';
import type { Verdict } from './verdict';

/** One row of the matrix: the real gate, asked as the rig's person. */
export type Gate = (rig: Rig) => Promise<Verdict>;
