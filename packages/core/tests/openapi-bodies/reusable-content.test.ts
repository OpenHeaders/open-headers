/**
 * A content type of an OpenAPI document kept as a reusable part, by the
 * version its text declares: from 3.2 on a document keeps one under a
 * section of its own, and what a holder writes under a content type may
 * be a reference to it. Before 3.2 what stands under a content type is
 * read as it is written.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_BODY_RULE,
  OPENAPI_REUSABLE_CONTENT_SECTION,
  openApiBodyRule,
  openApiContentReference,
} from '../../src/openapi-bodies';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule32 = openApiBodyRule(v(3, 2));
const rule31 = openApiBodyRule(v(3, 1));

const NAMED = { $ref: '#/components/mediaTypes/OrderList' };

describe('whether a content type can be kept as a reusable part, by version', () => {
  it('is not so before 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(2, 0)]) {
      expect(openApiBodyRule(version).reusableContent).toBe(false);
    }
  });

  it('is so from 3.2 on, and in a text that declares no version', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      expect(openApiBodyRule(version).reusableContent).toBe(true);
    }
    expect(OPENAPI_NEWEST_BODY_RULE.reusableContent).toBe(true);
    expect(openApiBodyRule(null).reusableContent).toBe(true);
  });

  it('is kept under the section the format names for it', () => {
    expect(OPENAPI_REUSABLE_CONTENT_SECTION).toBe('mediaTypes');
  });
});

describe('the reference a content type is written as', () => {
  it('is what it names the reusable part by, in a 3.2 text', () => {
    expect(openApiContentReference(rule32, NAMED)).toBe('#/components/mediaTypes/OrderList');
    // Whatever stands beside the reference, the content type is the part it names.
    expect(openApiContentReference(rule32, { ...NAMED, schema: { type: 'object' } })).toBe(
      '#/components/mediaTypes/OrderList',
    );
    expect(openApiContentReference(rule32, { $ref: 'shared.yaml#/components/mediaTypes/Order' })).toBe(
      'shared.yaml#/components/mediaTypes/Order',
    );
  });

  it('is none for a content type written where it stands', () => {
    expect(openApiContentReference(rule32, { schema: { $ref: '#/components/schemas/Order' } })).toBeUndefined();
    expect(openApiContentReference(rule32, {})).toBeUndefined();
  });

  it('is none for what is no content type, and for a reference that is no text', () => {
    expect(openApiContentReference(rule32, undefined)).toBeUndefined();
    expect(openApiContentReference(rule32, null)).toBeUndefined();
    expect(openApiContentReference(rule32, '#/components/mediaTypes/OrderList')).toBeUndefined();
    expect(openApiContentReference(rule32, { $ref: 3 })).toBeUndefined();
  });

  it('is none before 3.2: what stands under a content type is read as written', () => {
    expect(openApiContentReference(rule31, NAMED)).toBeUndefined();
  });
});
