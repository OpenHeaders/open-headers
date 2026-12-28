/**
 * specOutlinePartAt — the part of a spec a place in its text is in: the
 * innermost part whose span holds the place, the nearest part above
 * where none does, nothing above every part. And the store an open tab
 * says its caret's part through, with the part the sidebar marks and
 * the part a row's press last opened on its page.
 */

import type { SpecFormat } from '@openheaders/core/types';
import {
  __resetSpecLiveCaretsForTests,
  getSpecLiveCarets,
  getSpecLiveMarks,
  getSpecLiveOpened,
  publishSpecLiveCaret,
  publishSpecLiveMark,
  publishSpecLiveOpened,
  retractSpecLiveCaret,
  retractSpecLiveOpened,
  subscribeSpecLiveCarets,
  subscribeSpecLiveMarks,
  subscribeSpecLiveOpened,
} from '@openheaders/ui/workbench/components/specs/spec-live-caret';
import { specOutlinePartAt } from '@openheaders/ui/workbench/components/specs/spec-outline-part';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const OPENAPI_YAML = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io
tags:
  - name: notes
externalDocs:
  url: https://docs.openheaders.io
paths:
  /notes:
    parameters:
      - name: trace
        in: header
    get:
      summary: List notes
    post: {}
components:
  schemas:
    Note:
      type: object
  securitySchemes:
    bearer:
      type: http
security:
  - bearer: []
`;

/** The chain of the part at the first place `needle` is written, `into` characters in. */
function chainAt(text: string, format: SpecFormat, needle: string, into = 0): string[] | null {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the fixture does not parse');
  const at = text.indexOf(needle);
  if (at < 0) throw new Error(`the fixture does not hold ${needle}`);
  return specOutlinePartAt(groups, at + into)?.chain ?? null;
}

describe('specOutlinePartAt', () => {
  it('answers the operation the place is inside, by its chain of keys', () => {
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'summary: List notes', 4)).toEqual([
      'paths',
      'path:/notes',
      'operation:/notes:get',
    ]);
  });

  it('answers the path on its own line and in what it holds beside its operations', () => {
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', '/notes:')).toEqual(['paths', 'path:/notes']);
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'name: trace')).toEqual(['paths', 'path:/notes']);
  });

  it('answers a group on its own line', () => {
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'paths:', 2)).toEqual(['paths']);
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'schemas:')).toEqual(['components', 'components:schemas']);
  });

  it('answers the group whose line starts where the part above it ends, not that part', () => {
    const text =
      'asyncapi: 3.0.0\ninfo:\n  title: T\n  version: 1.0.0\nchannels:\n  notes:\n    address: notes\noperations:\n  onNote:\n    action: receive\n    channel:\n      $ref: "#/channels/notes"\n';
    expect(chainAt(text, 'asyncapi', 'operations:')).toEqual(['operations']);
    expect(chainAt(text, 'asyncapi', 'operations:', 3)).toEqual(['operations']);
    expect(chainAt(text, 'asyncapi', 'address: notes', 14)).toEqual(['channels', 'channel:notes']);
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'components:')).toEqual(['components']);
  });

  it('answers a schema through the groups that hold it', () => {
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'type: object')).toEqual([
      'components',
      'components:schemas',
      'schema:Note',
    ]);
  });

  it('answers nothing above every part', () => {
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'openapi:')).toBeNull();
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'title: Notes API')).toBeNull();
  });

  it('answers the nearest part above between two parts', () => {
    expect(chainAt(OPENAPI_YAML, 'openapi-3.1', 'url: https://docs.openheaders.io')).toEqual(['tags', 'tag:notes']);
  });

  it('answers the last part at the end of the text', () => {
    const groups = buildSpecOutlineGroups(OPENAPI_YAML, 'openapi-3.1');
    expect(specOutlinePartAt(groups, OPENAPI_YAML.length)?.chain).toEqual(['security', 'security:0']);
  });

  it('answers the same parts when the text is JSON', () => {
    const json = JSON.stringify(
      {
        openapi: '3.1.0',
        info: { title: 'Notes API', version: '1.0.0' },
        paths: { '/notes': { get: { summary: 'List notes' }, post: {} } },
        components: { schemas: { Note: { type: 'object' } } },
      },
      null,
      2,
    );
    expect(chainAt(json, 'openapi-3.1', '"summary"')).toEqual(['paths', 'path:/notes', 'operation:/notes:get']);
    expect(chainAt(json, 'openapi-3.1', '"post"', 9)).toEqual(['paths', 'path:/notes', 'operation:/notes:post']);
    expect(chainAt(json, 'openapi-3.1', '"type"')).toEqual(['components', 'components:schemas', 'schema:Note']);
    expect(chainAt(json, 'openapi-3.1', '"title"')).toBeNull();
  });

  it('answers the nearest part above in a text whose parts name no end', () => {
    const proto = `syntax = "proto3";
package notes.v1;

service Notes {
  rpc List (ListRequest) returns (ListReply);
}

message ListRequest {
  string tag = 1;
}
message ListReply {}
`;
    expect(chainAt(proto, 'protobuf', 'syntax')).toBeNull();
    expect(chainAt(proto, 'protobuf', 'returns')).toEqual([
      'services',
      'service:notes.v1.Notes',
      'rpc:notes.v1.Notes.List',
    ]);
    expect(chainAt(proto, 'protobuf', 'string tag')).toEqual(['messages', 'message:notes.v1.ListRequest']);
    expect(chainAt(proto, 'protobuf', 'message ListReply', 8)).toEqual(['messages', 'message:notes.v1.ListReply']);
  });

  it('answers a GraphQL field under its type, and a root field under its root group', () => {
    const sdl = `type Query {
  note(id: ID!): Note
}

