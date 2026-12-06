/**
 * The part of a spec a place in its text is in — what the caret is on,
 * read off the outline of the same text and never stored.
 *
 * A part whose span holds the place wins, the innermost one. Where no
 * span holds it — between two parts, or in a format whose parts say
 * where they start and not where they end — the nearest part above
 * does. A place above every part is in none: it is in the document's
 * head.
 *
 * A block's span ends where the next line starts, which is where the
 * part or the group after it starts: the place a part starts at is in
 * that part, not in the one that ends there.
 */

import type { SpecOutlineNode } from './spec-outline';

export interface SpecOutlinePart {
  node: SpecOutlineNode;
  /** The outline keys from the part's outermost group down to the part itself. */
  chain: string[];
}

/** A node met on the walk, with the way back up — the chain is written out for the answer alone. */
interface Visit {
  node: SpecOutlineNode;
  parent: Visit | null;
  depth: number;
}

interface Candidate {
  visit: Visit;
  holds: boolean;
  offset: number;
}

/** Whether `next` is the better answer: a span that holds the place, then the later start, then the inner part. */
function isCloser(next: Candidate, held: Candidate): boolean {
  if (next.holds !== held.holds) return next.holds;
  if (next.offset !== held.offset) return next.offset > held.offset;
  return next.visit.depth > held.visit.depth;
}

export function specOutlinePartAt(groups: readonly SpecOutlineNode[] | null, offset: number): SpecOutlinePart | null {
  let best: Candidate | null = null;
  const pending: Visit[] = (groups ?? []).map((node) => ({ node, parent: null, depth: 0 }));
  for (let visit = pending.pop(); visit !== undefined; visit = pending.pop()) {
    const { node } = visit;
    if (node.offset !== null && node.offset <= offset) {
      const holds = node.offset === offset || (node.end !== undefined && offset <= node.end);
      const candidate: Candidate = { visit, holds, offset: node.offset };
      if (best === null || isCloser(candidate, best)) best = candidate;
    }
    for (const child of node.children) pending.push({ node: child, parent: visit, depth: visit.depth + 1 });
  }
  if (best === null) return null;
  const chain: string[] = [];
  for (let visit: Visit | null = best.visit; visit !== null; visit = visit.parent) chain.unshift(visit.node.key);
  return { node: best.visit.node, chain };
}
