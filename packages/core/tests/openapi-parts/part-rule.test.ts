/**
 * Where an OpenAPI document keeps its reusable parts, by the version
 * its text declares: every 3.x text under `components`, each kind by
 * its own name; a 2.0 text four kinds, each in a section of its root.
 * A text that declares no version is read by the newest rule.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_PART_RULE,
  OPENAPI_PART_RULES,
  openApiPartRule,
  openApiPartSection,
  openApiPartsPlace,
} from '../../src/openapi-parts';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

describe('where a document keeps its reusable parts, by version', () => {
  it('is under `components` from 3.0 on, each kind by its own name', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(3, 2), v(4, 0)]) {
      const rule = openApiPartRule(version);
      expect(rule.atRoot).toBe(false);
      expect(openApiPartSection(rule, 'schemas')).toEqual(['components', 'schemas']);
      expect(openApiPartSection(rule, 'securitySchemes')).toEqual(['components', 'securitySchemes']);
      expect(openApiPartSection(rule, 'requestBodies')).toEqual(['components', 'requestBodies']);
    }
  });

  it('is in four sections of the root before 3.0', () => {
    const rule = openApiPartRule(v(2, 0));
    expect(rule.atRoot).toBe(true);
    expect(openApiPartSection(rule, 'schemas')).toEqual(['definitions']);
    expect(openApiPartSection(rule, 'parameters')).toEqual(['parameters']);
    expect(openApiPartSection(rule, 'responses')).toEqual(['responses']);
    expect(openApiPartSection(rule, 'securitySchemes')).toEqual(['securityDefinitions']);
  });

  it('keeps no other kind before 3.0', () => {
    const rule = openApiPartRule(v(2, 0));
    for (const kind of ['examples', 'requestBodies', 'headers', 'links', 'callbacks', 'pathItems', 'mediaTypes']) {
      expect(openApiPartSection(rule, kind)).toBeNull();
    }
    expect(openApiPartSection(rule, 'toString')).toBeNull();
  });

  it('reads a text that declares no version by the newest rule', () => {
    expect(openApiPartRule(null)).toBe(OPENAPI_NEWEST_PART_RULE);
  });
});

describe('the reusable parts a place is written among', () => {
  it('is a kind under `components` from 3.0 on, two names down', () => {
    const rule = openApiPartRule(v(3, 1));
    expect(openApiPartsPlace(rule, ['components', 'schemas', 'Note'])).toEqual({ kind: 'schemas', names: 2 });
    expect(openApiPartsPlace(rule, ['components', 'parameters'])).toEqual({ kind: 'parameters', names: 2 });
    expect(openApiPartsPlace(rule, ['components'])).toBeNull();
    expect(openApiPartsPlace(rule, ['definitions', 'Note'])).toBeNull();
    expect(openApiPartsPlace(rule, [])).toBeNull();
  });

  it('is the kind a section of the root keeps before 3.0, one name down', () => {
    const rule = openApiPartRule(v(2, 0));
    expect(openApiPartsPlace(rule, ['definitions', 'Note', 'properties'])).toEqual({ kind: 'schemas', names: 1 });
    expect(openApiPartsPlace(rule, ['parameters', 'traceId'])).toEqual({ kind: 'parameters', names: 1 });
    expect(openApiPartsPlace(rule, ['responses'])).toEqual({ kind: 'responses', names: 1 });
    expect(openApiPartsPlace(rule, ['securityDefinitions', 'oauth'])).toEqual({ kind: 'securitySchemes', names: 1 });
    expect(openApiPartsPlace(rule, ['components', 'schemas', 'Note'])).toBeNull();
    expect(openApiPartsPlace(rule, ['toString'])).toBeNull();
  });

  it('agrees with where each kind is kept, in every rule', () => {
    for (const rule of OPENAPI_PART_RULES) {
      for (const kind of ['schemas', 'parameters', 'responses', 'securitySchemes']) {
        const section = openApiPartSection(rule, kind);
        expect(section).not.toBeNull();
        expect(openApiPartsPlace(rule, [...(section ?? []), 'Name'])).toEqual({ kind, names: section?.length });
      }
    }
    expect(OPENAPI_PART_RULES).toContain(OPENAPI_NEWEST_PART_RULE);
    expect(OPENAPI_PART_RULES).toContain(openApiPartRule(v(2, 0)));
  });
});
