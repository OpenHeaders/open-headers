/**
 * A part's name written anew — the stretch of the text a spec's page
 * asks its tab to write over.
 *
 * Pins the contract: the part is the one that starts where its outline
 * row says; the key alone is written, quoted where the text needs it,
 * and nothing else of the text moves — not the part's own lines, not a
 * reference to the old name; no plan for no name, the same name, a name
 * its section holds, a place that starts no part, a text that does not
 * parse, a text written in JSON and a format with no page. A plain
 * value given another text is found by the names it is written under,
 * in the text as it stands, and its stretch alone is written.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import { findSpecOutlineSpan } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { specOutlinePartAt } from '@openheaders/ui/workbench/components/specs/spec-outline-part';
import {
  planSpecRemoval,
  planSpecRename,
  planSpecValue,
} from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { ASYNCAPI_30_MQTT_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { planYamlRemoval } from '@openheaders/ui/workbench/components/specs/yaml-remove';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';

const TEXT = ASYNCAPI_30_MQTT_SCAFFOLD;

function placeOf(content: string, outlineKey: string): number {
  const span = findSpecOutlineSpan(buildAsyncApiOutline(content), outlineKey);
  if (span === null) throw new Error(`the outline has no ${outlineKey}`);
  return span.offset;
}

function renamed(content: string, outlineKey: string, name: string): string | null {
  const plan = planSpecRename(content, 'asyncapi', 'yaml', placeOf(content, outlineKey), name);
  return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
}

const keysOf = (content: string, group: number): string[] =>
  (buildAsyncApiOutline(content)?.[group].children ?? []).map((node) => node.key);

describe('another name for a part of a spec’s text', () => {
  it('writes the key alone: the part keeps its lines and its place', () => {
    const [first] = keysOf(TEXT, 0);
    const old = first.slice('server:'.length);
    const next = renamed(TEXT, first, 'broker');
    expect(next).toBe(TEXT.replace(`\n  ${old}:\n`, '\n  broker:\n'));
    expect(keysOf(next ?? '', 0)[0]).toBe('server:broker');
    expect(keysOf(next ?? '', 0).slice(1)).toEqual(keysOf(TEXT, 0).slice(1));
  });

  it('leaves a reference to the old name as it is written', () => {
    const [channel] = keysOf(TEXT, 1);
    const old = channel.slice('channel:'.length);
    expect(TEXT).toContain(`'#/channels/${old}'`);
    const next = renamed(TEXT, channel, 'renamedChannel') ?? '';
    expect(next).toContain(`'#/channels/${old}'`);
    expect(next.length - TEXT.length).toBe('renamedChannel'.length - old.length);
  });

  it('names a reusable part, and a part two sections deep', () => {
    const next = renamed(TEXT, 'message:NoteEvent', 'NoteChanged') ?? '';
    expect(next).toContain('\n    NoteChanged:\n');
    expect(findSpecOutlineSpan(buildAsyncApiOutline(next), 'message:NoteChanged')).not.toBeNull();
  });

  it('quotes a name only where the text needs it, and trims the spaces around one', () => {
    const [first] = keysOf(TEXT, 0);
    expect(renamed(TEXT, first, '  eu west  ')).toContain('\n  eu west:\n');
    expect(renamed(TEXT, first, 'a: b')).toContain("\n  'a: b':\n");
    expect(renamed(TEXT, first, '123')).toContain("\n  '123':\n");
    expect(keysOf(renamed(TEXT, first, 'a: b') ?? '', 0)[0]).toBe('server:a: b');
  });

  it('writes over a quoted name whole', () => {
    const quoted =
      "asyncapi: 3.0.0\ninfo:\n  title: T\n  version: 1.0.0\nservers:\n  'old name':\n    host: a.openheaders.io\n    protocol: ws\n";
    expect(renamed(quoted, 'server:old name', 'fresh')).toBe(quoted.replace("'old name':", 'fresh:'));
  });

  it('has no plan for no name, a name of two lines, the name the part has, or one its section holds', () => {
    const [first, second] = keysOf(TEXT, 0);
    expect(renamed(TEXT, first, '   ')).toBeNull();
    expect(renamed(TEXT, first, 'a\nb')).toBeNull();
    expect(renamed(TEXT, first, first.slice('server:'.length))).toBeNull();
    expect(renamed(TEXT, first, second.slice('server:'.length))).toBeNull();
    // Another section's name is free: a server may be named as a channel is.
    expect(renamed(TEXT, first, keysOf(TEXT, 1)[0].slice('channel:'.length))).not.toBeNull();
  });

  it('has no plan for a place that starts no part, or a text that does not parse', () => {
    const at = placeOf(TEXT, keysOf(TEXT, 0)[0]);
    expect(planSpecRename(TEXT, 'asyncapi', 'yaml', at + 1, 'broker')).toBeNull();
    expect(planSpecRename('asyncapi: [3.0.0', 'asyncapi', 'yaml', 0, 'broker')).toBeNull();
  });

  it('has no plan for a text written in JSON, or for a format with a syntax of its own', () => {
    const at = placeOf(TEXT, keysOf(TEXT, 0)[0]);
    expect(planSpecRename(TEXT, 'asyncapi', 'json', at, 'broker')).toBeNull();
    expect(planSpecRename(TEXT, 'graphql', 'yaml', at, 'broker')).toBeNull();
    expect(planSpecRename(TEXT, 'protobuf', 'yaml', at, 'broker')).toBeNull();
  });
});

describe('another text for a plain value of a spec’s text', () => {
  const PATH = ['servers', 'production', 'protocolVersion'];

  function valued(content: string, path: string[], text: string): string | null {
    const plan = planSpecValue(content, 'asyncapi', 'yaml', { path, text });
    return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
  }

  it('writes the value alone, found by the names it is written under', () => {
    expect(valued(NOTE_TOPICS, PATH, '5.1')).toBe(
      NOTE_TOPICS.replace("protocolVersion: '5.0'", "protocolVersion: '5.1'"),
    );
    expect(valued(NOTE_TOPICS, ['operations', 'onNoteEvent', 'summary'], 'A note: changed')).toBe(
      NOTE_TOPICS.replace('summary: A note changed', "summary: 'A note: changed'"),
    );
  });

  it('finds the value in the text as it stands, wherever lines above it have moved it', () => {
    const moved = NOTE_TOPICS.replace(
      'servers:\n',
      'servers:\n  first:\n    host: a.openheaders.io\n    protocol: ws\n',
    );
    expect(moved).not.toBe(NOTE_TOPICS);
    expect(valued(moved, PATH, '5.1')).toBe(moved.replace("protocolVersion: '5.0'", "protocolVersion: '5.1'"));
  });

  it('writes a number plain where the text writes a number, and has no plan there for a text that is none', () => {
    const KEEP_ALIVE = ['servers', 'production', 'bindings', 'mqtt', 'keepAlive'];
    expect(valued(NOTE_TOPICS, KEEP_ALIVE, '90')).toBe(NOTE_TOPICS.replace('keepAlive: 60', 'keepAlive: 90'));
    expect(valued(NOTE_TOPICS, KEEP_ALIVE, 'ninety')).toBeNull();
    expect(valued(NOTE_TOPICS, KEEP_ALIVE, '60')).toBeNull();
    // A string stays one: a number typed over it is written quoted.
    expect(valued(NOTE_TOPICS, PATH, '5')).toBe(NOTE_TOPICS.replace("protocolVersion: '5.0'", "protocolVersion: '5'"));
  });

  it('has no plan for the text the value says, a value the text does not write plain, or a text that does not parse', () => {
    expect(valued(NOTE_TOPICS, PATH, '5.0')).toBeNull();
    expect(valued(NOTE_TOPICS, ['servers', 'production', 'bindings', 'mqtt'], 'x')).toBeNull();
    expect(valued(NOTE_TOPICS, ['servers', 'production'], 'x')).toBeNull();
    expect(valued(NOTE_TOPICS, ['servers', 'nowhere', 'title'], 'x')).toBeNull();
    expect(valued('asyncapi: [3.0.0', ['asyncapi'], 'x')).toBeNull();
  });

  it('has no plan for a text written in JSON, or for a format with a syntax of its own', () => {
    const value = { path: PATH, text: '5.1' };
    expect(planSpecValue(NOTE_TOPICS, 'asyncapi', 'json', value)).toBeNull();
    expect(planSpecValue(NOTE_TOPICS, 'graphql', 'yaml', value)).toBeNull();
    expect(planSpecValue(NOTE_TOPICS, 'protobuf', 'yaml', value)).toBeNull();
  });
});

function outlineOf(content: string) {
  const groups = buildAsyncApiOutline(content);
  if (groups === null) throw new Error('the text does not parse');
  return groups;
}

function removal(content: string, outlineKey: string) {
  return planSpecRemoval(content, 'asyncapi', 'yaml', outlineOf(content), outlineKey);
}

function removed(content: string, outlineKey: string): string | null {
  const plan = removal(content, outlineKey);
  return plan === null ? null : content.slice(0, plan.offset) + content.slice(plan.end);
}

/** The lines of `content` from the one that starts with `first` up to the one that starts with `next`. */
function linesFrom(content: string, first: string, next: string): string {
  const start = content.indexOf(`\n${first}`) + 1;
  const end = content.indexOf(`\n${next}`, start) + 1;
  if (start === 0 || end === 0) throw new Error(`the text has no ${first} before ${next}`);
  return content.slice(start, end);
}

