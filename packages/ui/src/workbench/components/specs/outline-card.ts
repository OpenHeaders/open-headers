/**
 * The card the outline alone gives — a part's name, a declared type,
 * what it holds — for a format whose document no reader reads, and the
 * start every other card is built on.
 */

import type { SpecFormat } from '@openheaders/core/types';
import {
  linksSection,
  type SpecCardBody,
  type SpecCardHeading,
  type SpecCardLink,
  type SpecCardSection,
} from './spec-card-shapes';
import { SPEC_FORMAT_LABELS } from './spec-format-labels';
import type { SpecOutlineNode } from './spec-outline';

export interface OutlineStep {
  node: SpecOutlineNode;
  /** Where the node sits among its group's parts — a list's part is found by it. */
  index: number;
}

/** The outline's nodes down a chain of keys, as far as the outline holds them. */
export function walkOutlineChain(groups: readonly SpecOutlineNode[], chain: readonly string[]): OutlineStep[] {
  const steps: OutlineStep[] = [];
  let level = groups;
  for (const key of chain) {
    const index = level.findIndex((node) => node.key === key);
    if (index < 0) break;
    steps.push({ node: level[index], index });
    level = level[index].children;
  }
  return steps;
}

/** The chain of keys from a group down to the node with this key; empty where the outline holds none. */
export function findOutlineChain(groups: readonly SpecOutlineNode[], key: string): string[] {
  for (const node of groups) {
    if (node.key === key) return [node.key];
    const below = findOutlineChain(node.children, key);
    if (below.length > 0) return [node.key, ...below];
  }
  return [];
}

/** A row of the outline as a link; an operation with no summary reads as its path, as its row does. */
export function partLink(node: SpecOutlineNode, parentLabel: string): SpecCardLink {
  return {
    label: node.method !== undefined && node.label === node.method ? parentLabel : node.label,
    ...(node.offset !== null ? { outlineKey: node.key } : {}),
    ...(node.kind === 'group' ? { group: node.key } : {}),
    ...(node.method !== undefined ? { method: node.method } : {}),
    ...(node.typeText !== undefined ? { detail: node.typeText } : {}),
  };
}

function nodeHeading(node: SpecOutlineNode): SpecCardHeading {
  return node.kind === 'group'
    ? { kind: 'group', outlineKey: node.key, text: node.label }
    : { kind: 'text', text: node.label };
}

/** What a part holds, as links: its parts, or each part that holds parts under its own heading. */
function holdingSections(node: SpecOutlineNode): SpecCardSection[] {
  if (node.children.length === 0) return [];
  if (!node.children.some((child) => child.children.length > 0)) {
    return [
      linksSection(
        null,
        node.children.map((child) => partLink(child, node.label)),
      ),
    ];
  }
  return node.children.map((child) =>
    linksSection(
      nodeHeading(child),
      child.children.map((part) => partLink(part, child.label)),
      child.offset !== null ? child.key : undefined,
    ),
  );
}

export function outlineCard(node: SpecOutlineNode, parentLabel: string): SpecCardBody {
  const chip = node.typeText ?? node.protocol?.toUpperCase();
  return {
    title: partLink(node, parentLabel).label,
    ...(node.kind === 'group' ? { titleGroup: node.key } : {}),
    ...(node.method !== undefined ? { method: node.method } : {}),
    ...(chip !== undefined ? { chip } : {}),
    deprecated: node.deprecated === true,
    sections: holdingSections(node),
  };
}

/** The document's head where no reader reads it: the groups the text holds. */
export function outlineHeadCard(format: SpecFormat, groups: readonly SpecOutlineNode[]): SpecCardBody {
  const links = groups
    .filter((group) => group.offset !== null)
    .map((group) => ({
      ...partLink(group, ''),
      ...(group.children.length > 0 ? { detail: String(group.children.length) } : {}),
    }));
  return {
    title: '',
    chip: SPEC_FORMAT_LABELS[format],
    deprecated: false,
    sections: links.length > 0 ? [linksSection(null, links)] : [],
  };
}
