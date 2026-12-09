/**
 * Spec file syntax — a Protobuf or GraphQL root's language and label
 * derive from its file's extension (invariant #15). What a text's
 * problems are is pinned in `problems/read-spec-problems.test.ts`.
 */

import { specFileLanguage, specFileSyntaxLabel } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';

describe('spec file syntax derivation', () => {
  it('derives language and label from the extension', () => {
    expect(specFileLanguage('index.yaml')).toBe('yaml');
    expect(specFileLanguage('index.yml')).toBe('yaml');
    expect(specFileLanguage('index.json')).toBe('json');
    expect(specFileLanguage('index.proto')).toBe('protobuf');
    expect(specFileLanguage('index.graphql')).toBe('graphql');
    expect(specFileLanguage('schema.gql')).toBe('graphql');
    expect(specFileSyntaxLabel('index.yaml')).toBe('YAML');
    expect(specFileSyntaxLabel('index.json')).toBe('JSON');
    expect(specFileSyntaxLabel('index.proto')).toBe('PROTO');
    expect(specFileSyntaxLabel('index.graphql')).toBe('SDL');
  });
});
