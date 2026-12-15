/**
 * Where an OpenAPI document keeps its reusable parts, by the version
 * its text declares: every 3.x text under `components`, each kind by
 * its own name; a 2.0 text four kinds, each in a section of its root.
 * A text that declares no version is read by the newest rule.
 */

import { describe, expect, it } from 'vitest';
import { OPENAPI_NEWEST_PART_RULE, openApiPartRule, openApiPartSection } from '../../src/openapi-parts';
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
