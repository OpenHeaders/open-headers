/**
 * useCategoryShown — whether a Settings page is there on this host right
 * now: its category is registered and its `when` does not deny it. For a
 * surface outside Settings that links to a page, so the link is drawn
 * exactly where the page is. A category that stays in the nav as a teaser
 * where its `when` denies it reads `false`: the teaser is not the page.
 */

import { getCategory } from './registry';
import { useCategoryVisibility } from './use-category-visibility';

export function useCategoryShown(categoryId: string): boolean {
  const visibility = useCategoryVisibility();
  const category = getCategory(categoryId);
  return category !== undefined && category.when?.(visibility) !== false;
}
