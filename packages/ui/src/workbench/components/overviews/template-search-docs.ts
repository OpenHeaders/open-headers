/**
 * Template → search document: what a template HOLDS, as the flat text
 * the template Overview's search reads off the UI thread
 * (`use-content-search`).
 *
 * A template's content is its description whole, the actions it carries
 * — read as a rule's are, under the same field names
 * (`formActionSections`) — and the conditions it carries, on one line as
 * the rule list writes a match. Only what it carries: its two "Include"
 * switches say whether its actions and its conditions are part of it.
 * Its name is not here, and a match in its description's first line is
 * the list's to answer, on the keystroke.
 *
 * A section is named after the place its text lives in the template
 * editor, in the editor's order. The template array is re-made whole on
 * every change, so a document is versioned by what it says
 * (`SearchDocInput.version`).
 */

import type { RuleCondition, Template } from '@openheaders/core/types';
import type { SearchDocCore, SearchDocInput, SearchDocSection } from '@openheaders/ui/shared/search';
import { formActionSections } from './rule-search-docs';

export const TEMPLATE_SEARCH_SOURCE = 'template';

export interface TemplateSearchDoc extends SearchDocCore {
  source: typeof TEMPLATE_SEARCH_SOURCE;
}

/** The two places of a template's own; every other section is a field of the actions it carries. */
export const TEMPLATE_DESCRIPTION = 'description';
export const TEMPLATE_CONDITIONS = 'conditions';

/** A template's content as sections; `matchOf` writes conditions as the rule list writes a match. */
export function templateSections(
  template: Template,
  matchOf: (conditions: readonly RuleCondition[]) => string,
): SearchDocSection[] {
  const sections: SearchDocSection[] = [];
  if (template.description) sections.push({ name: TEMPLATE_DESCRIPTION, text: template.description });
  if (template.includes.formValues) {
    for (const section of formActionSections(template.ruleType, template.formValues)) sections.push(section);
  }
  if (template.includes.conditions) {
    const match = matchOf(template.conditions);
    if (match) sections.push({ name: TEMPLATE_CONDITIONS, text: match });
  }
  return sections;
}

/**
 * The documents of `listed`, in its order — the order the worker scans
 * them in. A template the template list has not caught up with is a
 * document of no sections.
 */
export function templateDocInputs(
  listed: ReadonlyArray<{ uid: string }>,
  templateOf: (uid: string) => Template | undefined,
  matchOf: (conditions: readonly RuleCondition[]) => string,
): SearchDocInput<TemplateSearchDoc>[] {
  return listed.map(({ uid }) => {
    const template = templateOf(uid);
    const sections = template === undefined ? [] : templateSections(template, matchOf);
    const doc: TemplateSearchDoc = { docId: uid, source: TEMPLATE_SEARCH_SOURCE, sections };
    const version: string[] = [];
    for (const section of sections) version.push(section.name, section.text);
    return { docId: uid, source: TEMPLATE_SEARCH_SOURCE, version, build: () => doc };
  });
}
