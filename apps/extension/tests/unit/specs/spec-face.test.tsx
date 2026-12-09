// @vitest-environment jsdom
/**
 * A spec tab's face — Code until Visual is picked, kept by spec for as
 * long as the page lives, and Code always for a format with no page.
 */

import type { SpecFormat } from '@openheaders/core/types';
import {
  __resetSpecFacesForTests,
  setSpecFace,
  specFormatHasVisual,
  useSpecFace,
} from '@openheaders/ui/workbench/components/specs/spec-face';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  cleanup();
  __resetSpecFacesForTests();
});

const faceOf = (specUid: string, format: SpecFormat) => renderHook(() => useSpecFace(specUid, format));

describe('a spec tab’s face', () => {
  it('is Code until Visual is picked, and follows the pick', () => {
    const { result } = faceOf('spc00001', 'asyncapi');
    expect(result.current).toBe('code');
    act(() => setSpecFace('spc00001', 'visual'));
    expect(result.current).toBe('visual');
    act(() => setSpecFace('spc00001', 'code'));
    expect(result.current).toBe('code');
  });

  it('is kept by spec: a tab opened again shows the face it had, another spec its own', () => {
    const first = faceOf('spc00001', 'asyncapi');
    act(() => setSpecFace('spc00001', 'visual'));
    first.unmount();
    expect(faceOf('spc00001', 'asyncapi').result.current).toBe('visual');
    expect(faceOf('spc00002', 'asyncapi').result.current).toBe('code');
  });

  it('is Code for a format with no page, whatever was picked', () => {
    act(() => setSpecFace('spc00001', 'visual'));
    expect(faceOf('spc00001', 'graphql').result.current).toBe('code');
  });

  it('has a page for OpenAPI and for AsyncAPI, and for no other format', () => {
    const formats: SpecFormat[] = ['openapi-3.0', 'openapi-3.1', 'asyncapi', 'protobuf', 'graphql'];
    expect(formats.filter(specFormatHasVisual)).toEqual(['openapi-3.0', 'openapi-3.1', 'asyncapi']);
  });
});
