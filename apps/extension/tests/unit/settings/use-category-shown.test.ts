// @vitest-environment jsdom
/**
 * useCategoryShown — whether a Settings page is there, asked of the
 * page's own category, for a surface outside Settings that links to it.
 *
 * Pins:
 *   - a category nobody registered is not there;
 *   - a category with no `when` is there;
 *   - a category whose `when` denies is not there, a teaser or not;
 *   - the answer is the `when`'s, asked with the signals the nav reads.
 */

import { registerCategory } from '@openheaders/ui/workbench/settings/registry';
import { useCategoryShown } from '@openheaders/ui/workbench/settings/use-category-shown';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSpeaks } = vi.hoisted(() => ({ mockSpeaks: vi.fn(() => false) }));

vi.mock('@openheaders/ui/shared/permissions/useServerSpeaksFor', () => ({
  useServerSpeaksFor: () => mockSpeaks(),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => 'ws-active',
}));

const shown = (id: string): boolean => renderHook(() => useCategoryShown(id)).result.current;

beforeEach(() => {
  mockSpeaks.mockReset();
  mockSpeaks.mockReturnValue(false);
  registerCategory({ id: 'shown-always', label: 'Always', icon: null, order: 1 });
  registerCategory({
    id: 'shown-where-a-server-speaks',
    label: 'Where a server speaks',
    icon: null,
    order: 2,
    when: ({ serverSpeaksForWorkspace }) => serverSpeaksForWorkspace,
  });
  registerCategory({
    id: 'shown-teased',
    label: 'Teased',
    icon: null,
    order: 3,
    when: () => false,
    teaserWhenUnavailable: 'git',
  });
});

afterEach(cleanup);

describe('useCategoryShown', () => {
  it('a category nobody registered is not there', () => {
    expect(shown('shown-by-nobody')).toBe(false);
  });

  it('a category with no condition is there', () => {
    expect(shown('shown-always')).toBe(true);
  });

  it("the answer is the category's own condition, asked with the signals the nav reads", () => {
    expect(shown('shown-where-a-server-speaks')).toBe(false);
    mockSpeaks.mockReturnValue(true);
    expect(shown('shown-where-a-server-speaks')).toBe(true);
  });

  it('a category kept in the nav as a teaser is not there: the teaser is not the page', () => {
    expect(shown('shown-teased')).toBe(false);
  });
});
