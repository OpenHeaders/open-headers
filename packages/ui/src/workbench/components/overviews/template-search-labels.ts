/**
 * What a content hit calls the place it matched in a template: the
 * template's own two places by the names its editor and its "Save as
 * template" dialog give them, a field of the actions it carries by the
 * rule editor's label for it (`rule-search-labels`).
 */

import type { MessageKey } from '@openheaders/i18n';
import { ruleFieldLabelKey } from './rule-search-labels';
import { TEMPLATE_CONDITIONS, TEMPLATE_DESCRIPTION } from './template-search-docs';

/** The label for a place of a template for this type of rule; null for a place it has none for. */
export function templateFieldLabelKey(ruleType: string, field: string): MessageKey | null {
  if (field === TEMPLATE_DESCRIPTION) return 'workbench.save.template.descriptionLabel';
  if (field === TEMPLATE_CONDITIONS) return 'workbench.templateEditor.conditionsTitle';
  return ruleFieldLabelKey(ruleType, field);
}