type Note {
  id: ID!
}
`;
    expect(chainAt(sdl, 'graphql', 'note(id')).toEqual(['query', 'field:Query.note']);
    expect(chainAt(sdl, 'graphql', 'id: ID!\n}')).toEqual(['types', 'type:Note', 'field:Note.id']);
    expect(chainAt(sdl, 'graphql', 'type Note')).toEqual(['types', 'type:Note']);
  });

  it('answers nothing for a text with no outline', () => {
    expect(specOutlinePartAt(null, 12)).toBeNull();
    expect(specOutlinePartAt([], 12)).toBeNull();
  });
});

describe('the live caret', () => {
  beforeEach(() => {
    __resetSpecLiveCaretsForTests();
  });

  it('says a chain once and again only when it is another one', () => {
    const heard = vi.fn();
    subscribeSpecLiveCarets(heard);
    publishSpecLiveCaret('spec-1', ['paths', 'path:/notes']);
    publishSpecLiveCaret('spec-1', ['paths', 'path:/notes']);
    expect(heard).toHaveBeenCalledTimes(1);
    publishSpecLiveCaret('spec-1', ['paths']);
    expect(heard).toHaveBeenCalledTimes(2);
    expect(getSpecLiveCarets().get('spec-1')).toEqual(['paths']);
  });

  it('holds an empty chain for a caret above every part, and nothing once retracted', () => {
    const heard = vi.fn();
    publishSpecLiveCaret('spec-1', []);
    expect(getSpecLiveCarets().get('spec-1')).toEqual([]);
    subscribeSpecLiveCarets(heard);
    retractSpecLiveCaret('spec-1');
    retractSpecLiveCaret('spec-1');
    expect(getSpecLiveCarets().has('spec-1')).toBe(false);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('holds the part the sidebar marks apart: a caret said moves no mark, and neither is told of the other', () => {
    const caretHeard = vi.fn();
    const markHeard = vi.fn();
    subscribeSpecLiveCarets(caretHeard);
    subscribeSpecLiveMarks(markHeard);
    publishSpecLiveCaret('spec-1', ['paths', 'path:/notes']);
    expect(getSpecLiveMarks().has('spec-1')).toBe(false);
    expect(markHeard).not.toHaveBeenCalled();

    publishSpecLiveMark('spec-1', ['paths']);
    publishSpecLiveMark('spec-1', ['paths']);
    expect(markHeard).toHaveBeenCalledTimes(1);
    expect(caretHeard).toHaveBeenCalledTimes(1);
    publishSpecLiveCaret('spec-1', ['components']);
    expect(getSpecLiveMarks().get('spec-1')).toEqual(['paths']);
    expect(getSpecLiveCarets().get('spec-1')).toEqual(['components']);
  });

  it('holds the part a row’s press opened apart: no caret and no mark is told of it, and it is said no longer once retracted', () => {
    const caretHeard = vi.fn();
    const markHeard = vi.fn();
    const openedHeard = vi.fn();
    subscribeSpecLiveCarets(caretHeard);
    subscribeSpecLiveMarks(markHeard);
    subscribeSpecLiveOpened(openedHeard);
    publishSpecLiveCaret('spec-1', ['paths']);
    expect(getSpecLiveOpened().has('spec-1')).toBe(false);
    expect(openedHeard).not.toHaveBeenCalled();

    publishSpecLiveOpened('spec-1', ['components', 'schema:Note']);
    publishSpecLiveOpened('spec-1', ['components', 'schema:Note']);
    expect(openedHeard).toHaveBeenCalledTimes(1);
    expect(getSpecLiveOpened().get('spec-1')).toEqual(['components', 'schema:Note']);
    expect(getSpecLiveCarets().get('spec-1')).toEqual(['paths']);
    expect(caretHeard).toHaveBeenCalledTimes(1);
    expect(markHeard).not.toHaveBeenCalled();

    retractSpecLiveOpened('spec-1');
    retractSpecLiveOpened('spec-1');
    expect(getSpecLiveOpened().has('spec-1')).toBe(false);
    expect(openedHeard).toHaveBeenCalledTimes(2);
    expect(getSpecLiveCarets().get('spec-1')).toEqual(['paths']);
  });

  it('a tab that closes says neither its caret, nor its mark, nor a row a press opened any longer', () => {
    publishSpecLiveCaret('spec-1', ['paths']);
    publishSpecLiveMark('spec-1', ['paths']);
    publishSpecLiveMark('spec-2', ['tags']);
    publishSpecLiveOpened('spec-1', ['components']);
    publishSpecLiveOpened('spec-2', ['tags']);
    const markHeard = vi.fn();
    subscribeSpecLiveMarks(markHeard);
    retractSpecLiveCaret('spec-1');
    expect(getSpecLiveCarets().has('spec-1')).toBe(false);
    expect(getSpecLiveMarks().has('spec-1')).toBe(false);
    expect(getSpecLiveOpened().has('spec-1')).toBe(false);
    expect(getSpecLiveMarks().get('spec-2')).toEqual(['tags']);
    expect(getSpecLiveOpened().get('spec-2')).toEqual(['tags']);
    expect(markHeard).toHaveBeenCalledTimes(1);
  });
});
