/**
 * The template overview's list, as data: what a template collection or
 * a template folder holds at its own level, every template inside it at
 * any depth with its description, and the rule types those templates
 * are of.
 *
 * Built in ONE walk of the container's tree, once per change of the
 * tree or of a template. A template's name and description are
 * lower-cased here, so a keystroke in the search costs one `includes` a
 * template and no allocation.
 *
 * A template has no state — nothing in it is on, off, a draft or
 * paused — so the model carries none.
 *
 * What a template HOLDS past its description's first line is not in the
 * model: the search reads it off the UI thread (`use-content-search`)
 * and the list places what comes back ({@link contentMatches}).
 */

import type { RuleType, TemplateNode, TreeNode } from '@openheaders/core/types';
import type { SearchFirstHit } from '@openheaders/ui/shared/search';

export interface OverviewTemplate {
  uid: string;
  name: string;
  ruleType: RuleType;
  /** The icon its author picked — the sidebar's mark for it. */
  icon: string;
  /** What its author wrote about it, its first line; empty where they wrote none. */
  description: string;
  /** The folders between the container and the template, outermost first; none at the container's own level. */
  folders: readonly string[];
  /** Name and description, lower-cased — what the search reads. */
  haystack: string;
}

export interface OverviewTemplateFolder {
  uid: string;
  name: string;
  /** Templates inside it, at any depth. */
  templateCount: number;
}

export type TemplateOverviewRow =
  | { kind: 'folder'; folder: OverviewTemplateFolder }
  | { kind: 'template'; template: OverviewTemplate }
  /** A template the search found by what it holds, with where. */
  | { kind: 'hit'; template: OverviewTemplate; hit: SearchFirstHit };

export interface TemplateOverviewModel {
  /** The container's own level, in the tree's order. */
  level: readonly TemplateOverviewRow[];
  /** Every template inside, at any depth, in the tree's order. */
  templates: readonly OverviewTemplate[];
  /** Folders inside, at any depth. */
  folderCount: number;
  /** The rule types the templates are of, each with how many — in the order asked for, a type it leaves out after them. */
  types: readonly { type: RuleType; count: number }[];
}

export interface TemplateOverviewFacts {
  /** A template's description as written; empty while the template list has not caught up with the tree. */
  descriptionOf: (uid: string) => string;
  /** The order the types are listed in — the create menus'. */
  typeOrder: readonly RuleType[];
}

/** A description's first line — the line a row has room for, and the hint the rule editor's Templates menu shows. */
function firstLine(description: string): string {
  const end = description.indexOf('\n');
  return (end === -1 ? description : description.slice(0, end)).trim();
}

export function buildTemplateOverviewModel(
  nodes: readonly TreeNode[],
  facts: TemplateOverviewFacts,
): TemplateOverviewModel {
  const templates: OverviewTemplate[] = [];
  const typeCounts = new Map<RuleType, number>();
  let folderCount = 0;

  const collect = (node: TemplateNode, folders: readonly string[]): OverviewTemplate => {
    const description = firstLine(facts.descriptionOf(node.uid));
    const template: OverviewTemplate = {
      uid: node.uid,
      name: node.name,
      ruleType: node.ruleType,
      icon: node.icon,
      description,
      folders,
      haystack: `${node.name}\n${description}`.toLowerCase(),
    };
    templates.push(template);
    typeCounts.set(node.ruleType, (typeCounts.get(node.ruleType) ?? 0) + 1);
    return template;
  };

  const walk = (children: readonly TreeNode[], folders: readonly string[]): void => {
    for (const node of children) {
      if (node.type === 'folder') {
        folderCount += 1;
        walk(node.children, [...folders, node.name]);
      } else if (node.type === 'template') {
        collect(node, folders);
      }
    }
  };

  const level: TemplateOverviewRow[] = [];
  for (const node of nodes) {
    if (node.type === 'folder') {
      folderCount += 1;
      const before = templates.length;
      walk(node.children, [node.name]);
      level.push({
        kind: 'folder',
        folder: { uid: node.uid, name: node.name, templateCount: templates.length - before },
      });
    } else if (node.type === 'template') {
      level.push({ kind: 'template', template: collect(node, []) });
    }
  }

  const listed = facts.typeOrder.filter((type) => typeCounts.has(type));
  const unlisted = [...typeCounts.keys()].filter((type) => !facts.typeOrder.includes(type)).sort();
  const types = [...listed, ...unlisted].map((type) => ({ type, count: typeCounts.get(type) ?? 0 }));

  return { level, templates, folderCount, types };
}

/** The templates a search and a set of types leave, in the tree's order; an empty set leaves every type. */
export function matchingTemplates(
  templates: readonly OverviewTemplate[],
  query: string,
  types: ReadonlySet<RuleType>,
): OverviewTemplate[] {
  const needle = query.trim().toLowerCase();
  const out: OverviewTemplate[] = [];
  for (const template of templates) {
    if (types.size > 0 && !types.has(template.ruleType)) continue;
    if (needle !== '' && !template.haystack.includes(needle)) continue;
    out.push(template);
  }
  return out;
}

/**
 * The templates a search found by what they hold alone, in the tree's
 * order — the rows that stand after {@link matchingTemplates}'. A
 * template its name or its description's first line already answers for
 * is not among them: it keeps its description.
 */
export function contentMatches(
  templates: readonly OverviewTemplate[],
  query: string,
  types: ReadonlySet<RuleType>,
  hits: ReadonlyMap<string, SearchFirstHit>,
): TemplateOverviewRow[] {
  const out: TemplateOverviewRow[] = [];
  if (hits.size === 0) return out;
  const needle = query.trim().toLowerCase();
  for (const template of templates) {
    const hit = hits.get(template.uid);
    if (hit === undefined) continue;
    if (types.size > 0 && !types.has(template.ruleType)) continue;
    if (template.haystack.includes(needle)) continue;
    out.push({ kind: 'hit', template, hit });
  }
  return out;
}
