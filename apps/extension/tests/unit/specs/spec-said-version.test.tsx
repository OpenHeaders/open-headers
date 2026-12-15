// @vitest-environment jsdom
/**
 * The version a spec says — the one its text declares — wherever its
 * format is named.
 *
 * Pins:
 *   - a format's name and mark say the declared version: a later minor,
 *     an earlier major, a Protobuf edition; GraphQL says none;
 *   - a text that declares no version says the one the spec was made as;
 *   - a spec says its saved root's version, and its open tab's while it
 *     has one — also where that tab has read none;
 *   - the tab's read on the pause follows the text, and keeps the last
 *     version through a text that declares none;
 *   - a document's head card says the version of the text it was read
 *     from;
 *   - the editor's annotations are those of the declared version: 3.0's
 *     for a 3.0 text, 3.1's for every later 3.x, 2.0's for a text
 *     older than 3, the spec's own where the text declares none of them.
 */

import type { SpecVersion } from '@openheaders/core/spec-version';
import type { Spec, SpecFormat } from '@openheaders/core/types';
import { annotatedFormatOf } from '@openheaders/ui/workbench/components/specs/openapi-annotations';
import { buildSpecCard, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { specFormatLabel, specFormatMark } from '@openheaders/ui/workbench/components/specs/spec-format-labels';
import type { SpecLiveOutline } from '@openheaders/ui/workbench/components/specs/spec-live-outline';
import {
  specSaidVersion,
  specSavedLabel,
  specSavedVersion,
  specTextLabel,
} from '@openheaders/ui/workbench/components/specs/spec-said-version';
import { buildSpecOutlineGroups, useSpecAnalysis } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const v = (major: number, minor: number | null, edition = false): SpecVersion => ({ major, minor, edition });

const NOTES_32 = 'openapi: 3.2.0\ninfo:\n  title: Notes\n  version: 1.0.0\npaths: {}\n';
const NOTES_31 = 'openapi: 3.1.0\ninfo:\n  title: Notes\n  version: 1.0.0\npaths: {}\n';
const TOPICS_26 = 'asyncapi: 2.6.0\ninfo:\n  title: Note Topics\n  version: 1.0.0\nchannels: {}\n';

function makeSpec(format: SpecFormat, content: string): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/notes-spc00001',
    name: 'Notes API',
    format,
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content }],
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('a format’s name and mark', () => {
  it('say the version the text declares', () => {
    const said = (format: SpecFormat, declared: SpecVersion) => [
      specFormatLabel(format, declared),
      specFormatMark(format, declared),
    ];
    expect([
      said('openapi-3.1', v(3, 2)),
      said('openapi-3.1', v(2, 0)),
      said('openapi-3.0', v(3, 1)),
      said('asyncapi', v(2, 6)),
      said('protobuf', v(2, null)),
      said('protobuf', v(2023, null, true)),
    ]).toEqual([
      ['OpenAPI 3.2', { word: 'OAS', version: '3.2' }],
      ['OpenAPI 2.0', { word: 'OAS', version: '2.0' }],
      ['OpenAPI 3.1', { word: 'OAS', version: '3.1' }],
      ['AsyncAPI 2.6', { word: 'ASYNC', version: '2.6' }],
      ['Protobuf 2', { word: 'PROTO', version: '2' }],
      ['Protobuf Edition 2023', { word: 'PROTO', version: '2023' }],
    ]);
  });

  it('say the version the spec was made as where the text declares none; GraphQL says none', () => {
    expect(
      (['openapi-3.0', 'openapi-3.1', 'asyncapi', 'protobuf', 'graphql'] as const).map((format) => [
        specFormatLabel(format, null),
        specFormatMark(format, null),
      ]),
    ).toEqual([
      ['OpenAPI 3.0', { word: 'OAS', version: '3.0' }],
      ['OpenAPI 3.1', { word: 'OAS', version: '3.1' }],
      ['AsyncAPI 3.0', { word: 'ASYNC', version: '3.0' }],
      ['Protobuf 3', { word: 'PROTO', version: '3' }],
      ['GraphQL', { word: 'GQL', version: null }],
    ]);
  });

  it('are a text’s own where the text is read by itself', () => {
    expect(specTextLabel(NOTES_32, 'openapi-3.1')).toBe('OpenAPI 3.2');
    expect(specTextLabel(TOPICS_26, 'asyncapi')).toBe('AsyncAPI 2.6');
    expect(specTextLabel('', 'openapi-3.0')).toBe('OpenAPI 3.0');
  });
});

