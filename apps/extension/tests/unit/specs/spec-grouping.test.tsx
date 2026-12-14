// @vitest-environment jsdom
/**
 * How a spec's page lists the operations of its paths — by paths until
 * tags are picked, kept by spec for as long as the page lives.
 */

import {
  __resetSpecGroupingsForTests,
  SPEC_GROUPINGS,
  setSpecGrouping,
  useSpecGrouping,
} from '@openheaders/ui/workbench/components/specs/spec-grouping';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  cleanup();
  __resetSpecGroupingsForTests();
});

const groupingOf = (specUid: string) => renderHook(() => useSpecGrouping(specUid));

describe('how a spec’s page lists the operations of its paths', () => {
  it('is by paths until tags are picked, and follows the pick', () => {
    const { result } = groupingOf('spc00001');
    expect(result.current).toBe('paths');
    act(() => setSpecGrouping('spc00001', 'tags'));
    expect(result.current).toBe('tags');
    act(() => setSpecGrouping('spc00001', 'paths'));
    expect(result.current).toBe('paths');
  });

  it('is kept by spec: a page come back to lists the way it did, another spec’s its own', () => {
    const first = groupingOf('spc00001');
    act(() => setSpecGrouping('spc00001', 'tags'));
    first.unmount();
    expect(groupingOf('spc00001').result.current).toBe('tags');
    expect(groupingOf('spc00002').result.current).toBe('paths');
  });

  it('is one of two, paths first', () => {
    expect(SPEC_GROUPINGS).toEqual(['paths', 'tags']);
  });
});
