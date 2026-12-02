/**
 * A spec's parts as the symbols Go to symbol lists — derived from the
 * outline of the text, never stored.
 *
 * A group is the sidebar's row, not a name to jump to: its parts are
 * listed in its place. An OpenAPI operation is named by its method and
 * path, with its summary beside it; every other part by its own name.
 * A part the text gives no place for is left out, what it holds kept.
 */

import type { SpecOutlineKind, SpecOutlineNode } from './spec-outline';

export interface SpecSymbol {
  name: string;
  /** Shown beside the name; empty when the part has nothing to add. */
  detail: string;
  kind: Exclude<SpecOutlineKind, 'group'>;
  offset: number;
  /** Just past the part's text; absent when the parser names no end. */
  end?: number;
  children: SpecSymbol[];
}

function symbolsOf(node: SpecOutlineNode, parent: SpecOutlineNode | null): SpecSymbol[] {
  const children = node.children.flatMap((child) => symbolsOf(child, node));
  if (node.kind === 'group' || node.offset === null) return children;
  const byMethod = node.kind === 'operation' && node.method !== undefined && parent?.kind === 'path';
  return [
    {
      name: byMethod ? `${node.method} ${parent.label}` : node.label,
      detail: byMethod ? (node.label === node.method ? '' : node.label) : (node.typeText ?? node.protocol ?? ''),
      kind: node.kind,
      offset: node.offset,
      ...(node.end !== undefined && node.end > node.offset ? { end: node.end } : {}),
      children,
    },
  ];
}

export function specOutlineSymbols(groups: readonly SpecOutlineNode[]): SpecSymbol[] {
  return groups.flatMap((group) => symbolsOf(group, null));
}