/** The chain of outline keys a caret stands in, in the outline of the text it is a place of. */
const chainAt = (content: string, offset: number): string[] =>
  specOutlinePartAt(outlineOf(content), offset)?.chain ?? [];

const SMALL = [
  'asyncapi: 3.0.0',
  'info:',
  '  title: T',
  '  version: 1.0.0',
  '',
  'servers:',
  '  only:',
  '    host: a.openheaders.io',
  '    protocol: ws',
  '',
  'channels:',
  '  notes:',
  '    address: notes',
  '',
  'components:',
  '  schemas:',
  '    Note:',
  '      type: object',
  '',
].join('\n');

describe('a part taken out of a spec’s text', () => {
  it('takes the part’s own lines, from its key’s line to its last, and nothing else', () => {
    const lines = linesFrom(NOTE_TOPICS, '  production:', '  development:');
    expect(lines.split('\n').length).toBeGreaterThan(10);
    expect(removed(NOTE_TOPICS, 'server:production')).toBe(NOTE_TOPICS.replace(lines, ''));
    // The last part of a section that keeps another, and a part two sections deep.
    expect(removed(NOTE_TOPICS, 'server:development')).toBe(
      NOTE_TOPICS.replace(linesFrom(NOTE_TOPICS, '  development:', 'channels:'), ''),
    );
    expect(removed(NOTE_TOPICS, 'component:securitySchemes:userPassword')).toBe(
      NOTE_TOPICS.replace(linesFrom(NOTE_TOPICS, '    userPassword:', '    clientCertificate:'), ''),
    );
  });

  it('leaves every reference to the part as it is written', () => {
    const next = removed(NOTE_TOPICS, 'channel:noteEvents') ?? '';
    expect(next).not.toContain('\n  noteEvents:\n');
    expect(next).toContain("$ref: '#/channels/noteEvents'");
  });

  it('takes a section’s key line with its last part, and the section’s own holder with its last kind', () => {
    // The one server variable: its kind's line goes, `components:` stays for the kinds it still holds.
    expect(removed(NOTE_TOPICS, 'component:serverVariables:region')).toBe(
      NOTE_TOPICS.replace(linesFrom(NOTE_TOPICS, '  serverVariables:', '  parameters:'), ''),
    );
    // The one schema of the one kind: `components:` goes with it.
    expect(removed(SMALL, 'schema:Note')).toBe(SMALL.slice(0, SMALL.indexOf('\ncomponents:')));
    // A key left with nothing under it would be an error to the rules: none is left.
    expect(removed(SMALL, 'server:only')).not.toMatch(/servers:/);
  });

  it('leaves one blank line where two would stand, and no blank line at the text’s end', () => {
    expect(removed(SMALL, 'server:only')).toBe(
      SMALL.replace('servers:\n  only:\n    host: a.openheaders.io\n    protocol: ws\n\n', ''),
    );
    expect(removed(SMALL, 'channel:notes')).toBe(SMALL.replace('channels:\n  notes:\n    address: notes\n\n', ''));
    expect(removed(SMALL, 'schema:Note')?.endsWith('    address: notes\n')).toBe(true);
    // A blank line on one side alone stays.
    const next = removed(TEXT, 'server:development') ?? '';
    expect(next).toContain('    description: Public broker\n\nchannels:\n');
  });

  it('leaves a text that parses, with every other part where the outline had it', () => {
    for (const text of [TEXT, NOTE_TOPICS, SMALL]) {
      const keys = outlineOf(text).flatMap((group) => [
        ...group.children.filter((node) => node.kind !== 'group'),
        ...group.children.filter((node) => node.kind === 'group').flatMap((kind) => kind.children),
      ]);
      expect(keys.length).toBeGreaterThan(2);
      for (const { key } of keys) {
        const next = removed(text, key);
        if (next === null) throw new Error(`no plan for ${key}`);
        const left = outlineOf(next)
          .flatMap((group) => [group, ...group.children, ...group.children.flatMap((kind) => kind.children)])
          .filter((node) => node.offset !== null)
          .map((node) => node.key);
        expect(left).not.toContain(key);
        expect(next.length).toBeLessThan(text.length);
      }
    }
  });

  it('says where the caret stands after: on the nearest group above that still stands, in no part', () => {
    const cases: Array<[string, string, string[]]> = [
      [NOTE_TOPICS, 'server:production', ['servers']],
      [NOTE_TOPICS, 'operation:missing', []],
      [NOTE_TOPICS, 'asyncOperation:sendCreateNote', ['operations']],
      [NOTE_TOPICS, 'component:securitySchemes:clientCertificate', ['components', 'components:securitySchemes']],
      [NOTE_TOPICS, 'component:serverVariables:region', ['components']],
      [TEXT, 'message:CreateNote', ['components', 'components:messages']],
      [SMALL, 'schema:Note', []],
      [SMALL, 'server:only', []],
    ];
    for (const [text, key, chain] of cases) {
      const plan = removal(text, key);
      if (key === 'operation:missing') {
        expect(plan).toBeNull();
        continue;
      }
      if (plan === null) throw new Error(`no plan for ${key}`);
      expect(plan.caret).toBeLessThanOrEqual(plan.offset);
      const next = text.slice(0, plan.offset) + text.slice(plan.end);
      // In the text left, and in the text as it was until the text left is read.
      expect(chainAt(next, plan.caret)).toEqual(chain);
      if (chain.length > 0) expect(chainAt(text, plan.caret)).toEqual(chain);
    }
  });

  it('has no plan for a group, a key the outline does not hold, or a text that does not parse', () => {
    expect(removal(NOTE_TOPICS, 'servers')).toBeNull();
    expect(removal(NOTE_TOPICS, 'components:schemas')).toBeNull();
    expect(removal(NOTE_TOPICS, 'server:nowhere')).toBeNull();
    expect(planSpecRemoval('asyncapi: [3.0.0', 'asyncapi', 'yaml', outlineOf(TEXT), 'server:production')).toBeNull();
  });

  it('has no plan for a text written in JSON, or for a format with a syntax of its own', () => {
    const groups = outlineOf(TEXT);
    expect(planSpecRemoval(TEXT, 'asyncapi', 'json', groups, 'server:production')).toBeNull();
    expect(planSpecRemoval(TEXT, 'graphql', 'yaml', groups, 'server:production')).toBeNull();
    expect(planSpecRemoval(TEXT, 'protobuf', 'yaml', groups, 'server:production')).toBeNull();
  });
});

