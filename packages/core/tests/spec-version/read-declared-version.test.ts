/**
 * The version a spec's text declares — read off the text, with no parse
 * of the document.
 *
 * Pins:
 *   - a stored format names its family, whatever version it was made as;
 *   - an OpenAPI text says its `openapi`, and a 2.0 text its `swagger`,
 *     in YAML and in JSON, quoted or plain, with a comment after it;
 *   - only the root's own key is read: a key of the same name deeper in
 *     the document, or in a string, declares nothing;
 *   - an AsyncAPI text says its `asyncapi`;
 *   - a Protobuf text says its `syntax` or its `edition`, past comments;
 *     a file that opens with another statement is proto2; a declaration
 *     half written, and a text with no statement, declare nothing;
 *   - a GraphQL schema declares no version;
 *   - a declaration that leads with no number declares nothing;
 *   - a version is said as its language says it.
 */

import {
  OPENAPI_OLDER_VERSION_KEYWORD,
  OPENAPI_VERSION_KEYWORD,
  openApiVersionKeyword,
  readDeclaredSpecVersion,
  type SpecVersion,
  sameSpecVersion,
  specFamilyOf,
  specVersionAtLeast,
  specVersionText,
} from '@openheaders/core/spec-version';
import { describe, expect, it } from 'vitest';

const said = (version: SpecVersion | null): string | null => (version === null ? null : specVersionText(version));
const openapi = (text: string) => said(readDeclaredSpecVersion(text, 'openapi'));
const asyncapi = (text: string) => said(readDeclaredSpecVersion(text, 'asyncapi'));
const protobuf = (text: string) => readDeclaredSpecVersion(text, 'protobuf');

describe('a spec’s family', () => {
  it('is its stored format’s language, whatever version it was made as', () => {
    expect(
      (['openapi-3.0', 'openapi-3.1', 'asyncapi', 'protobuf', 'graphql'] as const).map((format) =>
        specFamilyOf(format),
      ),
    ).toEqual(['openapi', 'openapi', 'asyncapi', 'protobuf', 'graphql']);
  });
});

describe('the version an OpenAPI text declares', () => {
  it('is its `openapi` in YAML: plain, quoted, with a comment after it, past a document marker', () => {
    expect(openapi('openapi: 3.2.0\ninfo:\n  title: Notes\n')).toBe('3.2');
    expect(openapi('# Notes\n---\nopenapi: "3.1.1"\n')).toBe('3.1');
    expect(openapi("info:\n  title: Notes\n'openapi': '3.0.4' # the last 3.0\n")).toBe('3.0');
    expect(openapi('﻿openapi: 3.1.0\n')).toBe('3.1');
  });

  it('is a 2.0 document’s `swagger`', () => {
    expect(openapi('swagger: "2.0"\ninfo:\n  title: Notes\n')).toBe('2.0');
    expect(openapi('{ "swagger": "2.0", "info": { "title": "Notes" } }')).toBe('2.0');
  });

  it('is declared under `swagger` by a text older than 3, and under `openapi` by every other', () => {
    const keyword = (text: string) => openApiVersionKeyword(readDeclaredSpecVersion(text, 'openapi'));
    expect(keyword('swagger: "2.0"\n')).toBe(OPENAPI_OLDER_VERSION_KEYWORD);
    expect(keyword('openapi: 3.0.3\n')).toBe(OPENAPI_VERSION_KEYWORD);
    expect(keyword('openapi: 3.2.0\n')).toBe(OPENAPI_VERSION_KEYWORD);
    expect(keyword('info:\n  title: Notes\n')).toBe(OPENAPI_VERSION_KEYWORD);
    expect([OPENAPI_VERSION_KEYWORD, OPENAPI_OLDER_VERSION_KEYWORD]).toEqual(['openapi', 'swagger']);
  });

  it('is its `openapi` in JSON, wherever the root writes it, a number or a string', () => {
    expect(openapi('{\n  "openapi": "3.2.0",\n  "info": {}\n}')).toBe('3.2');
    expect(openapi('{"info":{"title":"Notes"},"paths":{},"openapi":"3.0.3"}')).toBe('3.0');
    expect(openapi('{ "swagger": 2.0 }')).toBe('2.0');
  });

  it('is read from JSON that is still being typed, as far as the key', () => {
    expect(openapi('{\n  "openapi": "3.1.0",\n  "info": {\n    "title": "No')).toBe('3.1');
  });

  it('is the root’s own key alone', () => {
    expect(openapi('info:\n  openapi: 9.9.9\n  title: Notes\n')).toBeNull();
    expect(openapi('{ "info": { "openapi": "9.9.9" }, "x": ["openapi", ":", "9.9.9"] }')).toBeNull();
    expect(openapi('{ "x-note": "\\"openapi\\": \\"9.9.9\\"", "openapi": "3.1.0" }')).toBe('3.1');
  });

  it('is nothing where the text declares none, or one that leads with no number', () => {
    expect(openapi('')).toBeNull();
    expect(openapi('info:\n  title: Notes\n')).toBeNull();
    expect(openapi('openapi:\ninfo: {}\n')).toBeNull();
    expect(openapi('openapi: # to be said\n')).toBeNull();
    expect(openapi('openapi: latest\n')).toBeNull();
    expect(openapi('{ "openapi": "')).toBeNull();
  });
});

