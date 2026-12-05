/**
 * Protobuf's scaffolded parts — what an outline row's Add writes into a
 * `.proto` text.
 *
 * Pins the contract: an rpc lands on its own line before its service's
 * closing brace, indented as the service's last rpc and speaking its
 * request and response types; a service with no rpc speaks the first
 * message of the text; a service, a message and an enum land at the
 * text's end one blank line after what is there; names mint a number on
 * repeat in the package's one namespace, an enum's zero value named
 * after it; a field carries a label where the text's syntax asks for
 * one; every applied plan leaves a text that parses.
 */

import { readSpecProblems } from '@openheaders/core/spec-problems';
import { buildProtoOutline } from '@openheaders/ui/workbench/components/specs/proto-outline';
import {
  planSpecInsertion,
  type SpecInsertTarget,
} from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import { PROTO3_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

const NOTES = 'sample.notes.v1.NotesService';
const rpc = (serviceName: string): SpecInsertTarget => ({ kind: 'protoRpc', serviceName });

const BLOCKS: SpecInsertTarget[] = [{ kind: 'protoService' }, { kind: 'protoMessage' }, { kind: 'protoEnum' }];

function apply(content: string, target: SpecInsertTarget): string {
  const plan = planSpecInsertion(content, target);
  expect(plan).not.toBeNull();
  if (plan === null) return content;
  return content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
}

const selected = (content: string, target: SpecInsertTarget): string | null => {
  const plan = planSpecInsertion(content, target);
  if (plan === null) return null;
  const next = content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
  return next.slice(plan.selectionStart, plan.selectionEnd);
};

const labels = (content: string, group: number): string[] =>
  (buildProtoOutline(content)?.[group].children ?? []).map((node) => node.label);

describe('an Add of an rpc on a .proto text', () => {
  it('lands before its service’s closing brace, indented as the last rpc and speaking its types, the name selected', () => {
    const next = apply(PROTO3_SCAFFOLD, rpc(NOTES));
    expect(next).toContain(
      '  rpc SyncNotes(stream NoteEdit) returns (stream NoteEdit);\n  rpc NewMethod(NoteEdit) returns (NoteEdit);\n}\n\nmessage Note {',
    );
    const rpcs = buildProtoOutline(next)?.[2].children[0].children ?? [];
    expect(rpcs.map((node) => [node.label, node.streaming]).at(-1)).toEqual(['NewMethod', 'unary']);
    expect(selected(PROTO3_SCAFFOLD, rpc(NOTES))).toBe('NewMethod');
    const twice = apply(next, rpc(NOTES));
    expect(twice).toContain('  rpc NewMethod2(NoteEdit) returns (NoteEdit);\n}');
    expect(readSpecProblems(twice, 'protobuf')).toEqual([]);
  });

  it('a service with no rpc speaks the first message of the text, the one an Add would write where it has none', () => {
    expect(apply('syntax = "proto3";\nmessage Note {}\nservice Notes {}\n', rpc('Notes'))).toBe(
      'syntax = "proto3";\nmessage Note {}\nservice Notes {\n  rpc NewMethod(Note) returns (Note);\n}\n',
    );
    expect(apply('service Notes {\n}\n', rpc('Notes'))).toBe(
      'service Notes {\n  rpc NewMethod(NewMessage) returns (NewMessage);\n}\n',
    );
  });

  it('a service written on one line, an rpc with a block of its own and a text with other line ends take it all the same', () => {
    expect(apply('service S { rpc A(M) returns (M); }\n', rpc('S'))).toBe(
      'service S { rpc A(M) returns (M); \n  rpc NewMethod(M) returns (M);\n}\n',
    );
    const optioned = 'service S {\n    rpc A(M) returns (N) {\n        option deprecated = true;\n    }\n}\n';
    expect(apply(optioned, rpc('S'))).toBe(
      'service S {\n    rpc A(M) returns (N) {\n        option deprecated = true;\n    }\n    rpc NewMethod(M) returns (N);\n}\n',
    );
    expect(apply('service S {\r\n  rpc A(M) returns (M);\r\n}\r\n', rpc('S'))).toBe(
      'service S {\r\n  rpc A(M) returns (M);\r\n  rpc NewMethod(M) returns (M);\r\n}\r\n',
    );
  });

  it('a service is found by its full name; one the text does not hold takes nothing', () => {
    const packaged = 'package a.b;\nservice S {\n}\n';
    expect(planSpecInsertion(packaged, rpc('S'))).toBeNull();
    expect(planSpecInsertion(packaged, rpc('a.b.S'))).not.toBeNull();
  });
});

describe('an Add of a service, a message or an enum on a .proto text', () => {
  it('lands at the text’s end, one blank line after what is there, each written as the starter writes it', () => {
    expect(BLOCKS.map((target) => planSpecInsertion(PROTO3_SCAFFOLD, target)?.text)).toEqual([
      '\nservice NewService {\n  rpc NewMethod(Note) returns (Note);\n}\n',
      '\nmessage NewMessage {\n  string id = 1;\n}\n',
      '\nenum NewEnum {\n  NEW_ENUM_UNSPECIFIED = 0;\n}\n',
    ]);
    expect(BLOCKS.map((target) => selected(PROTO3_SCAFFOLD, target))).toEqual(['NewService', 'NewMessage', 'NewEnum']);
  });

  it('each added twice joins its group under a new name, an enum’s zero value named after it, and the text parses', () => {
    let doc = PROTO3_SCAFFOLD;
    for (const target of [...BLOCKS, ...BLOCKS]) {
      doc = apply(doc, target);
      expect(readSpecProblems(doc, 'protobuf')).toEqual([]);
    }
    expect(labels(doc, 2).slice(-2)).toEqual(['NewService', 'NewService2']);
    expect(labels(doc, 3).slice(-2)).toEqual(['NewMessage', 'NewMessage2']);
    expect(labels(doc, 4).slice(-2)).toEqual(['NewEnum', 'NewEnum2']);
    expect(doc).toContain('enum NewEnum2 {\n  NEW_ENUM2_UNSPECIFIED = 0;\n}\n');
  });

  it('top-level names share one namespace: a name an enum holds is not given to a new message', () => {
    const held = 'syntax = "proto3";\nenum NewMessage {\n  NEW_MESSAGE_UNSPECIFIED = 0;\n}\n';
    expect(apply(held, { kind: 'protoMessage' })).toContain('message NewMessage2 {');
  });

  it('a field carries a label where the syntax asks for one: proto2 and a text that declares none', () => {
    const fieldOf = (content: string) => planSpecInsertion(content, { kind: 'protoMessage' })?.text.split('\n')[2];
    expect(fieldOf('syntax = "proto2";\n')).toBe('  optional string id = 1;');
    expect(fieldOf('package a;\n')).toBe('  optional string id = 1;');
    expect(fieldOf('syntax = "proto3";\n')).toBe('  string id = 1;');
    expect(fieldOf('edition = "2023";\n')).toBe('  string id = 1;');
  });
});

describe('a .proto text that takes nothing', () => {
  it('a text that does not parse', () => {
    for (const target of [rpc('S'), ...BLOCKS]) expect(planSpecInsertion('service S {', target)).toBeNull();
  });
});
