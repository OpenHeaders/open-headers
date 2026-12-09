/**
 * A step's path on the workflow graph: the step, every step it waits on
 * however far up, every step that waits on it however far down, and the
 * lines among them. A step that only shares a child with it is on no
 * path of its. The graph keeps the path of the step under the pointer
 * at full strength and fades the rest.
 *
 * Pure — the layout already knows each step's ancestors.
 */

import type { GraphNode } from './graph-layout';

/** What is off the path is drawn this faint. */
export const FADED_OPACITY = 0.32;
/** A fade, in or out. */
export const FADE_TRANSITION = 'opacity 260ms ease';
/**
 * The path stays this long after the pointer leaves its step, so a move
 * from one step to the next changes the graph once, not twice.
 */
export const PATH_LINGER_MS = 180;

export interface GraphPath {
  /** The steps on the path, its own step among them. */
  steps: ReadonlySet<string>;
  /** Whether the line from one step into another lies on the path. */
  holdsLine: (from: string, to: string) => boolean;
}

/** The path of `stepId` — `null` where the graph holds no such step. */
export function graphPathOf(nodes: readonly GraphNode[], stepId: string): GraphPath | null {
  const own = nodes.find((node) => node.step.id === stepId);
  if (own === undefined) return null;
  const upstream = new Set([stepId, ...own.reachable]);
  const downstream = new Set([
    stepId,
    ...nodes.filter((node) => node.reachable.has(stepId)).map((node) => node.step.id),
  ]);
  return {
    steps: new Set([...upstream, ...downstream]),
    // A line from a step above it straight to one below it passes it by.
    holdsLine: (from, to) => (upstream.has(from) && upstream.has(to)) || (downstream.has(from) && downstream.has(to)),
  };
}