describe('an entry taken out of a YAML text', () => {
  function taken(content: string, key: string): string | null {
    const root = parseYamlRoot(content);
    if (root === null) throw new Error('the text does not parse');
    const plan = planYamlRemoval(content, root, content.indexOf(`${key}:`));
    return plan === null ? null : content.slice(0, plan.offset) + content.slice(plan.end);
  }

  it('takes a value written on the key’s own line, a block scalar, and a comment that ends the entry’s line', () => {
    expect(taken('a: 1\nb: 2\nc: 3\n', 'b')).toBe('a: 1\nc: 3\n');
    expect(taken('a: 1\nb: 2 # two\nc: 3\n', 'b')).toBe('a: 1\nc: 3\n');
    expect(taken('a: 1\nb: |\n  two\n  lines\nc: 3\n', 'b')).toBe('a: 1\nc: 3\n');
    expect(taken('a: 1\nb:\nc: 3\n', 'b')).toBe('a: 1\nc: 3\n');
    expect(taken('a: 1\nb: {x: 1,\n  y: 2}\nc: 3\n', 'b')).toBe('a: 1\nc: 3\n');
  });

  it('takes the last entry of a text that ends with no line break', () => {
    expect(taken('a: 1\nb:\n  x: 1', 'b')).toBe('a: 1\n');
    expect(taken('a: 1\nb: 2', 'b')).toBe('a: 1\n');
  });

  it('leaves a comment above the entry, and takes one written under it', () => {
    expect(taken('a: 1\n# about b\nb:\n  x: 1\n  # under b\nc: 3\n', 'b')).toBe('a: 1\n# about b\nc: 3\n');
  });

  it('takes the entry above with an only entry, as far up as one would be left with nothing', () => {
    expect(taken('a: 1\nb:\n  c:\n    d: 1\n', 'd')).toBe('a: 1\n');
    expect(taken('a: 1\nb:\n  c:\n    d: 1\n  e: 2\n', 'd')).toBe('a: 1\nb:\n  e: 2\n');
  });

  it('writes a text with CRLF line ends as it was, less the entry', () => {
    expect(taken('a: 1\r\n\r\nb:\r\n  x: 1\r\n\r\nc: 3\r\n', 'b')).toBe('a: 1\r\n\r\nc: 3\r\n');
  });

  it('has no plan in a flow collection, on a sequence’s line, for a mapping’s only entry nothing names, or where an alias would be left', () => {
    expect(taken('a: {b: 1, c: 2}\n', 'b')).toBeNull();
    expect(taken('a: {\n  b: 1,\n  c: 2\n}\nd: 4\n', 'b')).toBeNull();
    expect(taken('a:\n  - b: 1\n    c: 2\n', 'b')).toBeNull();
    expect(taken('a:\n  - b: 1\n', 'b')).toBeNull();
    expect(taken('a: 1\n', 'a')).toBeNull();
    expect(taken('a: &one\n  x: 1\nb: *one\n', 'a')).toBeNull();
    expect(taken('a: 1\nb: 2\n', 'z')).toBeNull();
  });

  it('takes an entry of a mapping a sequence lists once its key starts a line', () => {
    expect(taken('a:\n  - b: 1\n    c: 2\n', 'c')).toBe('a:\n  - b: 1\n');
  });
});