describe('the version an AsyncAPI text declares', () => {
  it('is its `asyncapi`, in YAML and in JSON', () => {
    expect(asyncapi('asyncapi: 3.0.0\n')).toBe('3.0');
    expect(asyncapi('asyncapi: 3.1.0\n')).toBe('3.1');
    expect(asyncapi("asyncapi: '2.6.0'\n")).toBe('2.6');
    expect(asyncapi('{ "asyncapi": "2.0.0" }')).toBe('2.0');
  });

  it('is not another family’s declaration', () => {
    expect(asyncapi('openapi: 3.1.0\n')).toBeNull();
    expect(openapi('asyncapi: 3.0.0\n')).toBeNull();
  });
});

describe('the version a Protobuf text declares', () => {
  it('is its `syntax`, past comments, in either quote', () => {
    expect(protobuf('syntax = "proto3";\npackage notes.v1;\n')).toEqual({ major: 3, minor: null, edition: false });
    expect(protobuf("// Notes\n/* v1\n */\nsyntax='proto2';\n")).toEqual({ major: 2, minor: null, edition: false });
  });

  it('is its `edition`: a year', () => {
    expect(protobuf('edition = "2023";\npackage notes.v1;\n')).toEqual({ major: 2023, minor: null, edition: true });
    expect(said(protobuf('edition = "2024";'))).toBe('2024');
  });

  it('is proto2 for a file that opens with another statement, as the language reads it', () => {
    expect(said(protobuf('package notes.v1;\nmessage Note {}\n'))).toBe('2');
    expect(said(protobuf('// no declaration\nmessage Note {}\n'))).toBe('2');
  });

  it('is nothing for a text with no statement, a declaration half written, or one the language has not', () => {
    expect(protobuf('')).toBeNull();
    expect(protobuf('// only a comment\n')).toBeNull();
    expect(protobuf('synt')).toBeNull();
    expect(protobuf('syntax = "pro')).toBeNull();
    expect(protobuf('syntax = "proto4";')).toBeNull();
    expect(protobuf('edition = "99998_TEST_ONLY";')).toBeNull();
  });
});

describe('a GraphQL schema', () => {
  it('declares no version', () => {
    expect(readDeclaredSpecVersion('type Query { notes: [String] }', 'graphql')).toBeNull();
  });
});

describe('two versions', () => {
  it('are the same by their numbers and by what they are', () => {
    const three = protobuf('syntax = "proto3";');
    expect(sameSpecVersion(three, protobuf('syntax = "proto3"; // again'))).toBe(true);
    expect(sameSpecVersion(three, protobuf('syntax = "proto2";'))).toBe(false);
    expect(sameSpecVersion(three, null)).toBe(false);
    expect(sameSpecVersion(null, null)).toBe(true);
  });

  it('are one at least the other by their two numbers, one number being its oldest', () => {
    const at = (text: string) => readDeclaredSpecVersion(text, 'openapi');
    const atLeast32 = (text: string) => {
      const version = at(text);
      return version !== null && specVersionAtLeast(version, 3, 2);
    };
    expect(atLeast32('openapi: 3.2.0')).toBe(true);
    expect(atLeast32('openapi: 3.10.1')).toBe(true);
    expect(atLeast32('openapi: 4.0.0')).toBe(true);
    expect(atLeast32('openapi: 3.1.2')).toBe(false);
    expect(atLeast32('openapi: 3')).toBe(false);
    expect(atLeast32('swagger: "2.0"')).toBe(false);
  });
});
