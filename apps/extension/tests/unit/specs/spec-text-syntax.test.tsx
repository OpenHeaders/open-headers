// @vitest-environment jsdom
/**
 * What a spec's text is written in — read from the text, held through
 * what does not say, told on the idle tick; and the root file's name
 * that goes with it.
 */

import {
  specFileNameForSyntax,
  specFileNameSyntax,
  specFileSyntax,
  specFormatHasTextSyntax,
  specTextSyntax,
} from '@openheaders/ui/workbench/components/specs/spec-text-syntax';
import { useSpecAnalysis } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const YAML_TEXT = 'openapi: 3.1.0\ninfo:\n  title: Notes\n  version: 1.0.0\npaths: {}\n';
const JSON_TEXT = '{\n  "openapi": "3.1.0",\n  "info": { "title": "Notes", "version": "1.0.0" },\n  "paths": {}\n}\n';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the syntax a text is written in', () => {
  it('a text that opens with a brace or a bracket and is valid JSON is JSON', () => {
    expect(specTextSyntax(JSON_TEXT, 'yaml')).toBe('json');
    expect(specTextSyntax('\n  [1, 2]\n', 'yaml')).toBe('json');
  });

  it('a text that opens with anything else is YAML, whatever it was', () => {
    expect(specTextSyntax(YAML_TEXT, 'json')).toBe('yaml');
    expect(specTextSyntax(`# a note\n${JSON_TEXT}`, 'json')).toBe('yaml');
    expect(specTextSyntax(`---\n${JSON_TEXT}`, 'json')).toBe('yaml');
  });

  it('a brace that is not valid JSON keeps the syntax it had', () => {
    expect(specTextSyntax('{ openapi: 3.1.0 }', 'yaml')).toBe('yaml');
    expect(specTextSyntax('{ openapi: 3.1.0 }', 'json')).toBe('json');
    expect(specTextSyntax('{ "openapi": "3.1.0", ', 'json')).toBe('json');
    expect(specTextSyntax('{ "openapi": "3.1.0", ', 'yaml')).toBe('yaml');
  });

  it('an empty text keeps the syntax it had', () => {
    expect(specTextSyntax('', 'json')).toBe('json');
    expect(specTextSyntax(' \n\t\n', 'yaml')).toBe('yaml');
  });

  it('only an OpenAPI or AsyncAPI text has it', () => {
    expect(specFormatHasTextSyntax('openapi-3.0')).toBe(true);
    expect(specFormatHasTextSyntax('openapi-3.1')).toBe(true);
    expect(specFormatHasTextSyntax('asyncapi')).toBe(true);
    expect(specFormatHasTextSyntax('protobuf')).toBe(false);
    expect(specFormatHasTextSyntax('graphql')).toBe(false);
  });
});

describe('the root file’s name', () => {
  it('says JSON by `.json` and YAML by every other name', () => {
    expect(specFileNameSyntax('index.json')).toBe('json');
    expect(specFileNameSyntax('Index.JSON')).toBe('json');
    expect(specFileNameSyntax('index.yaml')).toBe('yaml');
    expect(specFileNameSyntax('index.yml')).toBe('yaml');
    expect(specFileNameSyntax('openapi')).toBe('yaml');
  });

  it('a saved file is its text’s syntax, its name’s where the text does not say', () => {
    expect(specFileSyntax({ fileName: 'index.yaml', content: JSON_TEXT })).toBe('json');
    expect(specFileSyntax({ fileName: 'index.json', content: YAML_TEXT })).toBe('yaml');
    expect(specFileSyntax({ fileName: 'index.json', content: '' })).toBe('json');
  });

  it('keeps its base name and swaps the extension; a name that already says the syntax stays as written', () => {
    expect(specFileNameForSyntax('petstore.yaml', 'json')).toBe('petstore.json');
    expect(specFileNameForSyntax('petstore.yml', 'json')).toBe('petstore.json');
    expect(specFileNameForSyntax('petstore.json', 'yaml')).toBe('petstore.yaml');
    expect(specFileNameForSyntax('petstore.yml', 'yaml')).toBe('petstore.yml');
    expect(specFileNameForSyntax('petstore.json', 'json')).toBe('petstore.json');
    expect(specFileNameForSyntax('petstore', 'json')).toBe('petstore.json');
  });
});

describe('the syntax as the tab is told it', () => {
  it('the first text says its own at once, against its file’s name', () => {
    const { result } = renderHook(() => useSpecAnalysis(JSON_TEXT, 'openapi-3.1', 'yaml'));
    expect(result.current.syntax).toBe('json');
  });

  it('a text that arrives after the mount is held against the name it arrives with', () => {
    const { result, rerender } = renderHook(
      ({ content, nameSyntax }: { content: string | null; nameSyntax: 'yaml' | 'json' }) =>
        useSpecAnalysis(content, 'openapi-3.1', nameSyntax),
      { initialProps: { content: null, nameSyntax: 'yaml' } },
    );
    expect(result.current.syntax).toBe('yaml');
    rerender({ content: '{ "openapi": ', nameSyntax: 'json' });
    expect(result.current.syntax).toBe('json');
  });

  it('follows the text on the idle tick, never on the keystroke; undo brings it back', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ content }) => useSpecAnalysis(content, 'openapi-3.1', 'yaml'), {
      initialProps: { content: YAML_TEXT },
    });
    expect(result.current.syntax).toBe('yaml');
    rerender({ content: JSON_TEXT });
    expect(result.current.syntax).toBe('yaml');
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.syntax).toBe('json');
    rerender({ content: YAML_TEXT });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.syntax).toBe('yaml');
  });

  it('a half-typed JSON text keeps reading JSON', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ content }) => useSpecAnalysis(content, 'openapi-3.1', 'json'), {
      initialProps: { content: JSON_TEXT },
    });
    rerender({ content: JSON_TEXT.replace('"paths": {}', '"paths": {') });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.syntax).toBe('json');
  });

  it('a GraphQL root is never read for it: an introspection result keeps its file’s name', () => {
    const { result } = renderHook(() => useSpecAnalysis('{ "__schema": {} }', 'graphql', 'yaml'));
    expect(result.current.syntax).toBe('yaml');
  });
});
