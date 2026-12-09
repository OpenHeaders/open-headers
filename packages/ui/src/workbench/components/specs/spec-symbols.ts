/**
 * A spec's parts as the symbols Go to symbol lists — derived from the
 * outline of the text, never stored.
 *
 * A group is the sidebar's row, not a name to jump to: its parts are
 * listed in its place. An OpenAPI operation is named by its method and
 * its path, or its webhook's name, and stands beside that part, not
 * under it — the list writes a part's holder next to its name, and the
 * path would read twice. Every other part goes by its own name, under
 * the part that holds it. A part the text gives no place for is left
 * out, what it holds kept.
 */

import type { SpecOutlineKind, SpecOutlineNode } from './spec-outline';

/** Whether a part holds operations that are named by their method and its own name. */
function holdsOperations(node: SpecOutlineNode): boolean {
  return node.kind === 'path' || node.kind === 'webhook';
}

export interface SpecSymbol {
  name: string;
  /** What the part adds to its name (a summary, a declared type); empty when nothing. */
  detail: string;
  kind: Exclude<SpecOutlineKind, 'group'>;
  offset: number;
  /** Just past the part's text; absent when the parser names no end. */
  end?: number;
  children: SpecSymbol[];
}

function symbolsOf(node: SpecOutlineNode, parent: SpecOutlineNode | null): SpecSymbol[] {
  const held = node.children.flatMap((child) => symbolsOf(child, node));
  if (node.kind === 'group' || node.offset === null) return held;
  const holder = parent !== null && holdsOperations(parent) ? parent : null;
  const byMethod = node.kind === 'operation' && node.method !== undefined && holder !== null;
  const isOperation = (symbol: SpecSymbol): boolean => symbol.kind === 'operation';
  const children = holdsOperations(node) ? held.filter((symbol) => !isOperation(symbol)) : held;
  const beside = holdsOperations(node) ? held.filter(isOperation) : [];
  return [
    {
      name: byMethod ? `${node.method} ${holder.label}` : node.label,
      detail: byMethod ? (node.label === node.method ? '' : node.label) : (node.typeText ?? node.protocol ?? ''),
      kind: node.kind,
      offset: node.offset,
      ...(node.end !== undefined && node.end > node.offset ? { end: node.end } : {}),
      children,
    },
    ...beside,
  ];
}

export function specOutlineSymbols(groups: readonly SpecOutlineNode[]): SpecSymbol[] {
  return groups.flatMap((group) => symbolsOf(group, null));
}