describe('the version a spec says', () => {
  const live = (version: SpecVersion | null): SpecLiveOutline => ({
    groups: [],
    syntax: 'yaml',
    format: 'openapi-3.1',
    version,
    text: '',
    behind: false,
  });

  it('is its saved root’s where it has no open tab', () => {
    const spec = makeSpec('openapi-3.1', NOTES_32);
    expect(specSavedVersion(spec)).toEqual(v(3, 2));
    expect(specSaidVersion(spec, undefined)).toEqual(v(3, 2));
    expect(specSavedLabel(spec)).toBe('OpenAPI 3.2');
    expect(specSavedLabel(makeSpec('asyncapi', TOPICS_26))).toBe('AsyncAPI 2.6');
  });

  it('is nothing for a spec with no file, which then says what it was made as', () => {
    const empty: Spec = { ...makeSpec('openapi-3.0', ''), files: [] };
    expect(specSavedVersion(empty)).toBeNull();
    expect(specSavedLabel(empty)).toBe('OpenAPI 3.0');
  });

  it('is its open tab’s while it has one — also where that tab has read none', () => {
    const spec = makeSpec('openapi-3.1', NOTES_32);
    expect(specSaidVersion(spec, live(v(3, 0)))).toEqual(v(3, 0));
    expect(specSaidVersion(spec, live(null))).toBeNull();
  });
});

describe('the tab’s read on the pause', () => {
  it('says the version of the text it opens on', () => {
    const { result } = renderHook(() => useSpecAnalysis(NOTES_32, 'openapi-3.1', 'yaml'));
    expect(result.current.version).toEqual(v(3, 2));
  });

  it('follows the text on the pause, and keeps the last version through a text that declares none', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ content }) => useSpecAnalysis(content, 'openapi-3.1', 'yaml'), {
      initialProps: { content: NOTES_31 },
    });
    expect(result.current.version).toEqual(v(3, 1));

    rerender({ content: NOTES_32 });
    expect(result.current.version).toEqual(v(3, 1));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.version).toEqual(v(3, 2));

    rerender({ content: NOTES_32.replace('openapi: 3.2.0', 'openapi: ') });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.version).toEqual(v(3, 2));

    rerender({ content: NOTES_32.replace('openapi: 3.2.0', 'swagger: "2.0"') });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.version).toEqual(v(2, 0));
  });

  it('has read none before a text arrives', () => {
    const { result } = renderHook(() => useSpecAnalysis(null, 'asyncapi', 'yaml'));
    expect(result.current.version).toBeNull();
  });
});

describe('a document’s head card', () => {
  const headChip = (content: string, format: SpecFormat) => {
    const groups = buildSpecOutlineGroups(content, format);
    if (groups === null) throw new Error('the fixture does not parse');
    const source = readSpecCardSource(content, format, groups);
    return [source.label, buildSpecCard(source, []).chip];
  };

  it('says the version of the text it was read from', () => {
    expect(headChip(NOTES_32, 'openapi-3.1')).toEqual(['OpenAPI 3.2', 'OpenAPI 3.2']);
    expect(headChip(NOTES_31, 'openapi-3.0')).toEqual(['OpenAPI 3.1', 'OpenAPI 3.1']);
    expect(headChip(TOPICS_26, 'asyncapi')).toEqual(['AsyncAPI 2.6', 'AsyncAPI 2.6']);
    expect(headChip('syntax = "proto2";\nmessage Note {}\n', 'protobuf')).toEqual(['Protobuf 2', 'Protobuf 2']);
  });
});

describe('the editor’s annotations', () => {
  it('are those of the version the text declares', () => {
    expect(annotatedFormatOf(v(3, 0), 'openapi-3.1')).toBe('openapi-3.0');
    expect(annotatedFormatOf(v(3, 1), 'openapi-3.0')).toBe('openapi-3.1');
    expect(annotatedFormatOf(v(3, 2), 'openapi-3.0')).toBe('openapi-3.2');
    expect(annotatedFormatOf(v(3, 3), 'openapi-3.0')).toBe('openapi-3.2');
  });

  it('are a 2.0 text’s for a text older than 3, whatever the spec was made as', () => {
    expect(annotatedFormatOf(v(2, 0), 'openapi-3.1')).toBe('openapi-2.0');
    expect(annotatedFormatOf(v(2, null), 'openapi-3.0')).toBe('openapi-2.0');
  });

  it('are the spec’s own where the text declares no version, or a 3 with no number after it', () => {
    expect(annotatedFormatOf(null, 'openapi-3.0')).toBe('openapi-3.0');
    expect(annotatedFormatOf(v(3, null), 'openapi-3.0')).toBe('openapi-3.0');
  });
});
