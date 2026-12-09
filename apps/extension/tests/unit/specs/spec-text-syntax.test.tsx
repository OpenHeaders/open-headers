// @vitest-environment jsdom
/**
 * What a spec's text is written in — read from the text, held through
 * what does not say, told on the idle tick; and the root file's name
 * that goes with it: at Save, and when a file is renamed from its row.
 */

import type { Spec, SpecFile } from '@openheaders/core/types';
import {
  specFileNameForSyntax,
  specFileNameSyntax,
  specFileRenameRefusal,
  specFileSyntax,
  specFormatHasTextSyntax,
  specRootFileNameAtSave,
  specTextSyntax,
} from '@openheaders/ui/workbench/components/specs/spec-text-syntax';
import { useSpecAnalysis } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const YAML_TEXT = 'openapi: 3.1.0\ninfo:\n  title: Notes\n  version: 1.0.0\npaths: {}\n';
const JSON_TEXT = '{\n  "openapi": "3.1.0",\n  "info": { "title": "Notes", "version": "1.0.0" },\n  "paths": {}\n}\n';

function makeFile(overrides: Partial<SpecFile> = {}): SpecFile {
  return { uid: 'fil00001', fileName: 'index.yaml', content: YAML_TEXT, ...overrides };
}

function makeSpec(overrides: Partial<Spec> = {}): Spec {
  const files = overrides.files ?? [makeFile()];
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/notes-spc00001',
    name: 'Notes API',
    format: 'openapi-3.1',
    rootFileUid: files[0].uid,
    files,
    ...overrides,
  };
}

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
    expect(specFileSyntax(makeFile({ fileName: 'index.yaml', content: JSON_TEXT }))).toBe('json');
    expect(specFileSyntax(makeFile({ fileName: 'index.json', content: YAML_TEXT }))).toBe('yaml');
    expect(specFileSyntax(makeFile({ fileName: 'index.json', content: '' }))).toBe('json');
  });

  it('a saved file’s text is read once', () => {
    const parse = vi.spyOn(JSON, 'parse');
    const file = makeFile({ content: JSON_TEXT });
    expect(specFileSyntax(file)).toBe('json');
    expect(specFileSyntax(file)).toBe('json');
    expect(parse).toHaveBeenCalledTimes(1);
    parse.mockRestore();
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

describe('the root file’s name at Save', () => {
  it('follows the text: the extension is swapped, the base name kept', () => {
    const root = makeFile({ fileName: 'petstore.yaml' });
    expect(specRootFileNameAtSave(makeSpec({ files: [root] }), root, 'json')).toEqual({
      fileName: 'petstore.json',
      taken: null,
    });
    expect(specRootFileNameAtSave(makeSpec({ files: [root] }), root, 'yaml')).toEqual({
      fileName: 'petstore.yaml',
      taken: null,
    });
  });

  it('keeps the name it has when another file of the spec has the new one, and says which', () => {
    const root = makeFile({ fileName: 'petstore.yaml' });
    const other = makeFile({ uid: 'fil00002', fileName: 'Petstore.json' });
    expect(specRootFileNameAtSave(makeSpec({ files: [root, other] }), root, 'json')).toEqual({
      fileName: 'petstore.yaml',
      taken: 'petstore.json',
    });
  });

  it('a Protobuf or GraphQL root keeps its name', () => {
    const root = makeFile({ fileName: 'index.json', content: '{ "__schema": {} }' });
    expect(specRootFileNameAtSave(makeSpec({ format: 'graphql', files: [root] }), root, 'yaml')).toEqual({
      fileName: 'index.json',
      taken: null,
    });
  });
});

describe('a file renamed from its row', () => {
  it('a root file cannot take a name that says the syntax its saved text is not', () => {
    const yaml = makeFile();
    expect(specFileRenameRefusal(makeSpec({ files: [yaml] }), yaml, 'index.json')).toBe('yaml');
    expect(specFileRenameRefusal(makeSpec({ files: [yaml] }), yaml, 'notes.yml')).toBeNull();
    const json = makeFile({ fileName: 'index.json', content: JSON_TEXT });
    expect(specFileRenameRefusal(makeSpec({ files: [json] }), json, 'notes.yaml')).toBe('json');
    expect(specFileRenameRefusal(makeSpec({ files: [json] }), json, 'notes.json')).toBeNull();
  });

  it('a file that is not the root, and a root of another format, take any name', () => {
    const root = makeFile();
    const other = makeFile({ uid: 'fil00002', fileName: 'shared.yaml' });
    expect(specFileRenameRefusal(makeSpec({ files: [root, other] }), other, 'shared.json')).toBeNull();
    const sdl = makeFile({ fileName: 'index.graphql', content: 'type Query { notes: [String] }' });
    expect(specFileRenameRefusal(makeSpec({ format: 'graphql', files: [sdl] }), sdl, 'index.json')).toBeNull();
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

  it('says the text its outline was read from, and that it is behind once the text stops parsing', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ content }) => useSpecAnalysis(content, 'openapi-3.1', 'yaml'), {
      initialProps: { content: YAML_TEXT },
    });
    expect(result.current).toMatchObject({ outlineText: YAML_TEXT, outlineBehind: false });
    const outline = result.current.outline;
    rerender({ content: 'paths: one: two' });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current).toMatchObject({ outline, outlineText: YAML_TEXT, outlineBehind: true });
    rerender({ content: JSON_TEXT });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current).toMatchObject({ outlineText: JSON_TEXT, outlineBehind: false });
  });

  it('says the text its problems were read from: none before the first read, then the text of each idle tick', () => {
    vi.useFakeTimers();
    const beforeTheText: { content: string | null } = { content: null };
    const { result, rerender } = renderHook(({ content }) => useSpecAnalysis(content, 'openapi-3.1', 'yaml'), {
      initialProps: beforeTheText,
    });
    expect(result.current).toMatchObject({ problems: null, text: null });
    rerender({ content: YAML_TEXT });
    expect(result.current.text).toBe(YAML_TEXT);
    rerender({ content: 'paths: one: two' });
    expect(result.current.text).toBe(YAML_TEXT);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.text).toBe('paths: one: two');
    expect(result.current.problems).toHaveLength(1);
  });

  it('reads at once the text of a change its tab says is one whole act, and waits the pause again for the next', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ content }) => useSpecAnalysis(content, 'openapi-3.1', 'yaml'), {
      initialProps: { content: YAML_TEXT },
    });
    act(() => result.current.readNext());
    rerender({ content: `${YAML_TEXT}# one\n` });
    expect(result.current.text).toBe(`${YAML_TEXT}# one\n`);
    rerender({ content: `${YAML_TEXT}# two\n` });
    expect(result.current.text).toBe(`${YAML_TEXT}# one\n`);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.text).toBe(`${YAML_TEXT}# two\n`);
  });

  it('an act that brings back the text last read asks for no read, and leaves none owed to the next text', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ content }) => useSpecAnalysis(content, 'openapi-3.1', 'yaml'), {
      initialProps: { content: YAML_TEXT },
    });
    rerender({ content: `${YAML_TEXT}# typed\n` });
    act(() => result.current.readNext());
    rerender({ content: YAML_TEXT });
    expect(result.current.text).toBe(YAML_TEXT);
    rerender({ content: `${YAML_TEXT}# typed again\n` });
    expect(result.current.text).toBe(YAML_TEXT);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.text).toBe(`${YAML_TEXT}# typed again\n`);
  });

  it('a GraphQL root is never read for it: an introspection result keeps its file’s name', () => {
    const { result } = renderHook(() => useSpecAnalysis('{ "__schema": {} }', 'graphql', 'yaml'));
    expect(result.current.syntax).toBe('yaml');
  });
});
