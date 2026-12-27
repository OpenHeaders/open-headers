/**
 * A part's name written anew — the stretches of the text a spec's page
 * asks its tab to write over.
 *
 * Pins the contract: the part is the one that starts where its outline
 * row says; its key is written, quoted where the text needs it, and
 * with it every reference of the text that goes through the part, as
 * stretches in the text's order that share no place; nothing else of
 * the text moves, and the plan says where the part's name starts before
 * the write and after; no plan for no name, the same name, a name
 * its section holds, a place that starts no part, a text that does not
 * parse, a text written in JSON and a format with no page. A plain
 * value given another text is found by the names it is written under,
 * in the text as it stands, and its stretch alone is written; one said
 * to take lines is written as a text, a block under its key where it
 * is given lines. A part a
 * list of names is to name is written as the list's last item, a
 * reference, the list's key with it where the part writes none yet;
 * one it is to name no longer loses the lines of the item that is that
 * reference, the key with its last, and the caret is left on the key
 * the list is written under. A part a list holds — a server, a tag, a
 * security requirement of an OpenAPI text — is taken out as the item it
 * is: its own lines, the list's key with its last. A word a list of plain values is to hold
 * — a property's name among those its schema requires — is written as
 * the list's last item in the style the list stands in, its key with it
 * where the text writes none yet, and is taken out as the item that
 * says it, the key with its last; the caret is left in the part. A
 * value among those a schema allows joins and leaves its list the same
 * way, written plain where the member says it is a number. Whose an
 * operation's ways to sign in are is said by its own list alone: an
 * empty one for none, the document's ways written out for its own, and
 * the list gone with its key for the document's — written as the
 * operation's last lines, over the list's own, or taken out, the caret
 * left in the operation. A scheme a way to sign in is to need is
 * written as the way's last line, and one a list of ways is to take as
 * a way of its own as the list's last; one a way is to need no longer
 * loses its own lines — the first of a way's, up to the scheme after
 * it — the way with its last scheme, the list's key with its last way,
 * and the caret is left in the way while it stands. A scope a way asks
 * of a scheme joins the scheme's list as a word joins any, on the line
 * of the way's `- ` too; the last one taken out leaves the scheme
 * asking none, its name still there, and the caret on that name. The
 * content type a body of an OpenAPI text is written under is named anew
 * as a part is — its key, quoted where the text needs it, with every
 * reference through it — found by the names it is written under; no
 * plan for a place that is no content type's, a name the body is
 * offered in already, and where a page names no entry by itself. The
 * status a response of an operation is written under is named anew the
 * same way, quoted as the text quotes a code; no plan for a text that
 * is no status, and for a reusable response's name. A response an
 * operation is to hold is written under its status as the last of the
 * operation's responses, saying its description — what HTTP calls the
 * status, selected; one it is to hold no longer loses its own lines,
 * and the caret is left on the key of the operation's responses. No
 * plan for a status the operation says a response under already, one it
 * says none under, its last response, a text that is no status, a place
 * that is no response of an operation, and a map a page cannot change
 * by itself. A parameter an operation or a path item of an OpenAPI text
 * is to hold is written in place as the last item of its list, the
 * list's key with it where the text writes none yet: its name, where a
 * call carries it — a header where it is given among the headers, the
 * path where the address has the name in braces, the query otherwise —
 * and a schema that is a string, selected. No plan for a name the list
 * holds a parameter under already in that place, written in place or
 * through a reference, a text HTTP writes no header as, a place that is
 * no such list, and a list a page cannot change by itself. A reusable
 * parameter such a list is to name is written as a reference, its last
 * item; no plan for one it names already, a pointer to no reusable
 * parameter the text holds, and a reference to take out. An example a
 * content type is to give is written under its name as the last of
 * those it names, the map's key with its first, saying an empty value;
 * where the content type gave its one with no name, that one is written
 * under a name too, saying what it said, and the new one beside it. One
 * it is to give no longer loses its own lines, the map's key with its
 * last. No plan for a text that is no name, a name taken, a content
 * type that gives its examples both ways, and a map a page cannot
 * change by itself. A parameter's and a header's examples are written,
 * named and taken out the same way, a parameter's under its item of a
 * list. An example's value is written anew whole: the lines
 * of its entry written over by what the JSON says, as the text's syntax
 * writes it; no plan for the value the text says already, a text that
 * is no JSON, a place that holds no data, and a value the text does not
 * write.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import { buildOpenApiOutline } from '@openheaders/ui/workbench/components/specs/openapi-outline';
import { findSpecOutlineSpan } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { specOutlinePartAt } from '@openheaders/ui/workbench/components/specs/spec-outline-part';
import {
  planSpecData,
  planSpecEntry,
  planSpecItem,
  planSpecListed,
  planSpecMember,
  planSpecName,
  planSpecRemoval,
  planSpecRename,
  planSpecScheme,
  planSpecValue,
  planSpecWays,
} from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import { planYamlEntryRemoval, planYamlRemoval } from '@openheaders/ui/workbench/components/specs/yaml-remove';
import { describe, expect, it } from 'vitest';
import { NOTE_SCHEMAS } from '../../__fixtures__/asyncapi-note-schemas';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const TEXT = ASYNCAPI_30_MQTT_SCAFFOLD;

function placeOf(content: string, outlineKey: string): number {
  const span = findSpecOutlineSpan(buildAsyncApiOutline(content), outlineKey);
  if (span === null) throw new Error(`the outline has no ${outlineKey}`);
  return span.offset;
}

const renaming = (content: string, outlineKey: string, name: string) =>
  planSpecRename(content, 'asyncapi', 'yaml', placeOf(content, outlineKey), name);

/** The text with the part named anew: every stretch of the plan written, as the tab writes them in one edit. */
function renamed(content: string, outlineKey: string, name: string): string | null {
  const plan = renaming(content, outlineKey, name);
  if (plan === null) return null;
  return [...plan.stretches]
    .reverse()
    .reduce((text, { offset, end, text: next }) => text.slice(0, offset) + next + text.slice(end), content);
}

const keysOf = (content: string, group: number): string[] =>
  (buildAsyncApiOutline(content)?.[group].children ?? []).map((node) => node.key);

describe('another name for a part of a spec’s text', () => {
  it('writes the key alone for a part nothing refers to: the part keeps its lines and its place', () => {
    const [first] = keysOf(TEXT, 0);
    const old = first.slice('server:'.length);
    const next = renamed(TEXT, first, 'broker');
    expect(next).toBe(TEXT.replace(`\n  ${old}:\n`, '\n  broker:\n'));
    expect(keysOf(next ?? '', 0)[0]).toBe('server:broker');
    expect(keysOf(next ?? '', 0).slice(1)).toEqual(keysOf(TEXT, 0).slice(1));
  });

  it('writes with the key every reference to the part, and nothing else of the text', () => {
    const [channel] = keysOf(TEXT, 1);
    const old = channel.slice('channel:'.length);
    const uses = TEXT.split(`'#/channels/${old}'`).length - 1;
    expect(uses).toBeGreaterThan(0);
    const next = renamed(TEXT, channel, 'renamedChannel') ?? '';
    expect(next).toBe(
      TEXT.replace(`\n  ${old}:\n`, '\n  renamedChannel:\n').replaceAll(
        `'#/channels/${old}'`,
        "'#/channels/renamedChannel'",
      ),
    );
    expect(renaming(TEXT, channel, 'renamedChannel')?.stretches).toHaveLength(uses + 1);
  });

  it('writes the references into a part with it: an operation’s message of a channel named anew', () => {
    const next = renamed(NOTE_TOPICS, 'channel:noteCommands', 'commands') ?? '';
    expect(NOTE_TOPICS).toContain("'#/channels/noteCommands/messages/createNote'");
    expect(next).toContain("      $ref: '#/channels/commands'\n");
    expect(next).toContain("      - $ref: '#/channels/commands/messages/createNote'\n");
    expect(next).not.toContain('noteCommands');
    // A reference to another file names no part of this text.
    expect(next).toContain("'shared.yaml#/Ping'");
  });

  it('names a reusable part, and a part two sections deep, with the references above it', () => {
    const next = renamed(TEXT, 'message:NoteEvent', 'NoteChanged') ?? '';
    expect(next).toContain('\n    NoteChanged:\n');
    expect(findSpecOutlineSpan(buildAsyncApiOutline(next), 'message:NoteChanged')).not.toBeNull();
    expect(next).toContain("'#/components/messages/NoteChanged'");
    expect(next).not.toContain("'#/components/messages/NoteEvent'");
    // A schema of the same name is another part: its references stay.
    expect(next).toContain("'#/components/schemas/NoteEvent'");
  });

  it('says its stretches in the order the text writes them, none sharing a place with another', () => {
    const plan = renaming(TEXT, 'message:NoteEvent', 'NoteChanged');
    const stretches = plan?.stretches ?? [];
    expect(stretches.length).toBeGreaterThan(1);
    stretches.slice(1).forEach((stretch, index) => {
      expect(stretch.offset).toBeGreaterThanOrEqual(stretches[index].end);
    });
    // The key is among them, after the references the text writes above the part.
    const key = placeOf(TEXT, 'message:NoteEvent');
    expect(stretches.findIndex((stretch) => stretch.offset === key)).toBeGreaterThan(0);
  });

  it('says where the part’s name starts before the write and after: a reference above it grows or shrinks', () => {
    const at = placeOf(TEXT, 'message:NoteEvent');
    const above = TEXT.slice(0, at).split("'#/components/messages/NoteEvent'").length - 1;
    expect(above).toBeGreaterThan(0);
    const longer = renaming(TEXT, 'message:NoteEvent', 'NoteEventChanged');
    expect(longer?.caret).toEqual({ from: at, to: at + above * 'Changed'.length });
    expect(placeOf(renamed(TEXT, 'message:NoteEvent', 'NoteEventChanged') ?? '', 'message:NoteEventChanged')).toBe(
      longer?.caret.to,
    );
    const shorter = renaming(TEXT, 'message:NoteEvent', 'Note');
    expect(shorter?.caret).toEqual({ from: at, to: at - above * 'Event'.length });
    expect(placeOf(renamed(TEXT, 'message:NoteEvent', 'Note') ?? '', 'message:Note')).toBe(shorter?.caret.to);
    // A part whose references all stand below it keeps its place.
    const [channel] = keysOf(TEXT, 1);
    const below = renaming(TEXT, channel, 'renamedChannel');
    expect(below?.caret).toEqual({ from: placeOf(TEXT, channel), to: placeOf(TEXT, channel) });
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

describe('another text for a value of a spec’s text that takes lines', () => {
  const PATH = ['info', 'description'];
  const LINES = 'Live changes to notes.\n\n- created\n- deleted';

  function texted(content: string, path: string[], text: string): string | null {
    const plan = planSpecValue(content, 'asyncapi', 'yaml', { path, text, lines: true });
    return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
  }

  it('writes lines as a block under the value’s key, found by the names it is written under', () => {
    expect(texted(NOTE_TOPICS, PATH, LINES)).toBe(
      NOTE_TOPICS.replace(
        '  description: Live changes to notes.\n',
        '  description: |-\n    Live changes to notes.\n\n    - created\n    - deleted\n',
      ),
    );
    expect(texted(NOTE_TOPICS, ['servers', 'production', 'description'], 'Public\nbroker')).toBe(
      NOTE_TOPICS.replace('    description: Public broker\n', '    description: |-\n      Public\n      broker\n'),
    );
  });

  it('writes one line over the value’s stretch alone, as any plain value is written', () => {
    expect(texted(NOTE_TOPICS, PATH, 'Every change: live')).toBe(
      NOTE_TOPICS.replace('description: Live changes to notes.', "description: 'Every change: live'"),
    );
  });

  it('is asked for by the value: lines given to a value not said to take them have no plan', () => {
    expect(planSpecValue(NOTE_TOPICS, 'asyncapi', 'yaml', { path: PATH, text: LINES })).toBeNull();
    expect(planSpecValue(NOTE_TOPICS, 'asyncapi', 'yaml', { path: PATH, text: LINES, lines: false })).toBeNull();
  });

  it('has no plan where the text writes no string, for the text the value says, or a text that does not parse', () => {
    expect(texted(NOTE_TOPICS, ['servers', 'production', 'bindings', 'mqtt', 'keepAlive'], '90')).toBeNull();
    expect(texted(NOTE_TOPICS, ['servers', 'production'], 'x')).toBeNull();
    expect(texted(NOTE_TOPICS, PATH, 'Live changes to notes.')).toBeNull();
    expect(texted('asyncapi: [3.0.0', ['asyncapi'], 'x\ny')).toBeNull();
  });

  it('has no plan for a text written in JSON, or for a format with a syntax of its own', () => {
    const value = { path: PATH, text: LINES, lines: true };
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

describe('a tag an AsyncAPI text lists as its own taken out of it', () => {
  it('takes the item’s own lines, and the list’s key with its last', () => {
    expect(removed(NOTE_TOPICS, 'tag:presence')).toBe(
      NOTE_TOPICS.replace('    - name: presence\n      description: Who is online\n', ''),
    );
    expect(removed(NOTE_TOPICS, 'tag:notes')).toBe(NOTE_TOPICS.replace("    - $ref: '#/components/tags/notes'\n", ''));
    const lone = 'asyncapi: 2.6.0\ninfo:\n  title: T\n  version: 1.0.0\ntags:\n  - name: notes\nchannels: {}\n';
    expect(removed(lone, 'tag:notes')).toBe(lone.replace('tags:\n  - name: notes\n', ''));
  });
});

describe('a part a list holds taken out of a spec’s text', () => {
  const httpOutline = (content: string) => {
    const groups = buildOpenApiOutline(content);
    if (groups === null) throw new Error('the text does not parse');
    return groups;
  };
  const httpRemoval = (content: string, outlineKey: string) =>
    planSpecRemoval(content, 'openapi-3.1', 'yaml', httpOutline(content), outlineKey);
  const httpRemoved = (content: string, outlineKey: string): string | null => {
    const plan = httpRemoval(content, outlineKey);
    return plan === null ? null : content.slice(0, plan.offset) + content.slice(plan.end);
  };
  const ONE_EACH = [
    'openapi: 3.1.0',
    'info:',
    '  title: T',
    '  version: 1.0.0',
    'servers:',
    '  - url: https://api.openheaders.io',
    '    description: Production',
    'tags:',
    '  - name: notes',
    'paths:',
    '  /notes:',
    '    get:',
    '      summary: List notes',
    'security:',
    '  - bearerAuth: []',
    '',
  ].join('\n');

  it('takes the item’s own lines, from the line of its mark to its last, and nothing else', () => {
    // The last server of two, and the first: one that says lines of its own under it.
    expect(httpRemoved(NOTES_HTTP, 'server:1')).toBe(
      NOTES_HTTP.replace('  - url: http://localhost:3000/v2\n    description: Local playground\n', ''),
    );
    const first = linesFrom(NOTES_HTTP, '  - url: https://{region}', '  - url: http://localhost');
    expect(first.split('\n').length).toBeGreaterThan(6);
    expect(httpRemoved(NOTES_HTTP, 'server:0')).toBe(NOTES_HTTP.replace(first, ''));
    expect(httpRemoved(NOTES_HTTP, 'tag:account')).toBe(
      NOTES_HTTP.replace('  - name: account\n    description: The signed-in person\n', ''),
    );
    expect(httpRemoved(NOTES_HTTP, 'security:1')).toBe(NOTES_HTTP.replace("  - oauth2: ['notes:read']\n", ''));
  });

  it('takes the list’s key with its last item, so no key is left with nothing under it', () => {
    expect(httpRemoved(ONE_EACH, 'server:0')).toBe(
      ONE_EACH.replace('servers:\n  - url: https://api.openheaders.io\n    description: Production\n', ''),
    );
    expect(httpRemoved(ONE_EACH, 'tag:notes')).toBe(ONE_EACH.replace('tags:\n  - name: notes\n', ''));
    expect(httpRemoved(ONE_EACH, 'security:0')).toBe(ONE_EACH.replace('security:\n  - bearerAuth: []\n', ''));
  });

  it('leaves a text that parses, with every other part where the outline had it', () => {
    for (const key of ['server:0', 'server:1', 'tag:notes', 'tag:account', 'security:0', 'security:1']) {
      const next = httpRemoved(NOTES_HTTP, key);
      if (next === null) throw new Error(`no plan for ${key}`);
      const [kind] = key.split(':');
      const held = (content: string) =>
        httpOutline(content)
          .flatMap((group) => group.children)
          .filter((node) => node.key.startsWith(`${kind}:`)).length;
      expect(held(next), key).toBe(held(NOTES_HTTP) - 1);
      expect(httpOutline(next).flatMap((group) => group.children).length).toBe(
        httpOutline(NOTES_HTTP).flatMap((group) => group.children).length - 1,
      );
    }
  });

  it('says where the caret stands after: on the list’s group while it stands, at the text’s start once it is gone', () => {
    const chain = (content: string, offset: number) => specOutlinePartAt(httpOutline(content), offset)?.chain ?? [];
    const kept = httpRemoval(NOTES_HTTP, 'server:1');
    if (kept === null) throw new Error('no plan for the server');
    expect(chain(NOTES_HTTP, kept.caret)).toEqual(['servers']);
    const gone = httpRemoval(ONE_EACH, 'server:0');
    expect(gone?.caret).toBe(0);
  });

  it('takes an operation out as the entry it is, and its path with a path’s only operation', () => {
    const post = linesFrom(NOTES_HTTP, '    post:', '  /notes/{noteId}:');
    expect(httpRemoved(NOTES_HTTP, 'operation:/notes:post')).toBe(NOTES_HTTP.replace(post, '\n'));
    expect(httpRemoved(ONE_EACH, 'operation:/notes:get')).toBe(
      ONE_EACH.replace('paths:\n  /notes:\n    get:\n      summary: List notes\n', ''),
    );
  });

  it('has no plan for an item of a list written on one line: the text would have to be written anew', () => {
    const flow = ONE_EACH.replace(
      'servers:\n  - url: https://api.openheaders.io\n    description: Production\n',
      'servers: [{ url: https://api.openheaders.io }]\n',
    );
    expect(httpOutline(flow)[0].children.map((node) => node.key)).toEqual(['server:0']);
    expect(httpRemoval(flow, 'server:0')).toBeNull();
  });
});

describe('a part a list of a spec’s text names from now on, or no longer', () => {
  const SEND = ['operations', 'sendCreateNote', 'messages'];
  const RECEIVE = ['operations', 'onNoteEvent', 'messages'];
  const CREATE = '#/channels/noteCommands/messages/createNote';
  const PING = '#/channels/noteCommands/messages/ping';
  const EVENT = '#/channels/noteEvents/messages/noteEvent';

  const plan = (content: string, path: string[], written: string, listed: boolean) =>
    planSpecListed(content, 'asyncapi', 'yaml', { path, written, listed });

  function listed(content: string, path: string[], written: string): string | null {
    const asked = plan(content, path, written, true);
    if (asked === null) return null;
    if (asked.kind !== 'add') throw new Error('a part to list was planned as lines to take');
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.offset);
  }

  function unlisted(content: string, path: string[], written: string): string | null {
    const asked = plan(content, path, written, false);
    if (asked === null) return null;
    if (asked.kind !== 'take') throw new Error('a part to take out was planned as lines to write');
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.end);
  }

  it('writes a reference to the part as the list’s last item, quoted, where the part writes the list', () => {
    expect(listed(NOTE_TOPICS, SEND, PING)).toBe(
      NOTE_TOPICS.replace(`      - $ref: '${CREATE}'\n`, `      - $ref: '${CREATE}'\n      - $ref: '${PING}'\n`),
    );
    expect(listed(NOTE_TOPICS, ['channels', 'noteEvents', 'servers'], '#/servers/development')).toBe(
      NOTE_TOPICS.replace(
        "      - $ref: '#/servers/production'\n",
        "      - $ref: '#/servers/production'\n      - $ref: '#/servers/development'\n",
      ),
    );
  });

  it('writes the list’s key with it, as the part’s last lines, where the part writes none yet', () => {
    const was = "    traits:\n      - $ref: '#/components/operationTraits/delivered'\n";
    expect(listed(NOTE_TOPICS, RECEIVE, EVENT)).toBe(
      NOTE_TOPICS.replace(was, `${was}    messages:\n      - $ref: '${EVENT}'\n`),
    );
    const last = "        payload:\n          $ref: 'shared.yaml#/Ping'\n";
    expect(listed(NOTE_TOPICS, ['channels', 'noteCommands', 'servers'], '#/servers/production')).toBe(
      NOTE_TOPICS.replace(last, `${last}    servers:\n      - $ref: '#/servers/production'\n`),
    );
  });

  it('leaves the reference selected, inside the part that lists it', () => {
    const asked = plan(NOTE_TOPICS, RECEIVE, EVENT, true);
    if (asked?.kind !== 'add') throw new Error('no plan to list the message');
    const next = listed(NOTE_TOPICS, RECEIVE, EVENT) ?? '';
    expect(next.slice(asked.plan.selectionStart, asked.plan.selectionEnd)).toBe(`'${EVENT}'`);
    expect(chainAt(next, asked.plan.selectionStart)).toEqual(['operations', 'asyncOperation:onNoteEvent']);
  });

  it('takes the lines of the item that is the reference, and the list’s key with its last', () => {
    const both = listed(NOTE_TOPICS, SEND, PING) ?? '';
    expect(unlisted(both, SEND, CREATE)).toBe(both.replace(`      - $ref: '${CREATE}'\n`, ''));
    expect(unlisted(both, SEND, PING)).toBe(NOTE_TOPICS);
    expect(unlisted(NOTE_TOPICS, SEND, CREATE)).toBe(
      NOTE_TOPICS.replace(`    messages:\n      - $ref: '${CREATE}'\n    reply:\n`, '    reply:\n'),
    );
    expect(unlisted(NOTE_TOPICS, ['channels', 'noteEvents', 'servers'], '#/servers/production')).toBe(
      NOTE_TOPICS.replace("    servers:\n      - $ref: '#/servers/production'\n", ''),
    );
  });

  it('takes a part back out as it was written in: the text is the one before', () => {
    for (const [path, written] of [
      [SEND, PING],
      [RECEIVE, EVENT],
      [['channels', 'noteEvents', 'servers'], '#/servers/development'],
      [['channels', 'noteCommands', 'servers'], '#/servers/production'],
    ] as const) {
      const next = listed(NOTE_TOPICS, [...path], written);
      if (next === null) throw new Error(`no plan to list ${written}`);
      expect(unlisted(next, [...path], written), written).toBe(NOTE_TOPICS);
    }
  });

  it('says where the caret stands once an item is gone: on the key the list is written under, in the part', () => {
    const cases: Array<[string[], string, string]> = [
      [SEND, CREATE, 'asyncOperation:sendCreateNote'],
      [['channels', 'noteEvents', 'servers'], '#/servers/production', 'channel:noteEvents'],
    ];
    for (const [path, written, key] of cases) {
      const asked = plan(NOTE_TOPICS, path, written, false);
      if (asked?.kind !== 'take') throw new Error(`no plan to take ${written} out`);
      expect(asked.plan.caret).toBe(placeOf(NOTE_TOPICS, key));
      expect(asked.plan.caret).toBeLessThan(asked.plan.offset);
      const next = NOTE_TOPICS.slice(0, asked.plan.offset) + asked.plan.text + NOTE_TOPICS.slice(asked.plan.end);
      expect(chainAt(next, asked.plan.caret).at(-1)).toBe(key);
      expect(chainAt(NOTE_TOPICS, asked.plan.caret).at(-1)).toBe(key);
    }
  });

  it('takes the first of a reference a list holds twice, and one that names no part as any other', () => {
    const twice = NOTE_TOPICS.replace(
      `      - $ref: '${CREATE}'\n`,
      `      - $ref: '${CREATE}'\n      - $ref: 'shared.yaml#/Ping'\n      - $ref: '${CREATE}'\n`,
    );
    const once = unlisted(twice, SEND, CREATE) ?? '';
    expect(once).toBe(twice.replace(`      - $ref: '${CREATE}'\n`, ''));
    expect(unlisted(once, SEND, 'shared.yaml#/Ping')).toBe(NOTE_TOPICS);
  });

  it('finds the list in the text as it stands, wherever lines above it have moved it', () => {
    const moved = NOTE_TOPICS.replace(
      'servers:\n',
      'servers:\n  first:\n    host: a.openheaders.io\n    protocol: ws\n',
    );
    expect(moved).not.toBe(NOTE_TOPICS);
    expect(listed(moved, SEND, PING)).toBe(
      moved.replace(`      - $ref: '${CREATE}'\n`, `      - $ref: '${CREATE}'\n      - $ref: '${PING}'\n`),
    );
  });

  it('has no plan for a part the list names already, a reference it does not hold, or a part that is not there', () => {
    expect(plan(NOTE_TOPICS, SEND, CREATE, true)).toBeNull();
    expect(plan(NOTE_TOPICS, SEND, PING, false)).toBeNull();
    expect(plan(NOTE_TOPICS, RECEIVE, EVENT, false)).toBeNull();
    expect(plan(NOTE_TOPICS, ['operations', 'nowhere', 'messages'], EVENT, true)).toBeNull();
  });

  it('has no plan for a list written in flow style, or under a part written so', () => {
    const flow = NOTE_TOPICS.replace(
      `    messages:\n      - $ref: '${CREATE}'\n`,
      `    messages: [{ $ref: '${CREATE}' }]\n`,
    );
    expect(flow).not.toBe(NOTE_TOPICS);
    expect(plan(flow, SEND, PING, true)).toBeNull();
    expect(plan(flow, SEND, CREATE, false)).toBeNull();
    const bare = `${NOTE_TOPICS}  channels:\n    quiet: {}\n`;
    expect(plan(bare, ['components', 'channels', 'quiet', 'servers'], '#/servers/production', true)).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format with a syntax of its own', () => {
    expect(
      planSpecListed('asyncapi: [3.0.0', 'asyncapi', 'yaml', { path: SEND, written: PING, listed: true }),
    ).toBeNull();
    const ask = { path: SEND, written: PING, listed: true };
    expect(planSpecListed(NOTE_TOPICS, 'asyncapi', 'json', ask)).toBeNull();
    expect(planSpecListed(NOTE_TOPICS, 'graphql', 'yaml', ask)).toBeNull();
    expect(planSpecListed(NOTE_TOPICS, 'openapi-3.1', 'yaml', ask)).toBeNull();
    // A text that declares no version takes no item either: nothing says how it writes one.
    const undeclared = NOTE_TOPICS.replace('asyncapi: 3.0.0\n', '');
    expect(undeclared).not.toBe(NOTE_TOPICS);
    expect(planSpecListed(undeclared, 'asyncapi', 'yaml', ask)).toBeNull();
  });
});

describe('a word a list of plain values of a spec’s text holds from now on, or no longer', () => {
  const WS = ASYNCAPI_30_WEBSOCKET_SCAFFOLD;
  // A reusable schema that lists what it requires in flow style, and one that lists nothing yet.
  const NOTE = ['components', 'schemas', 'Note', 'required'];
  const IMPLIED = ['components', 'schemas', 'Implied', 'required'];
  // A message that writes its payload in place, and lists what it requires as lines.
  const SUBSCRIBE = ['components', 'messages', 'Subscribe', 'payload', 'required'];

  const plan = (content: string, path: string[], text: string, held: boolean) =>
    planSpecMember(content, 'asyncapi', 'yaml', { path, text, held });

  function held(content: string, path: string[], text: string): string | null {
    const asked = plan(content, path, text, true);
    if (asked === null) return null;
    if (asked.kind !== 'add') throw new Error('a word to hold was planned as a stretch to take');
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.offset);
  }

  function unheld(content: string, path: string[], text: string): string | null {
    const asked = plan(content, path, text, false);
    if (asked === null) return null;
    if (asked.kind !== 'take') throw new Error('a word to take out was planned as a text to write');
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.end);
  }

  it('writes the word as the list’s last item, in the style the list stands in', () => {
    expect(held(NOTE_SCHEMAS, NOTE, 'state')).toBe(
      NOTE_SCHEMAS.replace('      required: [id]\n', '      required: [id, state]\n'),
    );
    expect(held(WS, SUBSCRIBE, 'format')).toBe(
      WS.replace(
        '          - tags\n        properties:\n',
        '          - tags\n          - format\n        properties:\n',
      ),
    );
  });

  it('writes the list’s key with it, as lines and as the schema’s last lines, where the schema lists none yet', () => {
    const last = '        only:\n          type: string\n';
    expect(held(NOTE_SCHEMAS, IMPLIED, 'only')).toBe(
      NOTE_SCHEMAS.replace(last, `${last}      required:\n        - only\n`),
    );
  });

  it('leaves the word selected, inside the part that lists it', () => {
    const cases: Array<[content: string, path: string[], text: string, chain: string[]]> = [
      [NOTE_SCHEMAS, NOTE, 'state', ['components', 'components:schemas', 'schema:Note']],
      [NOTE_SCHEMAS, IMPLIED, 'only', ['components', 'components:schemas', 'schema:Implied']],
      [WS, SUBSCRIBE, 'format', ['components', 'components:messages', 'message:Subscribe']],
    ];
    for (const [content, path, text, chain] of cases) {
      const asked = plan(content, path, text, true);
      if (asked?.kind !== 'add') throw new Error(`no plan to hold ${text}`);
      const next = held(content, path, text) ?? '';
      expect(next.slice(asked.plan.selectionStart, asked.plan.selectionEnd)).toBe(text);
      expect(chainAt(next, asked.plan.selectionStart)).toEqual(chain);
    }
  });

  it('takes the item that says the word, and the list’s key with its last', () => {
    const both = held(NOTE_SCHEMAS, NOTE, 'state') ?? '';
    expect(unheld(both, NOTE, 'id')).toBe(NOTE_SCHEMAS.replace('      required: [id]\n', '      required: [state]\n'));
    expect(unheld(NOTE_SCHEMAS, NOTE, 'id')).toBe(NOTE_SCHEMAS.replace('      required: [id]\n', ''));
    expect(unheld(WS, SUBSCRIBE, 'tags')).toBe(
      WS.replace('        required:\n          - tags\n        properties:\n', '        properties:\n'),
    );
    expect(unheld(WS, ['components', 'schemas', 'NoteEvent', 'required'], 'note')).toBe(
      WS.replace('        - change\n        - note\n', '        - change\n'),
    );
  });

  it('takes a word back out as it was written in: the text is the one before', () => {
    const cases: Array<[content: string, path: string[], text: string]> = [
      [NOTE_SCHEMAS, NOTE, 'state'],
      [NOTE_SCHEMAS, IMPLIED, 'only'],
      [WS, SUBSCRIBE, 'format'],
    ];
    for (const [content, path, text] of cases) {
      const next = held(content, path, text);
      if (next === null) throw new Error(`no plan to hold ${text}`);
      expect(unheld(next, path, text), text).toBe(content);
    }
  });

  it('says where the caret stands once an item is gone: in the part that listed it, in the text before and after', () => {
    // What the text writes at the caret: the item's own place on a line that stays, else the key above the list.
    const cases: Array<[content: string, path: string[], text: string, key: string, at: string]> = [
      [held(NOTE_SCHEMAS, NOTE, 'state') ?? '', NOTE, 'id', 'schema:Note', 'id, state]'],
      [NOTE_SCHEMAS, NOTE, 'id', 'schema:Note', 'Note:'],
      [WS, SUBSCRIBE, 'tags', 'message:Subscribe', 'payload:'],
      [WS, ['components', 'schemas', 'NoteEvent', 'required'], 'note', 'schema:NoteEvent', 'NoteEvent:'],
    ];
    for (const [content, path, text, key, at] of cases) {
      const asked = plan(content, path, text, false);
      if (asked?.kind !== 'take') throw new Error(`no plan to take ${text} out`);
      expect(content.slice(asked.plan.caret, asked.plan.caret + at.length), text).toBe(at);
      expect(asked.plan.caret).toBeLessThanOrEqual(asked.plan.offset);
      const next = content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.end);
      expect(chainAt(next, asked.plan.caret).at(-1), text).toBe(key);
      expect(chainAt(content, asked.plan.caret).at(-1), text).toBe(key);
    }
  });

  it('finds the list in the text as it stands, wherever lines above it have moved it', () => {
    const moved = NOTE_SCHEMAS.replace('channels:\n', 'channels:\n  first:\n    address: first\n');
    expect(moved).not.toBe(NOTE_SCHEMAS);
    expect(held(moved, NOTE, 'state')).toBe(moved.replace('      required: [id]\n', '      required: [id, state]\n'));
  });

  it('has no plan for a word the list holds already, one it does not hold, or a schema that is not there', () => {
    expect(plan(NOTE_SCHEMAS, NOTE, 'id', true)).toBeNull();
    expect(plan(NOTE_SCHEMAS, NOTE, 'state', false)).toBeNull();
    expect(plan(NOTE_SCHEMAS, IMPLIED, 'only', false)).toBeNull();
    expect(plan(NOTE_SCHEMAS, ['components', 'schemas', 'Nowhere', 'required'], 'id', true)).toBeNull();
  });

  it('writes and takes a value among those a schema allows the same way, a number plain where the member says its kind', () => {
    const CHANGE = ['components', 'schemas', 'NoteEvent', 'properties', 'change', 'enum'];
    const more = held(WS, CHANGE, 'archived');
    expect(more).toBe(WS.replace('enum: [created, updated, deleted]', 'enum: [created, updated, deleted, archived]'));
    expect(unheld(WS, CHANGE, 'updated')).toBe(
      WS.replace('enum: [created, updated, deleted]', 'enum: [created, deleted]'),
    );
    const numbered = NOTE_SCHEMAS.replace(
      '          minimum: 1\n',
      '          minimum: 1\n          enum:\n            - 1\n            - 5\n',
    );
    expect(numbered).not.toBe(NOTE_SCHEMAS);
    const ID = ['components', 'schemas', 'Note', 'properties', 'id', 'enum'];
    const of = (text: string, isHeld: boolean) =>
      planSpecMember(numbered, 'asyncapi', 'yaml', { path: ID, text, held: isHeld, kind: 'number' });
    const add = of('7', true);
    if (add?.kind !== 'add') throw new Error('no plan to hold the number');
    expect(numbered.slice(0, add.plan.offset) + add.plan.text + numbered.slice(add.plan.offset)).toBe(
      numbered.replace('            - 5\n', '            - 5\n            - 7\n'),
    );
    const take = of('5.0', false);
    if (take?.kind !== 'take') throw new Error('no plan to take the number out');
    expect(numbered.slice(0, take.plan.offset) + take.plan.text + numbered.slice(take.plan.end)).toBe(
      numbered.replace('            - 5\n', ''),
    );
    expect(chainAt(numbered, take.plan.caret).at(-1)).toBe('schema:Note');
    // A text that is no number is no member of such a list; given as a word it is one, quoted.
    expect(of('seven', true)).toBeNull();
    expect(held(numbered, ID, '7')).toBe(numbered.replace('            - 5\n', "            - 5\n            - '7'\n"));
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format with a syntax of its own', () => {
    const ask = { path: NOTE, text: 'state', held: true };
    expect(planSpecMember('asyncapi: [3.0.0', 'asyncapi', 'yaml', ask)).toBeNull();
    expect(planSpecMember(NOTE_SCHEMAS, 'asyncapi', 'json', ask)).toBeNull();
    expect(planSpecMember(NOTE_SCHEMAS, 'graphql', 'yaml', ask)).toBeNull();
    expect(planSpecMember(NOTE_SCHEMAS, 'protobuf', 'yaml', ask)).toBeNull();
  });
});

describe('whose an operation’s ways to sign in are, said anew in an OpenAPI text', () => {
  const LIST = ['paths', '/notes', 'get'];
  const CREATE = ['paths', '/notes', 'post'];
  const DELETE = ['paths', '/notes/{noteId}', 'delete'];
  const DOCUMENT_LIST = "security:\n  - bearerAuth: []\n  - oauth2: ['notes:read']\n";
  // The document's ways as an operation writes them out: a way a line of its own, a word quoted only where needed.
  const AS_ITS_OWN = '      security:\n        - bearerAuth: []\n        - oauth2: [notes:read]\n';
  const LIST_END = "          $ref: './errors.yaml#/Problem'\n";
  const CREATE_OWN = "      security:\n        - oauth2: ['notes:write']\n";

  const plan = (content: string, operation: string[], whose: 'document' | 'own' | 'none') =>
    planSpecWays(content, 'openapi-3.1', 'yaml', { path: [...operation, 'security'], whose });

  /** The text once the plan is written, as the tab writes it in one edit. */
  function said(content: string, operation: string[], whose: 'document' | 'own' | 'none'): string | null {
    const asked = plan(content, operation, whose);
    if (asked === null) return null;
    const end = asked.kind === 'add' ? asked.plan.offset : asked.plan.end;
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(end);
  }

  const chainIn = (content: string, offset: number): string[] =>
    specOutlinePartAt(buildOpenApiOutline(content), offset)?.chain ?? [];

  it('writes an empty list as the operation’s last line for none, where the operation writes no list', () => {
    expect(said(NOTES_HTTP, LIST, 'none')).toBe(
      NOTES_HTTP.replace(`${LIST_END}    post:\n`, `${LIST_END}      security: []\n    post:\n`),
    );
  });

  it('writes the document’s ways out as the operation’s own, as its last lines, where it writes no list', () => {
    expect(said(NOTES_HTTP, LIST, 'own')).toBe(
      NOTES_HTTP.replace(`${LIST_END}    post:\n`, `${LIST_END}${AS_ITS_OWN}    post:\n`),
    );
  });

  it('writes an empty list over the operation’s own, on its key’s line, and nothing else of the text', () => {
    expect(said(NOTES_HTTP, CREATE, 'none')).toBe(NOTES_HTTP.replace(CREATE_OWN, '      security: []\n'));
  });

  it('writes the document’s ways over an empty list, where the key stands', () => {
    expect(said(NOTES_HTTP, DELETE, 'own')).toBe(
      NOTES_HTTP.replace('      security: []\n      responses:\n', `${AS_ITS_OWN}      responses:\n`),
    );
  });

  it('takes the operation’s list out with its key for the document’s, from its own and from none', () => {
    expect(said(NOTES_HTTP, CREATE, 'document')).toBe(NOTES_HTTP.replace(CREATE_OWN, ''));
    expect(said(NOTES_HTTP, DELETE, 'document')).toBe(
      NOTES_HTTP.replace('      security: []\n      responses:\n', '      responses:\n'),
    );
  });

  it('takes back what it wrote: the document’s after none or its own is the text before', () => {
    for (const whose of ['none', 'own'] as const) {
      const next = said(NOTES_HTTP, LIST, whose);
      if (next === null) throw new Error(`no plan for ${whose}`);
      expect(said(next, LIST, 'document'), whose).toBe(NOTES_HTTP);
    }
  });

  it('writes every scheme of a way together, the scopes asked of each, a way with no scheme, and no entry that is none', () => {
    const asking = NOTES_HTTP.replace(
      DOCUMENT_LIST,
      "security:\n  - oauth2: ['notes:read', 'a, b']\n    bearerAuth: []\n  - {}\n  - legacy\n",
    );
    expect(asking).not.toBe(NOTES_HTTP);
    expect(said(asking, DELETE, 'own')).toBe(
      asking.replace(
        '      security: []\n      responses:\n',
        '      security:\n        - oauth2: [notes:read, "a, b"]\n          bearerAuth: []\n        - {}\n      responses:\n',
      ),
    );
  });

  it('starts its own as the one requirement an Add writes where the document asks for none: its first scheme, or a name for one', () => {
    const open = NOTES_HTTP.replace(DOCUMENT_LIST, '');
    expect(open).not.toBe(NOTES_HTTP);
    expect(said(open, LIST, 'own')).toBe(
      open.replace(`${LIST_END}    post:\n`, `${LIST_END}      security:\n        - bearerAuth: []\n    post:\n`),
    );
    const bare =
      'openapi: 3.1.0\ninfo:\n  title: Bare\n  version: 1.0.0\npaths:\n  /a:\n    get:\n      responses: {}\n';
    expect(said(bare, ['paths', '/a', 'get'], 'own')).toBe(`${bare}      security:\n        - NewSecurityScheme: []\n`);
  });

  it('leaves the caret in the operation: on the key written where lines are added, on the operation’s own key otherwise', () => {
    const added = plan(NOTES_HTTP, LIST, 'own');
    if (added?.kind !== 'add') throw new Error('a list the operation did not write was planned as a stretch');
    const next = said(NOTES_HTTP, LIST, 'own') ?? '';
    expect(next.slice(added.plan.selectionStart, added.plan.selectionEnd)).toBe('security');
    expect(chainIn(next, added.plan.selectionStart).at(-1)).toBe('operation:/notes:get');
    const cases: Array<[operation: string[], whose: 'document' | 'none', key: string, at: string]> = [
      [CREATE, 'none', 'operation:/notes:post', 'post:'],
      [CREATE, 'document', 'operation:/notes:post', 'post:'],
      [DELETE, 'document', 'operation:/notes/{noteId}:delete', 'delete:'],
    ];
    for (const [operation, whose, key, at] of cases) {
      const over = plan(NOTES_HTTP, operation, whose);
      if (over?.kind !== 'over') throw new Error(`no stretch planned for ${whose}`);
      expect(NOTES_HTTP.slice(over.caret, over.caret + at.length), whose).toBe(at);
      expect(over.caret).toBeLessThanOrEqual(over.plan.offset);
      expect(chainIn(NOTES_HTTP, over.caret).at(-1), whose).toBe(key);
      expect(chainIn(said(NOTES_HTTP, operation, whose) ?? '', over.caret).at(-1), whose).toBe(key);
    }
  });

  it('writes under an operation wherever it is written: under a reusable path item a path names', () => {
    const last = "          '401':\n            $ref: '#/components/responses/Unauthorized'\n\n  securitySchemes:\n";
    expect(NOTES_HTTP).toContain(last);
    expect(said(NOTES_HTTP, ['components', 'pathItems', 'me', 'get'], 'none')).toBe(
      NOTES_HTTP.replace(
        last,
        "          '401':\n            $ref: '#/components/responses/Unauthorized'\n        security: []\n\n  securitySchemes:\n",
      ),
    );
  });

  it('has no plan for the document’s where the operation writes no list, a place that is no operation’s list, or an operation that is not there', () => {
    expect(plan(NOTES_HTTP, LIST, 'document')).toBeNull();
    expect(planSpecWays(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: ['security'], whose: 'none' })).toBeNull();
    expect(planSpecWays(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: [...LIST, 'tags'], whose: 'none' })).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'patch'], 'none')).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/nowhere', 'get'], 'own')).toBeNull();
  });

  it('has no plan under an operation written in flow style: the text would have to be written anew', () => {
    const flowed =
      'openapi: 3.1.0\ninfo:\n  title: Flowed\n  version: 1.0.0\npaths:\n  /a:\n    get: { responses: {} }\n';
    expect(plan(flowed, ['paths', '/a', 'get'], 'none')).toBeNull();
    expect(plan(flowed, ['paths', '/a', 'get'], 'own')).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that says no such list', () => {
    const ask = { path: [...LIST, 'security'], whose: 'none' as const };
    expect(planSpecWays('openapi: [3.1.0', 'openapi-3.1', 'yaml', ask)).toBeNull();
    expect(planSpecWays(NOTES_HTTP, 'openapi-3.1', 'json', ask)).toBeNull();
    expect(planSpecWays(NOTES_HTTP, 'asyncapi', 'yaml', ask)).toBeNull();
    expect(planSpecWays(NOTES_HTTP, 'graphql', 'yaml', ask)).toBeNull();
    expect(planSpecWays(NOTES_HTTP, 'protobuf', 'yaml', ask)).toBeNull();
    expect(planSpecWays(NOTES_HTTP, 'openapi-3.0', 'yaml', ask)).not.toBeNull();
  });
});

describe('a scheme a way to sign in of an OpenAPI text needs from now on, or no longer', () => {
  const CREATE_LIST = ['paths', '/notes', 'post', 'security'];
  const CREATE_WAY = [...CREATE_LIST, '0'];
  const DOCUMENT_LIST = "security:\n  - bearerAuth: []\n  - oauth2: ['notes:read']\n";
  const CREATE_OWN = "      security:\n        - oauth2: ['notes:write']\n";
  const CREATE_TWO = "      security:\n        - oauth2: ['notes:write']\n          bearerAuth: []\n";

  const plan = (content: string, path: string[], name: string | null, held: boolean) =>
    planSpecScheme(content, 'openapi-3.1', 'yaml', { path, name, held });

  /** The text once the plan is written, as the tab writes it in one edit. */
  function said(content: string, path: string[], name: string | null, held: boolean): string | null {
    const asked = plan(content, path, name, held);
    if (asked === null) return null;
    const end = asked.kind === 'add' ? asked.plan.offset : asked.plan.end;
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(end);
  }

  /** The Notes text with another list written for the operation that creates a note. */
  function creating(list: string): string {
    const text = NOTES_HTTP.replace(CREATE_OWN, list);
    if (text === NOTES_HTTP) throw new Error('the text has no such list');
    return text;
  }

  const chainIn = (content: string, offset: number): string[] =>
    specOutlinePartAt(buildOpenApiOutline(content), offset)?.chain ?? [];

  /** The text with the part an outline key is the row of taken out, as the page's Delete takes it. */
  function deleted(content: string, outlineKey: string): string | null {
    const groups = buildOpenApiOutline(content);
    if (groups === null) throw new Error('the text does not parse');
    const asked = planSpecRemoval(content, 'openapi-3.1', 'yaml', groups, outlineKey);
    return asked === null ? null : content.slice(0, asked.offset) + content.slice(asked.end);
  }

  it('gives a way a scheme more as its last line, with no scope asked: an operation’s way, and the document’s', () => {
    expect(said(NOTES_HTTP, CREATE_WAY, 'bearerAuth', true)).toBe(creating(CREATE_TWO));
    expect(said(NOTES_HTTP, ['security', '0'], 'oauth2', true)).toBe(
      NOTES_HTTP.replace(DOCUMENT_LIST, "security:\n  - bearerAuth: []\n    oauth2: []\n  - oauth2: ['notes:read']\n"),
    );
  });

  it('gives a list a way more, of the one scheme, as its last', () => {
    expect(said(NOTES_HTTP, CREATE_LIST, 'bearerAuth', true)).toBe(
      creating("      security:\n        - oauth2: ['notes:write']\n        - bearerAuth: []\n"),
    );
    expect(said(NOTES_HTTP, ['security'], 'oauth2', true)).toBe(
      NOTES_HTTP.replace(DOCUMENT_LIST, `${DOCUMENT_LIST}  - oauth2: []\n`),
    );
  });

  it('takes a later scheme out of its way: its own line, and nothing else of the text', () => {
    expect(said(creating(CREATE_TWO), CREATE_WAY, 'bearerAuth', false)).toBe(NOTES_HTTP);
  });

  it('takes the first scheme out of a way of two: the next then stands on the way’s own line', () => {
    const first = '      security:\n        - bearerAuth: []\n';
    expect(said(creating(CREATE_TWO), CREATE_WAY, 'oauth2', false)).toBe(creating(first));
    // Whatever lines the first scheme's scopes are written over go with it.
    const lined = '      security:\n        - oauth2:\n            - notes:write\n          bearerAuth: []\n';
    expect(said(creating(lined), CREATE_WAY, 'oauth2', false)).toBe(creating(first));
    const three = '      security:\n        - oauth2: []\n          bearerAuth: []\n          legacy: []\n';
    expect(said(creating(three), CREATE_WAY, 'oauth2', false)).toBe(
      creating('      security:\n        - bearerAuth: []\n          legacy: []\n'),
    );
  });

  it('takes a way out with its last scheme, and a way that needs none whole, where its list holds another', () => {
    const ways = "      security:\n        - oauth2: ['notes:write']\n        - legacy: []\n        - {}\n";
    expect(said(creating(ways), CREATE_WAY, 'oauth2', false)).toBe(
      creating('      security:\n        - legacy: []\n        - {}\n'),
    );
    expect(said(creating(ways), [...CREATE_LIST, '1'], 'legacy', false)).toBe(
      creating("      security:\n        - oauth2: ['notes:write']\n        - {}\n"),
    );
    expect(said(creating(ways), [...CREATE_LIST, '2'], null, false)).toBe(
      creating("      security:\n        - oauth2: ['notes:write']\n        - legacy: []\n"),
    );
  });

  it('takes an operation’s list out with its last way, key and all: its ways are the document’s again', () => {
    const back = NOTES_HTTP.replace(CREATE_OWN, '');
    expect(said(NOTES_HTTP, CREATE_WAY, 'oauth2', false)).toBe(back);
    expect(back).toBe(
      (() => {
        const asked = planSpecWays(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: CREATE_LIST, whose: 'document' });
        if (asked?.kind !== 'over') throw new Error('the document’s was not planned as a stretch');
        return NOTES_HTTP.slice(0, asked.plan.offset) + asked.plan.text + NOTES_HTTP.slice(asked.plan.end);
      })(),
    );
    expect(said(creating('      security:\n        - {}\n'), CREATE_WAY, null, false)).toBe(back);
  });

  it('takes the document’s list out with its last way, as its last requirement goes', () => {
    const one = NOTES_HTTP.replace(DOCUMENT_LIST, 'security:\n  - bearerAuth: []\n');
    expect(one).not.toBe(NOTES_HTTP);
    expect(said(NOTES_HTTP, ['security', '1'], 'oauth2', false)).toBe(one);
    const none = said(one, ['security', '0'], 'bearerAuth', false);
    expect(none).toBe(deleted(one, 'security:0'));
    expect(none).not.toContain('\nsecurity:');
  });

  it('takes back what it wrote: a scheme given and taken out is the text before', () => {
    const more = said(NOTES_HTTP, CREATE_WAY, 'bearerAuth', true) ?? '';
    expect(said(more, CREATE_WAY, 'bearerAuth', false)).toBe(NOTES_HTTP);
    const another = said(NOTES_HTTP, CREATE_LIST, 'bearerAuth', true) ?? '';
    expect(said(another, [...CREATE_LIST, '1'], 'bearerAuth', false)).toBe(NOTES_HTTP);
  });

  it('selects the scheme written, in the part that holds its way', () => {
    for (const path of [CREATE_WAY, CREATE_LIST]) {
      const added = plan(NOTES_HTTP, path, 'bearerAuth', true);
      if (added?.kind !== 'add') throw new Error('a scheme given was planned as a stretch');
      const next = said(NOTES_HTTP, path, 'bearerAuth', true) ?? '';
      expect(next.slice(added.plan.selectionStart, added.plan.selectionEnd)).toBe('bearerAuth');
      expect(chainIn(next, added.plan.selectionStart).at(-1)).toBe('operation:/notes:post');
    }
    const row = plan(NOTES_HTTP, ['security', '0'], 'oauth2', true);
    if (row?.kind !== 'add') throw new Error('a scheme given was planned as a stretch');
    const next = said(NOTES_HTTP, ['security', '0'], 'oauth2', true) ?? '';
    expect(chainIn(next, row.plan.selectionStart).at(-1)).toBe('security:0');
  });

  it('leaves the caret of lines taken in the way while it stands, on its list’s key once it is gone, above the list where that went too', () => {
    const two = creating(CREATE_TWO);
    const cases: Array<[content: string, path: string[], name: string | null, at: string, key: string | undefined]> = [
      // A scheme of a way that stands: where the way starts, the first scheme or a later one.
      [two, CREATE_WAY, 'oauth2', 'oauth2:', 'operation:/notes:post'],
      [two, CREATE_WAY, 'bearerAuth', 'oauth2:', 'operation:/notes:post'],
      [
        NOTES_HTTP.replace(DOCUMENT_LIST, 'security:\n  - bearerAuth: []\n    oauth2: []\n'),
        ['security', '0'],
        'oauth2',
        'bearerAuth:',
        'security:0',
      ],
      // A way gone from a list that stands: the list's key.
      [
        creating("      security:\n        - oauth2: ['notes:write']\n        - {}\n"),
        [...CREATE_LIST, '1'],
        null,
        'security:',
        'operation:/notes:post',
      ],
      [NOTES_HTTP, ['security', '1'], 'oauth2', 'security:', 'security'],
      // The list gone with its last way: the key of what held it.
      [NOTES_HTTP, CREATE_WAY, 'oauth2', 'post:', 'operation:/notes:post'],
    ];
    for (const [content, path, name, at, key] of cases) {
      const over = plan(content, path, name, false);
      if (over?.kind !== 'over') throw new Error(`no stretch planned for ${name} at ${path.join('/')}`);
      const label = `${name} at ${path.join('/')}`;
      expect(content.slice(over.caret, over.caret + at.length), label).toBe(at);
      expect(over.caret, label).toBeLessThanOrEqual(over.plan.offset);
      expect(chainIn(content, over.caret).at(-1), label).toBe(key);
      expect(chainIn(said(content, path, name, false) ?? '', over.caret).at(-1), label).toBe(key);
    }
    const last = NOTES_HTTP.replace(DOCUMENT_LIST, 'security:\n  - bearerAuth: []\n');
    const gone = plan(last, ['security', '0'], 'bearerAuth', false);
    expect(gone?.kind === 'over' ? gone.caret : null).toBe(0);
  });

  it('changes a way written on one line in braces only by taking it whole with its one scheme', () => {
    const braced = creating('      security:\n        - {oauth2: []}\n        - {oauth2: [], bearerAuth: []}\n');
    expect(said(braced, CREATE_WAY, 'oauth2', false)).toBe(
      creating('      security:\n        - {oauth2: [], bearerAuth: []}\n'),
    );
    expect(plan(braced, CREATE_WAY, 'bearerAuth', true)).toBeNull();
    expect(plan(braced, [...CREATE_LIST, '1'], 'oauth2', false)).toBeNull();
    expect(plan(braced, [...CREATE_LIST, '1'], 'bearerAuth', false)).toBeNull();
    // A way more is a line of the list's own, whatever style its ways are in.
    expect(said(braced, CREATE_LIST, 'bearerAuth', true)).toBe(
      creating(
        '      security:\n        - {oauth2: []}\n        - {oauth2: [], bearerAuth: []}\n        - bearerAuth: []\n',
      ),
    );
  });

  it('has no plan for a list written on one line: the text would have to be written anew', () => {
    const flowed = creating('      security: [{oauth2: []}, {}]\n');
    expect(plan(flowed, CREATE_LIST, 'bearerAuth', true)).toBeNull();
    expect(plan(flowed, CREATE_WAY, 'bearerAuth', true)).toBeNull();
    expect(plan(flowed, CREATE_WAY, 'oauth2', false)).toBeNull();
    expect(plan(flowed, [...CREATE_LIST, '1'], null, false)).toBeNull();
  });

  it('has no plan for a scheme the way names already, one it does not name, a way that is not there, or no name where the way names one', () => {
    expect(plan(NOTES_HTTP, CREATE_WAY, 'oauth2', true)).toBeNull();
    expect(plan(NOTES_HTTP, CREATE_WAY, 'bearerAuth', false)).toBeNull();
    expect(plan(NOTES_HTTP, [...CREATE_LIST, '1'], 'oauth2', false)).toBeNull();
    expect(plan(NOTES_HTTP, [...CREATE_LIST, '1'], 'oauth2', true)).toBeNull();
    expect(plan(NOTES_HTTP, CREATE_WAY, null, false)).toBeNull();
    expect(plan(NOTES_HTTP, CREATE_WAY, null, true)).toBeNull();
    // A way that needs none names no scheme to take out.
    expect(plan(creating('      security:\n        - {}\n'), CREATE_WAY, 'oauth2', false)).toBeNull();
  });

  it('has no plan for a list that holds no way: whose the ways are is said first', () => {
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'security'], 'bearerAuth', true)).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes/{noteId}', 'delete', 'security'], 'bearerAuth', true)).toBeNull();
    expect(plan(NOTES_HTTP.replace(DOCUMENT_LIST, ''), ['security'], 'bearerAuth', true)).toBeNull();
    // Nor is a list taken a scheme from: a way is.
    expect(plan(NOTES_HTTP, CREATE_LIST, 'oauth2', false)).toBeNull();
  });

  it('has no plan for a place that is neither a way nor a list of ways', () => {
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'post', 'tags'], 'bearerAuth', true)).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'post', 'tags', '0'], 'notes', false)).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'security', '0'], 'bearerAuth', true)).toBeNull();
    expect(plan(NOTES_HTTP, ['components', 'securitySchemes'], 'bearerAuth', true)).toBeNull();
    expect(plan(NOTES_HTTP, [], 'bearerAuth', true)).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that says no such list', () => {
    const ask = { path: CREATE_WAY, name: 'bearerAuth', held: true };
    expect(planSpecScheme('openapi: [3.1.0', 'openapi-3.1', 'yaml', ask)).toBeNull();
    expect(planSpecScheme(NOTES_HTTP, 'openapi-3.1', 'json', ask)).toBeNull();
    expect(planSpecScheme(NOTES_HTTP, 'asyncapi', 'yaml', ask)).toBeNull();
    expect(planSpecScheme(NOTES_HTTP, 'graphql', 'yaml', ask)).toBeNull();
    expect(planSpecScheme(NOTES_HTTP, 'protobuf', 'yaml', ask)).toBeNull();
    expect(planSpecScheme(NOTES_HTTP, 'openapi-3.0', 'yaml', ask)).not.toBeNull();
  });
});

describe('a scope a way to sign in of an OpenAPI text asks of a scheme from now on, or no longer', () => {
  const CREATE_WAY = ['paths', '/notes', 'post', 'security', '0'];
  const ASKED = [...CREATE_WAY, 'oauth2'];
  const DOCUMENT_ASKED = ['security', '1', 'oauth2'];
  const DOCUMENT_LIST = "security:\n  - bearerAuth: []\n  - oauth2: ['notes:read']\n";
  const CREATE_OWN = "      security:\n        - oauth2: ['notes:write']\n";
  const CREATE_NONE = '      security:\n        - oauth2: []\n';
  const CREATE_LINES = '      security:\n        - oauth2:\n            - notes:write\n';

  const plan = (content: string, path: string[], text: string, held: boolean) =>
    planSpecMember(content, 'openapi-3.1', 'yaml', { path, text, held });

  /** The text once the plan is written, as the tab writes it in one edit. */
  function said(content: string, path: string[], text: string, held: boolean): string | null {
    const asked = plan(content, path, text, held);
    if (asked === null) return null;
    const end = asked.kind === 'add' ? asked.plan.offset : asked.plan.end;
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(end);
  }

  /** The Notes text with another list written for the operation that creates a note. */
  function creating(list: string): string {
    const text = NOTES_HTTP.replace(CREATE_OWN, list);
    if (text === NOTES_HTTP) throw new Error('the text has no such list');
    return text;
  }

  const chainIn = (content: string, offset: number): string[] =>
    specOutlinePartAt(buildOpenApiOutline(content), offset)?.chain ?? [];

  it('writes a scope after the last on the scheme’s own line: the first scheme of a way, and the document’s', () => {
    expect(said(NOTES_HTTP, ASKED, 'notes:read', true)).toBe(
      creating("      security:\n        - oauth2: ['notes:write', notes:read]\n"),
    );
    expect(said(NOTES_HTTP, DOCUMENT_ASKED, 'notes:write', true)).toBe(
      NOTES_HTTP.replace(DOCUMENT_LIST, "security:\n  - bearerAuth: []\n  - oauth2: ['notes:read', notes:write]\n"),
    );
    // Any word is a scope, one the scheme declares or not.
    expect(said(NOTES_HTTP, ASKED, 'notes:purge', true)).toBe(
      creating("      security:\n        - oauth2: ['notes:write', notes:purge]\n"),
    );
  });

  it('writes the first scope into a list of none, and under a name with nothing after it', () => {
    expect(said(creating(CREATE_NONE), ASKED, 'notes:read', true)).toBe(
      creating('      security:\n        - oauth2: [notes:read]\n'),
    );
    expect(said(creating('      security:\n        - oauth2:\n'), ASKED, 'notes:read', true)).toBe(
      creating('      security:\n        - oauth2:\n            - notes:read\n'),
    );
    // A scheme a way needs after another has a line of its own.
    const later = '      security:\n        - bearerAuth: []\n          oauth2: []\n';
    expect(said(creating(later), ASKED, 'notes:read', true)).toBe(
      creating('      security:\n        - bearerAuth: []\n          oauth2: [notes:read]\n'),
    );
  });

  it('writes a scope as the last line of a list in lines', () => {
    expect(said(creating(CREATE_LINES), ASKED, 'notes:read', true)).toBe(
      creating(`${CREATE_LINES}            - notes:read\n`),
    );
  });

  it('takes a scope out and leaves the others: its stretch with its comma, or its own line', () => {
    const two = "      security:\n        - oauth2: ['notes:write', 'notes:read']\n";
    expect(said(creating(two), ASKED, 'notes:write', false)).toBe(
      creating("      security:\n        - oauth2: ['notes:read']\n"),
    );
    expect(said(creating(two), ASKED, 'notes:read', false)).toBe(NOTES_HTTP);
    expect(said(creating(`${CREATE_LINES}            - notes:read\n`), ASKED, 'notes:read', false)).toBe(
      creating(CREATE_LINES),
    );
  });

  it('leaves the scheme asking none when its last scope goes: its name stays, and its way with it', () => {
    expect(said(NOTES_HTTP, ASKED, 'notes:write', false)).toBe(creating(CREATE_NONE));
    expect(said(creating(CREATE_LINES), ASKED, 'notes:write', false)).toBe(creating(CREATE_NONE));
    expect(said(NOTES_HTTP, DOCUMENT_ASKED, 'notes:read', false)).toBe(
      NOTES_HTTP.replace(DOCUMENT_LIST, 'security:\n  - bearerAuth: []\n  - oauth2: []\n'),
    );
    // The scheme a way needs after it stays on its own line.
    const first = '      security:\n        - oauth2:\n            - notes:write\n          bearerAuth: []\n';
    expect(said(creating(first), ASKED, 'notes:write', false)).toBe(
      creating('      security:\n        - oauth2: []\n          bearerAuth: []\n'),
    );
  });

  it('takes back what it wrote: a scope given and taken out is the text before', () => {
    for (const content of [NOTES_HTTP, creating(CREATE_NONE), creating(CREATE_LINES)]) {
      const more = said(content, ASKED, 'notes:read', true) ?? '';
      expect(more).not.toBe(content);
      expect(said(more, ASKED, 'notes:read', false)).toBe(content);
    }
  });

  it('selects the scope written, in the part that holds its way', () => {
    const cases: Array<[path: string[], key: string]> = [
      [ASKED, 'operation:/notes:post'],
      [DOCUMENT_ASKED, 'security:1'],
    ];
    for (const [path, key] of cases) {
      const added = plan(NOTES_HTTP, path, 'notes:admin', true);
      if (added?.kind !== 'add') throw new Error('a scope given was planned as a stretch');
      const next = said(NOTES_HTTP, path, 'notes:admin', true) ?? '';
      expect(next.slice(added.plan.selectionStart, added.plan.selectionEnd)).toBe('notes:admin');
      expect(chainIn(next, added.plan.selectionStart).at(-1)).toBe(key);
    }
  });

  it('leaves the caret of a scope taken in its way: on the scheme’s name where lines went or the last scope did', () => {
    const cases: Array<[content: string, path: string[], scope: string, key: string]> = [
      [NOTES_HTTP, ASKED, 'notes:write', 'operation:/notes:post'],
      [creating(CREATE_LINES), ASKED, 'notes:write', 'operation:/notes:post'],
      [creating(`${CREATE_LINES}            - notes:read\n`), ASKED, 'notes:read', 'operation:/notes:post'],
      [NOTES_HTTP, DOCUMENT_ASKED, 'notes:read', 'security:1'],
    ];
    for (const [content, path, scope, key] of cases) {
      const taken = plan(content, path, scope, false);
      if (taken?.kind !== 'take') throw new Error(`no stretch planned for ${scope} at ${path.join('/')}`);
      const label = `${scope} at ${path.join('/')}`;
      expect(content.slice(taken.plan.caret, taken.plan.caret + 'oauth2:'.length), label).toBe('oauth2:');
      expect(taken.plan.caret, label).toBeLessThanOrEqual(taken.plan.offset);
      expect(chainIn(content, taken.plan.caret).at(-1), label).toBe(key);
      expect(chainIn(said(content, path, scope, false) ?? '', taken.plan.caret).at(-1), label).toBe(key);
    }
    // Where the list's line stays with a scope on it, the caret is where the scope stood.
    const two = creating("      security:\n        - oauth2: ['notes:write', 'notes:read']\n");
    const one = plan(two, ASKED, 'notes:read', false);
    expect(one?.kind === 'take' ? two.slice(one.plan.caret, one.plan.caret + 2) : null).toBe(', ');
  });

  it('has no plan for a scope the scheme is asked already, one it is not asked, or a scheme the way does not name', () => {
    expect(plan(NOTES_HTTP, ASKED, 'notes:write', true)).toBeNull();
    expect(plan(NOTES_HTTP, ASKED, 'notes:read', false)).toBeNull();
    expect(plan(creating(CREATE_NONE), ASKED, 'notes:write', false)).toBeNull();
    expect(plan(NOTES_HTTP, [...CREATE_WAY, 'bearerAuth'], 'admin', true)).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'post', 'security', '1', 'oauth2'], 'notes:read', true)).toBeNull();
  });

  it('has no plan where a page changes no list there: a way in braces, a scope that is no word, a value that is no list', () => {
    expect(
      plan(creating("      security:\n        - {oauth2: ['notes:write']}\n"), ASKED, 'notes:read', true),
    ).toBeNull();
    expect(plan(creating('      security:\n        - oauth2: [{ x: 1 }]\n'), ASKED, 'notes:read', true)).toBeNull();
    expect(plan(creating('      security:\n        - oauth2: notes\n'), ASKED, 'notes:read', true)).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that says no such list', () => {
    const ask = { path: ASKED, text: 'notes:read', held: true };
    expect(planSpecMember('openapi: [3.1.0', 'openapi-3.1', 'yaml', ask)).toBeNull();
    expect(planSpecMember(NOTES_HTTP, 'openapi-3.1', 'json', ask)).toBeNull();
    expect(planSpecMember(NOTES_HTTP, 'asyncapi', 'yaml', ask)).toBeNull();
    expect(planSpecMember(NOTES_HTTP, 'graphql', 'yaml', ask)).toBeNull();
    expect(planSpecMember(NOTES_HTTP, 'openapi-3.0', 'yaml', ask)).not.toBeNull();
  });
});

describe('another content type for a body of an OpenAPI text', () => {
  const LISTED = ['paths', '/notes', 'get', 'responses', '200', 'content'];
  const JSON_LINE = '            application/json:\n';
  /** A text whose first path refers into the body its second writes. */
  const REFERRED = [
    'openapi: 3.1.0',
    'info:',
    '  title: Referred',
    '  version: 1.0.0',
    'paths:',
    '  /copies:',
    '    get:',
    '      responses:',
    "        '200':",
    '          description: OK',
    '          content:',
    '            application/json:',
    '              schema:',
    "                $ref: '#/paths/~1notes/get/responses/200/content/application~1json/schema'",
    '  /notes:',
    '    get:',
    '      responses:',
    "        '200':",
    '          description: OK',
    '          content:',
    '            application/json:',
    '              schema:',
    '                type: object',
    '            text/csv:',
    '              schema:',
    '                type: string',
    '',
  ].join('\n');

  const plan = (content: string, path: string[], name: string) =>
    planSpecName(content, 'openapi-3.1', 'yaml', { path, name });

  /** The text once the plan is written, as the tab writes its stretches in one edit. */
  function named(content: string, path: string[], name: string): string | null {
    const asked = plan(content, path, name);
    if (asked === null) return null;
    return [...asked.stretches]
      .reverse()
      .reduce((text, { offset, end, text: next }) => text.slice(0, offset) + next + text.slice(end), content);
  }

  const chainIn = (content: string, offset: number): string[] =>
    specOutlinePartAt(buildOpenApiOutline(content), offset)?.chain ?? [];

  it('writes the key alone, found by the names it is written under: the body keeps its lines', () => {
    // The first the text writes is the one the operation that lists the notes answers with.
    expect(named(NOTES_HTTP, [...LISTED, 'application/json'], 'application/vnd.api+json')).toBe(
      NOTES_HTTP.replace(JSON_LINE, '            application/vnd.api+json:\n'),
    );
    expect(named(NOTES_HTTP, [...LISTED, 'text/csv'], 'text/plain')).toBe(
      NOTES_HTTP.replace('            text/csv:\n', '            text/plain:\n'),
    );
    expect(
      named(NOTES_HTTP, ['components', 'requestBodies', 'NoteInput', 'content', 'application/xml'], 'text/xml'),
    ).toBe(NOTES_HTTP.replace('        application/xml:\n', '        text/xml:\n'));
  });

  it('quotes a name only where the text needs it, and trims the spaces around one', () => {
    expect(named(NOTES_HTTP, [...LISTED, 'application/json'], '*/*')).toBe(
      NOTES_HTTP.replace(JSON_LINE, "            '*/*':\n"),
    );
    expect(named(NOTES_HTTP, [...LISTED, 'application/json'], ' text/plain; charset=utf-8 ')).toBe(
      NOTES_HTTP.replace(JSON_LINE, '            text/plain; charset=utf-8:\n'),
    );
  });

  it('writes with the key every reference that goes through it, as a pointer writes the name', () => {
    const at = ['paths', '/notes', 'get', 'responses', '200', 'content', 'application/json'];
    const next = named(REFERRED, at, 'application/vnd.api+json') ?? '';
    expect(next).toBe(
      REFERRED.replace('content/application~1json/schema', 'content/application~1vnd.api+json/schema').replace(
        '            application/json:\n              schema:\n                type: object',
        '            application/vnd.api+json:\n              schema:\n                type: object',
      ),
    );
    // The body that refers keeps its own content type.
    expect(next).toContain(
      "            application/json:\n              schema:\n                $ref: '#/paths/~1notes",
    );
  });

  it('says its stretches in the text’s order, and where the name starts before the write and after', () => {
    const at = ['paths', '/notes', 'get', 'responses', '200', 'content', 'application/json'];
    const asked = plan(REFERRED, at, 'application/vnd.api+json');
    if (asked === null) throw new Error('no plan for the body’s content type');
    expect(asked.stretches.map((stretch) => stretch.text)).toEqual([
      "'#/paths/~1notes/get/responses/200/content/application~1vnd.api+json/schema'",
      'application/vnd.api+json',
    ]);
    const key = REFERRED.lastIndexOf('application/json:');
    expect(asked.caret).toEqual({ from: key, to: key + 'vnd.api+'.length });
    const next = named(REFERRED, at, 'application/vnd.api+json') ?? '';
    expect(next.slice(asked.caret.to, asked.caret.to + 'application/vnd.api+json'.length)).toBe(
      'application/vnd.api+json',
    );
    // The caret stays in the operation that writes the body.
    expect(chainIn(REFERRED, asked.caret.from).at(-1)).toBe('operation:/notes:get');
    expect(chainIn(next, asked.caret.to).at(-1)).toBe('operation:/notes:get');
  });

  it('takes back what it wrote: the name given and the one before is the text before', () => {
    const at = [...LISTED, 'application/json'];
    const next = named(NOTES_HTTP, at, 'application/vnd.api+json') ?? '';
    expect(named(next, [...LISTED, 'application/vnd.api+json'], 'application/json')).toBe(NOTES_HTTP);
    const referred = ['paths', '/notes', 'get', 'responses', '200', 'content'];
    const more = named(REFERRED, [...referred, 'application/json'], 'a/b~c') ?? '';
    expect(more).toContain("content/a~1b~0c/schema'");
    expect(named(more, [...referred, 'a/b~c'], 'application/json')).toBe(REFERRED);
  });

  it('names the content type a header is offered in', () => {
    const carried = NOTES_HTTP.replace(
      "              description: The next page's address\n              schema:\n                type: string\n",
      "              description: The next page's address\n              content:\n                text/plain:\n                  schema:\n                    type: string\n",
    );
    if (carried === NOTES_HTTP) throw new Error('the fixture writes its header otherwise');
    const link = ['paths', '/notes', 'get', 'responses', '200', 'headers', 'Link', 'content', 'text/plain'];
    expect(named(carried, link, 'application/json')).toBe(
      carried.replace('                text/plain:\n', '                application/json:\n'),
    );
  });

  it('has no plan for the name the body has, one it is offered in already, no name, or a name of two lines', () => {
    expect(plan(NOTES_HTTP, [...LISTED, 'application/json'], 'application/json')).toBeNull();
    expect(plan(NOTES_HTTP, [...LISTED, 'application/json'], ' application/json ')).toBeNull();
    expect(plan(NOTES_HTTP, [...LISTED, 'application/json'], 'text/csv')).toBeNull();
    expect(plan(NOTES_HTTP, [...LISTED, 'application/json'], '   ')).toBeNull();
    expect(plan(NOTES_HTTP, [...LISTED, 'application/json'], 'text/\nplain')).toBeNull();
    // What another body is offered in is free.
    expect(plan(NOTES_HTTP, [...LISTED, 'application/json'], 'application/xml')).not.toBeNull();
  });

  it('has no plan for a place that is no content type, and for one the text does not write', () => {
    const none: string[][] = [
      [],
      ['info', 'title'],
      ['paths', '/notes'],
      ['paths', '/notes', 'get'],
      ['paths', '/notes', 'get', 'responses', '200'],
      LISTED,
      [...LISTED, 'application/json', 'schema'],
      ['components', 'schemas', 'Note'],
      ['components', 'requestBodies', 'NoteInput'],
      [...LISTED, 'text/html'],
    ];
    for (const at of none) expect(plan(NOTES_HTTP, at, 'application/xml'), at.join('/')).toBeNull();
  });

  it('has no plan where a page names no entry by itself: in braces, a reference written as a block; one under an item of a list is named as any other', () => {
    const body =
      "        content:\n          application/json:\n            schema:\n              $ref: '#/components/schemas/Note'\n";
    const braces = NOTES_HTTP.replace(
      body,
      "        content: { application/json: { schema: { $ref: '#/components/schemas/Note' } } }\n",
    );
    if (braces === NOTES_HTTP) throw new Error('the fixture’s webhook writes its body otherwise');
    const webhook = ['webhooks', 'noteChanged', 'post', 'requestBody', 'content', 'application/json'];
    expect(plan(NOTES_HTTP, webhook, 'application/xml')).not.toBeNull();
    expect(plan(braces, webhook, 'application/xml')).toBeNull();
    const parameter = NOTES_HTTP.replace(
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n',
      '          description: Only the notes carrying this tag\n          content:\n            application/json:\n              schema:\n                type: string\n',
    );
    if (parameter === NOTES_HTTP) throw new Error('the fixture writes its parameter otherwise');
    expect(
      plan(parameter, ['paths', '/notes', 'get', 'parameters', '1', 'content', 'application/json'], 'text/plain'),
    ).toMatchObject({ stretches: [{ text: 'text/plain' }] });
    const block = REFERRED.replace(
      "                $ref: '#/paths/~1notes/get/responses/200/content/application~1json/schema'",
      '                $ref: >-\n                  #/paths/~1notes/get/responses/200/content/application~1json/schema',
    );
    expect(
      plan(block, ['paths', '/notes', 'get', 'responses', '200', 'content', 'application/json'], 'a/b'),
    ).toBeNull();
    expect(plan(block, ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv'], 'a/b')).not.toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that writes no such name', () => {
    const ask = { path: [...LISTED, 'application/json'], name: 'application/xml' };
    expect(planSpecName('openapi: [3.1.0', 'openapi-3.1', 'yaml', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'openapi-3.1', 'json', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'asyncapi', 'yaml', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'graphql', 'yaml', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'openapi-3.0', 'yaml', ask)).not.toBeNull();
  });
});

describe('another status for a response of an operation of an OpenAPI text', () => {
  const RESPONSES = ['paths', '/notes', 'get', 'responses'];
  const UNAUTHORIZED = "        '401':\n          $ref: '#/components/responses/Unauthorized'\n        default:\n";
  /** A text whose first path refers into the response its second writes, under a status it writes as a number. */
  const REFERRED = [
    'openapi: 3.1.0',
    'info:',
    '  title: Referred',
    '  version: 1.0.0',
    'paths:',
    '  /copies:',
    '    get:',
    '      responses:',
    "        '200':",
    '          description: OK',
    '          content:',
    '            application/json:',
    '              schema:',
    "                $ref: '#/paths/~1notes/get/responses/200/content/application~1json/schema'",
    '  /notes:',
    '    get:',
    '      responses:',
    '        200:',
    '          description: OK',
    '          content:',
    '            application/json:',
    '              schema:',
    '                type: object',
    '        default:',
    '          description: Any other',
    '',
  ].join('\n');

  const plan = (content: string, path: string[], name: string) =>
    planSpecName(content, 'openapi-3.1', 'yaml', { path, name });

  function named(content: string, path: string[], name: string): string | null {
    const asked = plan(content, path, name);
    if (asked === null) return null;
    return [...asked.stretches]
      .reverse()
      .reduce((text, { offset, end, text: next }) => text.slice(0, offset) + next + text.slice(end), content);
  }

  it('writes the key alone, quoted as the text quotes a code: the response keeps its lines', () => {
    expect(named(NOTES_HTTP, [...RESPONSES, '200'], '206')).toBe(
      NOTES_HTTP.replace(
        "        '200':\n          description: One page of notes\n",
        "        '206':\n          description: One page of notes\n",
      ),
    );
    expect(named(NOTES_HTTP, [...RESPONSES, '401'], ' 403 ')).toBe(
      NOTES_HTTP.replace(UNAUTHORIZED, UNAUTHORIZED.replace("'401'", "'403'")),
    );
    // A range and the word for every other status are no numbers: the text writes them plain.
    expect(named(NOTES_HTTP, [...RESPONSES, '401'], '4XX')).toBe(
      NOTES_HTTP.replace(UNAUTHORIZED, UNAUTHORIZED.replace("'401'", '4XX')),
    );
    expect(named(REFERRED, ['paths', '/notes', 'get', 'responses', 'default'], '500')).toBe(
      REFERRED.replace('        default:\n', "        '500':\n"),
    );
  });

  it('writes with the key every reference that goes through it, and a status the text wrote as a number', () => {
    const next = named(REFERRED, ['paths', '/notes', 'get', 'responses', '200'], '206') ?? '';
    expect(next).toBe(
      REFERRED.replace('get/responses/200/content', 'get/responses/206/content').replace(
        '        200:\n          description: OK\n          content:\n            application/json:\n              schema:\n                type: object',
        "        '206':\n          description: OK\n          content:\n            application/json:\n              schema:\n                type: object",
      ),
    );
    // The response that refers keeps its own status.
    expect(next).toContain(
      "        '200':\n          description: OK\n          content:\n            application/json:\n              schema:\n                $ref:",
    );
  });

  it('has no plan for a text that is no status, the status it has, and one another response goes by', () => {
    for (const name of ['ok', '2xx', '700', '20', 'application/json', '   ', '']) {
      expect(plan(NOTES_HTTP, [...RESPONSES, '200'], name), JSON.stringify(name)).toBeNull();
    }
    expect(plan(NOTES_HTTP, [...RESPONSES, '200'], '200')).toBeNull();
    expect(plan(NOTES_HTTP, [...RESPONSES, '200'], '401')).toBeNull();
    expect(plan(NOTES_HTTP, [...RESPONSES, '200'], 'default')).toBeNull();
    // What another operation says a response under is free.
    expect(plan(NOTES_HTTP, [...RESPONSES, '200'], '201')).not.toBeNull();
  });

  it('has no plan for a reusable response’s name, a status the text does not write, and one written inside braces', () => {
    expect(plan(NOTES_HTTP, ['components', 'responses', 'NotFound'], '404')).toBeNull();
    expect(plan(NOTES_HTTP, [...RESPONSES, '404'], '410')).toBeNull();
    expect(plan(NOTES_HTTP, RESPONSES, '404')).toBeNull();
    const braces = NOTES_HTTP.replace(
      "      responses:\n        '204':\n          description: The note is deleted\n",
      "      responses: { '204': { description: The note is deleted } }\n",
    );
    if (braces === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
    const deleted = ['paths', '/notes/{noteId}', 'delete', 'responses', '204'];
    expect(plan(NOTES_HTTP, deleted, '200')).not.toBeNull();
    expect(plan(braces, deleted, '200')).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that writes no such name', () => {
    const ask = { path: [...RESPONSES, '200'], name: '206' };
    expect(planSpecName('openapi: [3.1.0', 'openapi-3.1', 'yaml', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'openapi-3.1', 'json', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'asyncapi', 'yaml', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'openapi-3.0', 'yaml', ask)).not.toBeNull();
  });
});

describe('the name an example of an OpenAPI text goes by, written anew', () => {
  const JSON_OK = ['paths', '/notes', 'get', 'responses', '200', 'content', 'application/json'];
  const ONE = "                firstPage:\n                  $ref: '#/components/examples/notePage'\n";
  const TWO = NOTES_HTTP.replace(
    ONE,
    `${ONE}                empty:\n                  value:\n                    items: []\n`,
  );
  const POINTER = '#/paths/~1notes/get/responses/200/content/application~1json/examples';
  const TEXT_NOTE = '            text:\n              summary: A text note\n';
  /** The fixture with a reusable body's example that names the first content type's own. */
  const REFERRED = NOTES_HTTP.replace(
    TEXT_NOTE,
    `            again:\n              $ref: '${POINTER}/firstPage'\n${TEXT_NOTE}`,
  );

  const plan = (content: string, path: string[], name: string) =>
    planSpecName(content, 'openapi-3.1', 'yaml', { path, name });

  function named(content: string, path: string[], name: string): string | null {
    const asked = plan(content, path, name);
    if (asked === null) return null;
    return [...asked.stretches]
      .reverse()
      .reduce((text, { offset, end, text: next }) => text.slice(0, offset) + next + text.slice(end), content);
  }

  it('writes the key alone, the spaces around the name left out: the example keeps its lines', () => {
    expect(TWO).not.toBe(NOTES_HTTP);
    expect(named(NOTES_HTTP, [...JSON_OK, 'examples', 'firstPage'], ' onePage ')).toBe(
      NOTES_HTTP.replace(ONE, ONE.replace('firstPage:', 'onePage:')),
    );
    // Any text is a name, as its author chose the others.
    expect(named(TWO, [...JSON_OK, 'examples', 'empty'], 'no match')).toBe(
      TWO.replace('                empty:\n', '                no match:\n'),
    );
  });

  it('writes with the key every reference that goes through it', () => {
    expect(REFERRED).not.toBe(NOTES_HTTP);
    expect(named(REFERRED, [...JSON_OK, 'examples', 'firstPage'], 'onePage')).toBe(
      REFERRED.replace(ONE, ONE.replace('firstPage:', 'onePage:')).replace(
        `${POINTER}/firstPage`,
        `${POINTER}/onePage`,
      ),
    );
  });

  it('has no plan for a text that is no name, the name it has, and one an example beside it goes by', () => {
    for (const name of ['', '   ', 'two\nlines']) {
      expect(plan(TWO, [...JSON_OK, 'examples', 'empty'], name), JSON.stringify(name)).toBeNull();
    }
    expect(plan(TWO, [...JSON_OK, 'examples', 'empty'], 'empty')).toBeNull();
    expect(plan(TWO, [...JSON_OK, 'examples', 'empty'], 'firstPage')).toBeNull();
    expect(plan(TWO, [...JSON_OK, 'examples', 'empty'], 'FirstPage')).not.toBeNull();
  });

  it('writes the name of an example a parameter in a list gives, and a header’s, with a reference through its place', () => {
    const TAG = '          schema:\n            type: string\n        - name: session\n';
    const given = NOTES_HTTP.replace(
      TAG,
      '          schema:\n            type: string\n          examples:\n            oneWord:\n              value: release\n            phrase:\n              value: release checklist\n        - name: session\n',
    );
    if (given === NOTES_HTTP) throw new Error('the fixture writes its parameter otherwise');
    const at = ['paths', '/notes', 'get', 'parameters', '1', 'examples', 'oneWord'];
    expect(named(given, at, 'single')).toBe(given.replace('            oneWord:\n', '            single:\n'));
    expect(plan(given, at, 'phrase')).toBeNull();
    expect(plan(given, at, 'two\nlines')).toBeNull();
    const through = '#/paths/~1notes/get/parameters/1/examples';
    const referred = given.replace(
      TEXT_NOTE,
      `            again:\n              $ref: '${through}/oneWord'\n${TEXT_NOTE}`,
    );
    expect(named(referred, at, 'single')).toBe(
      referred
        .replace('            oneWord:\n', '            single:\n')
        .replace(`${through}/oneWord`, `${through}/single`),
    );
    const LINK =
      "              description: The next page's address\n              schema:\n                type: string\n";
    const header = NOTES_HTTP.replace(
      LINK,
      `${LINK}              examples:\n                next:\n                  value: a\n`,
    );
    if (header === NOTES_HTTP) throw new Error('the fixture writes its header otherwise');
    expect(
      named(header, ['paths', '/notes', 'get', 'responses', '200', 'headers', 'Link', 'examples', 'next'], 'second'),
    ).toBe(header.replace('                next:\n', '                second:\n'));
  });

  it('has no plan for the one with no name, a reusable example’s name, and one the text does not write', () => {
    const schema = '            text/csv:\n              schema:\n                type: string\n';
    const single = NOTES_HTTP.replace(schema, `${schema}              example: ok\n`);
    if (single === NOTES_HTTP) throw new Error('the fixture writes its content type otherwise');
    const csv = ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv'];
    expect(plan(single, [...csv, 'example'], 'first')).toBeNull();
    expect(plan(NOTES_HTTP, ['components', 'examples', 'notePage'], 'page')).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'parameters', '0', 'examples', 'one'], 'two')).toBeNull();
    expect(plan(NOTES_HTTP, [...JSON_OK, 'examples', 'gone'], 'here')).toBeNull();
    expect(plan(NOTES_HTTP, [...JSON_OK, 'examples'], 'samples')).toBeNull();
  });

  it('has no plan for one written inside braces, a text that does not parse, one in JSON, or another format', () => {
    const braces = NOTES_HTTP.replace(
      `              examples:\n${ONE}`,
      "              examples: { firstPage: { $ref: '#/components/examples/notePage' } }\n",
    );
    if (braces === NOTES_HTTP) throw new Error('the fixture writes its examples otherwise');
    const ask = { path: [...JSON_OK, 'examples', 'firstPage'], name: 'onePage' };
    expect(planSpecName(braces, 'openapi-3.1', 'yaml', ask)).toBeNull();
    expect(planSpecName('openapi: [3.1.0', 'openapi-3.1', 'yaml', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'openapi-3.1', 'json', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'asyncapi', 'yaml', ask)).toBeNull();
    expect(planSpecName(NOTES_HTTP, 'openapi-3.0', 'yaml', ask)).not.toBeNull();
  });
});

describe('a response an operation of an OpenAPI text holds from now on, or no longer', () => {
  const RESPONSES = ['paths', '/notes', 'get', 'responses'];
  const DELETED = ['paths', '/notes/{noteId}', 'delete', 'responses'];
  const LAST = "        default:\n          $ref: './errors.yaml#/Problem'\n";
  const UNAUTHORIZED = "        '401':\n          $ref: '#/components/responses/Unauthorized'\n";

  const plan = (content: string, path: string[], held: boolean) =>
    planSpecEntry(content, 'openapi-3.1', 'yaml', { path, held });

  /** The text once the plan is written, as the tab writes it in one edit. */
  function written(content: string, path: string[], held: boolean): string | null {
    const asked = plan(content, path, held);
    if (asked === null) return null;
    const { offset, text } = asked.plan;
    const end = asked.kind === 'add' ? offset : asked.plan.end;
    return content.slice(0, offset) + text + content.slice(end);
  }

  const chainIn = (content: string, offset: number): string[] =>
    specOutlinePartAt(buildOpenApiOutline(content), offset)?.chain ?? [];

  it('writes a response under its status as the last of the operation’s, saying what HTTP calls the status', () => {
    expect(written(NOTES_HTTP, [...RESPONSES, '404'], true)).toBe(
      NOTES_HTTP.replace(LAST, `${LAST}        '404':\n          description: Not Found\n`),
    );
    expect(written(NOTES_HTTP, [...DELETED, '401'], true)).toBe(
      NOTES_HTTP.replace(
        "        '204':\n          description: The note is deleted\n",
        "        '204':\n          description: The note is deleted\n        '401':\n          description: Unauthorized\n",
      ),
    );
  });

  it('selects the description, and leaves the caret in the operation', () => {
    const asked = plan(NOTES_HTTP, [...RESPONSES, '404'], true);
    if (asked?.kind !== 'add') throw new Error('no response is written');
    const next = written(NOTES_HTTP, [...RESPONSES, '404'], true) ?? '';
    expect(next.slice(asked.plan.selectionStart, asked.plan.selectionEnd)).toBe('Not Found');
    expect(chainIn(next, asked.plan.selectionStart).at(-1)).toBe('operation:/notes:get');
  });

  it('writes a range and default plain, and the words a description is first written with where HTTP has no name', () => {
    expect(written(NOTES_HTTP, [...RESPONSES, '5XX'], true)).toBe(
      NOTES_HTTP.replace(LAST, `${LAST}        5XX:\n          description: Response description\n`),
    );
    expect(written(NOTES_HTTP, [...RESPONSES, '418'], true)).toBe(
      NOTES_HTTP.replace(LAST, `${LAST}        '418':\n          description: Response description\n`),
    );
    expect(written(NOTES_HTTP, [...DELETED, 'default'], true)).toContain(
      '          description: The note is deleted\n        default:\n          description: Response description\n',
    );
  });

  it('takes a response out: its own lines, whatever they hold, the caret on the key of the operation’s responses', () => {
    expect(written(NOTES_HTTP, [...RESPONSES, '401'], false)).toBe(NOTES_HTTP.replace(UNAUTHORIZED, ''));
    const ok = NOTES_HTTP.slice(NOTES_HTTP.indexOf("        '200':\n"), NOTES_HTTP.indexOf(UNAUTHORIZED));
    expect(ok).toContain('nextPage');
    expect(written(NOTES_HTTP, [...RESPONSES, '200'], false)).toBe(NOTES_HTTP.replace(ok, ''));
    const asked = plan(NOTES_HTTP, [...RESPONSES, '401'], false);
    if (asked?.kind !== 'over') throw new Error('no response is taken out');
    expect(NOTES_HTTP.slice(asked.caret, asked.caret + 'responses:'.length)).toBe('responses:');
    expect(chainIn(NOTES_HTTP, asked.caret).at(-1)).toBe('operation:/notes:get');
    const next = written(NOTES_HTTP, [...RESPONSES, '401'], false) ?? '';
    expect(chainIn(next, asked.caret).at(-1)).toBe('operation:/notes:get');
  });

  it('takes back what it wrote: a response written and taken out is the text before', () => {
    const next = written(NOTES_HTTP, [...RESPONSES, '404'], true) ?? '';
    expect(written(next, [...RESPONSES, '404'], false)).toBe(NOTES_HTTP);
  });

  it('has no plan for a status the operation says already, one it says none under, and a text that is no status', () => {
    expect(plan(NOTES_HTTP, [...RESPONSES, '200'], true)).toBeNull();
    expect(plan(NOTES_HTTP, [...RESPONSES, 'default'], true)).toBeNull();
    expect(plan(NOTES_HTTP, [...RESPONSES, '404'], false)).toBeNull();
    for (const name of ['ok', '2xx', '700', '', 'application/json']) {
      expect(plan(NOTES_HTTP, [...RESPONSES, name], true), JSON.stringify(name)).toBeNull();
    }
  });

  it('keeps an operation’s last response: the format asks every operation for one', () => {
    expect(plan(NOTES_HTTP, [...DELETED, '204'], false)).toBeNull();
    const two = written(NOTES_HTTP, [...DELETED, '401'], true) ?? '';
    expect(written(two, [...DELETED, '204'], false)).toBe(
      NOTES_HTTP.replace(
        "        '204':\n          description: The note is deleted\n",
        "        '401':\n          description: Unauthorized\n",
      ),
    );
  });

  it('has no plan for a place whose names are of no set', () => {
    const none: string[][] = [
      [],
      ['paths', '/notes'],
      ['paths', '/notes', 'get'],
      RESPONSES,
      ['components', 'responses', '404'],
      ['components', 'responses', 'NotFound'],
      ['components', 'headers', 'ETag'],
      [...RESPONSES, '200', 'links', 'next'],
    ];
    for (const at of none) {
      expect(plan(NOTES_HTTP, at, true), at.join('/')).toBeNull();
      expect(plan(NOTES_HTTP, at, false), at.join('/')).toBeNull();
    }
  });

  it('has no plan where a page writes no entry by itself: responses in braces, an operation that writes none', () => {
    const braces = NOTES_HTTP.replace(
      "      responses:\n        '204':\n          description: The note is deleted\n",
      "      responses: { '204': { description: The note is deleted }, '401': { description: No } }\n",
    );
    if (braces === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
    expect(plan(braces, [...DELETED, '404'], true)).toBeNull();
    expect(plan(braces, [...DELETED, '401'], false)).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'put', 'responses', '200'], true)).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that writes no response', () => {
    const ask = { path: [...RESPONSES, '404'], held: true };
    expect(planSpecEntry('openapi: [3.1.0', 'openapi-3.1', 'yaml', ask)).toBeNull();
    expect(planSpecEntry(NOTES_HTTP, 'openapi-3.1', 'json', ask)).toBeNull();
    expect(planSpecEntry(NOTES_HTTP, 'asyncapi', 'yaml', ask)).toBeNull();
    expect(planSpecEntry(NOTES_HTTP, 'graphql', 'yaml', ask)).toBeNull();
    expect(planSpecEntry(NOTES_HTTP, 'openapi-3.0', 'yaml', ask)).not.toBeNull();
  });
});

describe('a content type and a header a body of an OpenAPI text holds from now on', () => {
  const OK = ['paths', '/notes', 'get', 'responses', '200'];
  const CREATED = ['paths', '/notes', 'post', 'responses', '201'];
  const DELETED = ['paths', '/notes/{noteId}', 'delete', 'responses', '204'];
  const GONE = "        '204':\n          description: The note is deleted\n";
  const CSV = '            text/csv:\n              schema:\n                type: string\n';
  const LINK =
    "            Link:\n              description: The next page's address\n              schema:\n                type: string\n";

  const plan = (content: string, path: string[], held = true) =>
    planSpecEntry(content, 'openapi-3.1', 'yaml', { path, held });

  /** The text once the plan is written, as the tab writes it in one edit. */
  function written(content: string, path: string[]): string | null {
    const asked = plan(content, path);
    if (asked === null) return null;
    const { offset, text } = asked.plan;
    const end = asked.kind === 'add' ? offset : asked.plan.end;
    return content.slice(0, offset) + text + content.slice(end);
  }

  const chainIn = (content: string, offset: number): string[] =>
    specOutlinePartAt(buildOpenApiOutline(content), offset)?.chain ?? [];

  it('writes a content type as the last of the body’s, with a schema of one type: an object, a string for text', () => {
    expect(written(NOTES_HTTP, [...OK, 'content', 'application/xml'])).toBe(
      NOTES_HTTP.replace(
        CSV,
        `${CSV}            application/xml:\n              schema:\n                type: object\n`,
      ),
    );
    expect(written(NOTES_HTTP, [...OK, 'content', 'text/plain'])).toBe(
      NOTES_HTTP.replace(CSV, `${CSV}            text/plain:\n              schema:\n                type: string\n`),
    );
    // A name the text's syntax would read otherwise is written in quotes.
    expect(written(NOTES_HTTP, [...OK, 'content', '*/*'])).toBe(
      NOTES_HTTP.replace(CSV, `${CSV}            '*/*':\n              schema:\n                type: object\n`),
    );
  });

  it('writes a header as the last of the response’s, with a schema that is a string', () => {
    expect(written(NOTES_HTTP, [...OK, 'headers', 'ETag'])).toBe(
      NOTES_HTTP.replace(LINK, `${LINK}            ETag:\n              schema:\n                type: string\n`),
    );
  });

  it('writes the map’s key with its first entry, as the last of what holds it, where the text writes no such map', () => {
    expect(written(NOTES_HTTP, [...DELETED, 'content', 'application/json'])).toBe(
      NOTES_HTTP.replace(
        GONE,
        `${GONE}          content:\n            application/json:\n              schema:\n                type: object\n`,
      ),
    );
    expect(written(NOTES_HTTP, [...DELETED, 'headers', 'Retry-After'])).toBe(
      NOTES_HTTP.replace(
        GONE,
        `${GONE}          headers:\n            Retry-After:\n              schema:\n                type: string\n`,
      ),
    );
    // A response that says a body and no header: the key lands after all the response says.
    const links = "          links:\n            readCreatedNote:\n              $ref: '#/components/links/readNote'\n";
    expect(written(NOTES_HTTP, [...CREATED, 'headers', 'Location'])).toBe(
      NOTES_HTTP.replace(
        links,
        `${links}          headers:\n            Location:\n              schema:\n                type: string\n`,
      ),
    );
  });

  it('writes one more under the map it has just written', () => {
    const first = written(NOTES_HTTP, [...DELETED, 'headers', 'Retry-After']) ?? '';
    expect(written(first, [...DELETED, 'headers', 'ETag'])).toBe(
      NOTES_HTTP.replace(
        GONE,
        `${GONE}          headers:\n            Retry-After:\n              schema:\n                type: string\n            ETag:\n              schema:\n                type: string\n`,
      ),
    );
  });

  it('writes them for a request body, a reusable response and a webhook’s response alike', () => {
    expect(written(NOTES_HTTP, ['components', 'requestBodies', 'NoteInput', 'content', 'text/plain'])).toContain(
      "            $ref: '#/components/schemas/NoteInput'\n        text/plain:\n          schema:\n            type: string\n",
    );
    expect(written(NOTES_HTTP, ['components', 'responses', 'NotFound', 'headers', 'ETag'])).toContain(
      "            $ref: '#/components/schemas/Problem'\n      headers:\n        ETag:\n          schema:\n            type: string\n",
    );
    expect(
      written(NOTES_HTTP, ['webhooks', 'noteChanged', 'post', 'responses', '204', 'content', 'text/plain']),
    ).toContain(
      '          description: The event was taken\n          content:\n            text/plain:\n              schema:\n                type: string\n',
    );
  });

  it('selects the type, and leaves the caret in the operation', () => {
    for (const path of [
      [...OK, 'headers', 'ETag'],
      [...DELETED, 'content', 'application/json'],
    ]) {
      const asked = plan(NOTES_HTTP, path);
      if (asked?.kind !== 'add') throw new Error('no entry is written');
      const next = written(NOTES_HTTP, path) ?? '';
      expect(next.slice(asked.plan.selectionStart, asked.plan.selectionEnd)).toMatch(/^(string|object)$/);
      expect(chainIn(next, asked.plan.selectionStart).at(-1)).toMatch(/^operation:/);
    }
  });

  it('has no plan for a name an entry beside it goes by, and a text HTTP writes no header as', () => {
    expect(plan(NOTES_HTTP, [...OK, 'content', 'text/csv'])).toBeNull();
    expect(plan(NOTES_HTTP, [...OK, 'headers', 'Link'])).toBeNull();
    for (const name of ['', 'Retry After', 'X-Count:', 'a/b']) {
      expect(plan(NOTES_HTTP, [...OK, 'headers', name]), JSON.stringify(name)).toBeNull();
    }
  });

  it('takes neither out: of these a page takes out a response alone', () => {
    expect(plan(NOTES_HTTP, [...OK, 'content', 'text/csv'], false)).toBeNull();
    expect(plan(NOTES_HTTP, [...OK, 'headers', 'Link'], false)).toBeNull();
  });

  it('has no plan where nothing holds the map, what holds it is a reference, or its key says no map', () => {
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'responses', '404', 'headers', 'ETag'])).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'responses', '401', 'headers', 'ETag'])).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'responses', '401', 'content', 'text/plain'])).toBeNull();
    const said = NOTES_HTTP.replace(GONE, `${GONE}          content: {}\n          headers:\n`);
    if (said === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
    expect(plan(said, [...DELETED, 'content', 'text/plain'])).toBeNull();
    expect(plan(said, [...DELETED, 'headers', 'ETag'])).toBeNull();
    const braces = NOTES_HTTP.replace(GONE, "        '204': { description: The note is deleted }\n");
    expect(plan(braces, [...DELETED, 'headers', 'ETag'])).toBeNull();
  });
});

describe('a parameter an operation of an OpenAPI text holds from now on', () => {
  const LISTED = ['paths', '/notes', 'get', 'parameters'];
  const DELETED = ['paths', '/notes/{noteId}', 'delete', 'parameters'];
  const SESSION = '        - name: session\n          in: cookie\n          schema:\n            type: string\n';
  const GONE = "        '204':\n          description: The note is deleted\n";
  const SHARED = "    parameters:\n      - $ref: '#/components/parameters/noteId'\n";

  const plan = (content: string, path: string[], name: string, carried?: string) =>
    planSpecItem(content, 'openapi-3.1', 'yaml', { path, name, ...(carried !== undefined ? { carried } : {}) });

  /** The text once the plan is written, as the tab writes it in one edit. */
  function written(content: string, path: string[], name: string, carried?: string): string | null {
    const asked = plan(content, path, name, carried);
    return asked === null ? null : content.slice(0, asked.offset) + asked.text + content.slice(asked.offset);
  }

  const chainIn = (content: string, offset: number): string[] =>
    specOutlinePartAt(buildOpenApiOutline(content), offset)?.chain ?? [];

  it('writes a parameter as the last of the list, in the query, with a schema that is a string', () => {
    expect(written(NOTES_HTTP, LISTED, 'cursor')).toBe(
      NOTES_HTTP.replace(
        SESSION,
        `${SESSION}        - name: cursor\n          in: query\n          schema:\n            type: string\n`,
      ),
    );
    // A name the text's syntax would read otherwise is written in quotes.
    expect(written(NOTES_HTTP, LISTED, '1')).toContain(`${SESSION}        - name: '1'\n          in: query\n`);
  });

  it('writes one given among the headers as a header', () => {
    expect(written(NOTES_HTTP, LISTED, 'If-Match', 'header')).toBe(
      NOTES_HTTP.replace(
        SESSION,
        `${SESSION}        - name: If-Match\n          in: header\n          schema:\n            type: string\n`,
      ),
    );
  });

  it('writes the list’s key with its first item, as the last of the operation, where the text writes no list', () => {
    expect(written(NOTES_HTTP, DELETED, 'force')).toBe(
      NOTES_HTTP.replace(
        GONE,
        `${GONE}      parameters:\n        - name: force\n          in: query\n          schema:\n            type: string\n`,
      ),
    );
  });

  it('writes a name the address has in braces in the path, which a call always carries', () => {
    expect(written(NOTES_HTTP, DELETED, 'noteId')).toBe(
      NOTES_HTTP.replace(
        GONE,
        `${GONE}      parameters:\n        - name: noteId\n          in: path\n          required: true\n          schema:\n            type: string\n`,
      ),
    );
    // A path's own list reads its address the same way; a name it has not is the query's.
    const unsaid = NOTES_HTTP.replace(SHARED, '    parameters:\n      - name: verbose\n        in: query\n');
    if (unsaid === NOTES_HTTP) throw new Error('the fixture writes its path’s parameters otherwise');
    expect(written(unsaid, ['paths', '/notes/{noteId}', 'parameters'], 'noteId')).toContain(
      '        in: query\n      - name: noteId\n        in: path\n        required: true\n        schema:\n          type: string\n',
    );
  });

  it('writes one more under the list it has just written', () => {
    const first = written(NOTES_HTTP, DELETED, 'force') ?? '';
    expect(written(first, DELETED, 'If-Match', 'header')).toBe(
      NOTES_HTTP.replace(
        GONE,
        `${GONE}      parameters:\n        - name: force\n          in: query\n          schema:\n            type: string\n        - name: If-Match\n          in: header\n          schema:\n            type: string\n`,
      ),
    );
  });

  it('writes them for a webhook’s operation, a reusable path item, its operation and a callback’s alike', () => {
    expect(written(NOTES_HTTP, ['webhooks', 'noteChanged', 'post', 'parameters'], 'X-Signature', 'header')).toContain(
      '          description: The event was taken\n      parameters:\n        - name: X-Signature\n          in: header\n',
    );
    expect(written(NOTES_HTTP, ['components', 'pathItems', 'me', 'parameters'], 'fields')).toContain(
      "            $ref: '#/components/responses/Unauthorized'\n      parameters:\n        - name: fields\n          in: query\n",
    );
    expect(written(NOTES_HTTP, ['components', 'pathItems', 'me', 'get', 'parameters'], 'fields')).toContain(
      "            $ref: '#/components/responses/Unauthorized'\n        parameters:\n          - name: fields\n            in: query\n",
    );
    // What a callback's address has in braces is no name of a parameter.
    const called = ['components', 'callbacks', 'noteCreated', '{$request.body#/callbackUrl}', 'post', 'parameters'];
    expect(written(NOTES_HTTP, called, '$request.body#/callbackUrl')).toContain(
      '              description: Taken\n          parameters:\n            - name: $request.body#/callbackUrl\n              in: query\n',
    );
  });

  it('selects the type, and leaves the caret in the operation', () => {
    for (const [path, name] of [
      [LISTED, 'cursor'],
      [DELETED, 'noteId'],
    ] as const) {
      const asked = plan(NOTES_HTTP, [...path], name);
      if (asked === null) throw new Error('no parameter is written');
      const next = written(NOTES_HTTP, [...path], name) ?? '';
      expect(next.slice(asked.selectionStart, asked.selectionEnd)).toBe('string');
      expect(chainIn(next, asked.selectionStart).at(-1)).toMatch(/^operation:/);
    }
  });

  it('has no plan for a name the list holds in the place it would be given: written in place, or through a reference', () => {
    expect(plan(NOTES_HTTP, LISTED, 'tag')).toBeNull();
    expect(plan(NOTES_HTTP, LISTED, 'limit')).toBeNull();
    // One another place carries is a name the query takes, and a name the query carries one a header takes.
    expect(plan(NOTES_HTTP, LISTED, 'session')).not.toBeNull();
    expect(plan(NOTES_HTTP, LISTED, 'tag', 'header')).not.toBeNull();
    const first = written(NOTES_HTTP, LISTED, 'If-Match', 'header') ?? '';
    expect(plan(first, LISTED, 'If-Match', 'header')).toBeNull();
  });

  it('has no plan for no name, and among the headers for a text HTTP writes no header as', () => {
    expect(plan(NOTES_HTTP, LISTED, '')).toBeNull();
    for (const name of ['', 'Retry After', 'X-Count:', 'a/b']) {
      expect(plan(NOTES_HTTP, LISTED, name, 'header'), JSON.stringify(name)).toBeNull();
    }
  });

  it('has no plan for a place that is no list of an operation’s or a path item’s parameters', () => {
    expect(plan(NOTES_HTTP, ['components', 'parameters'], 'cursor')).toBeNull();
    expect(plan(NOTES_HTTP, ['components', 'links', 'readNote', 'parameters'], 'cursor')).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'tags'], 'cursor')).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'responses', '200', 'parameters'], 'cursor')).toBeNull();
  });

  it('has no plan where a page writes no item by itself: a list in braces, an operation the text does not write, a path written as a reference', () => {
    const braces = NOTES_HTTP.replace(
      '      operationId: deleteNote\n',
      '      operationId: deleteNote\n      parameters: []\n',
    );
    if (braces === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
    expect(plan(braces, DELETED, 'force')).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'put', 'parameters'], 'force')).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/gone', 'get', 'parameters'], 'force')).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/me', 'parameters'], 'force')).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that writes no parameter', () => {
    expect(plan('paths: [', LISTED, 'cursor')).toBeNull();
    expect(planSpecItem(NOTES_HTTP, 'openapi-3.1', 'json', { path: LISTED, name: 'cursor' })).toBeNull();
    expect(planSpecItem(NOTES_HTTP, 'asyncapi', 'yaml', { path: LISTED, name: 'cursor' })).toBeNull();
    expect(planSpecItem(NOTES_HTTP, 'graphql', 'yaml', { path: LISTED, name: 'cursor' })).toBeNull();
  });
});

describe('a reusable parameter an operation of an OpenAPI text names from now on', () => {
  const LISTED = ['paths', '/notes', 'get', 'parameters'];
  const DELETED = ['paths', '/notes/{noteId}', 'delete', 'parameters'];
  const SESSION = '        - name: session\n          in: cookie\n          schema:\n            type: string\n';
  const GONE = "        '204':\n          description: The note is deleted\n";
  const NOTE_ID = '#/components/parameters/noteId';
  const LIMIT = '#/components/parameters/limit';

  const plan = (content: string, path: string[], written: string, listed = true) =>
    planSpecListed(content, 'openapi-3.1', 'yaml', { path, written, listed });

  function named(content: string, path: string[], written: string): string | null {
    const asked = plan(content, path, written);
    if (asked?.kind !== 'add') return null;
    return content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.offset);
  }

  it('writes a reference to it as the last of the list', () => {
    expect(named(NOTES_HTTP, LISTED, NOTE_ID)).toBe(
      NOTES_HTTP.replace(SESSION, `${SESSION}        - $ref: '${NOTE_ID}'\n`),
    );
  });

  it('writes the list’s key with it, as the last of the operation, where the text writes no list', () => {
    expect(named(NOTES_HTTP, DELETED, LIMIT)).toBe(
      NOTES_HTTP.replace(GONE, `${GONE}      parameters:\n        - $ref: '${LIMIT}'\n`),
    );
  });

  it('selects the reference', () => {
    const asked = plan(NOTES_HTTP, LISTED, NOTE_ID);
    if (asked?.kind !== 'add') throw new Error('no reference is written');
    const next = named(NOTES_HTTP, LISTED, NOTE_ID) ?? '';
    expect(next.slice(asked.plan.selectionStart, asked.plan.selectionEnd)).toBe(`'${NOTE_ID}'`);
  });

  it('has no plan for one the list names already, and for a pointer to no reusable parameter the text holds', () => {
    expect(plan(NOTES_HTTP, LISTED, LIMIT)).toBeNull();
    for (const written of [
      '#/components/parameters/none',
      '#/components/schemas/Note',
      '#/components/parameters/limit/schema',
      './shared.yaml#/components/parameters/limit',
    ]) {
      expect(plan(NOTES_HTTP, DELETED, written), written).toBeNull();
    }
  });

  it('takes none out: a parameter goes as what its row is', () => {
    expect(plan(NOTES_HTTP, LISTED, LIMIT, false)).toBeNull();
  });

  it('has no plan for a list that names no reusable part, a list in braces, and under a path written as a reference', () => {
    expect(plan(NOTES_HTTP, ['servers'], LIMIT)).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'tags'], LIMIT)).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/me', 'parameters'], LIMIT)).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/gone', 'get', 'parameters'], LIMIT)).toBeNull();
    expect(
      planSpecListed(NOTES_HTTP, 'openapi-3.1', 'json', { path: DELETED, written: LIMIT, listed: true }),
    ).toBeNull();
  });
});

describe('an example a holder of an OpenAPI text gives from now on, or no longer', () => {
  const JSON_OK = ['paths', '/notes', 'get', 'responses', '200', 'content', 'application/json'];
  const CSV_OK = ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv'];
  const XML_INPUT = ['components', 'requestBodies', 'NoteInput', 'content', 'application/xml'];
  const NAMED =
    "              examples:\n                firstPage:\n                  $ref: '#/components/examples/notePage'\n";
  const CSV = '            text/csv:\n              schema:\n                type: string\n';

  const plan = (content: string, path: string[], held = true) =>
    planSpecEntry(content, 'openapi-3.1', 'yaml', { path, held });

  /** The text once the plan is written, as the tab writes it in one edit. */
  function written(content: string, path: string[], held = true): string | null {
    const asked = plan(content, path, held);
    if (asked === null) return null;
    const { offset, text } = asked.plan;
    const end = asked.kind === 'add' ? offset : asked.plan.end;
    return content.slice(0, offset) + text + content.slice(end);
  }

  /** The fixture with a content type that gives its one example with no name. */
  const unnamed = (lines: string): string => {
    const text = NOTES_HTTP.replace(CSV, `${CSV}${lines}`);
    if (text === NOTES_HTTP) throw new Error('the fixture writes its content type otherwise');
    return text;
  };

  const chainIn = (content: string, offset: number): string[] =>
    specOutlinePartAt(buildOpenApiOutline(content), offset)?.chain ?? [];

  it('writes one under its name as the last of those the content type names, saying an empty value', () => {
    expect(written(NOTES_HTTP, [...JSON_OK, 'examples', 'empty'])).toBe(
      NOTES_HTTP.replace(NAMED, `${NAMED}                empty:\n                  value: {}\n`),
    );
    // A name the text's syntax would read otherwise is written in quotes.
    expect(written(NOTES_HTTP, [...JSON_OK, 'examples', 'no: match'])).toBe(
      NOTES_HTTP.replace(NAMED, `${NAMED}                'no: match':\n                  value: {}\n`),
    );
  });

  it('writes the map’s key with its first example, as the last of the content type: an empty text where it is text', () => {
    expect(written(NOTES_HTTP, [...CSV_OK, 'examples', 'onePage'])).toBe(
      NOTES_HTTP.replace(CSV, `${CSV}              examples:\n                onePage:\n                  value: ''\n`),
    );
    expect(written(NOTES_HTTP, [...XML_INPUT, 'examples', 'text'])).toContain(
      "        application/xml:\n          schema:\n            $ref: '#/components/schemas/NoteInput'\n          examples:\n            text:\n              value: {}\n",
    );
  });

  it('selects the value, and leaves the caret in the operation', () => {
    for (const path of [
      [...JSON_OK, 'examples', 'empty'],
      [...CSV_OK, 'examples', 'onePage'],
    ]) {
      const asked = plan(NOTES_HTTP, path);
      if (asked?.kind !== 'add') throw new Error('no example is written');
      const next = written(NOTES_HTTP, path) ?? '';
      expect(next.slice(asked.plan.selectionStart, asked.plan.selectionEnd)).toMatch(/^(\{\}|'')$/);
      expect(chainIn(next, asked.plan.selectionStart).at(-1)).toMatch(/^operation:/);
    }
  });

  it('writes the one given with no name under a name too, saying what it said, and the new one beside it', () => {
    const block = unnamed('              example: |\n                id,title\n                note_1,Release\n');
    expect(written(block, [...CSV_OK, 'examples', 'second'])).toBe(
      unnamed(
        "              examples:\n                example:\n                  value: |\n                    id,title\n                    note_1,Release\n                second:\n                  value: ''\n",
      ),
    );
    const line = unnamed('              example: ok # the least\n');
    expect(written(line, [...CSV_OK, 'examples', 'second'])).toBe(
      unnamed(
        "              examples:\n                example:\n                  value: ok # the least\n                second:\n                  value: ''\n",
      ),
    );
    const asked = plan(block, [...CSV_OK, 'examples', 'second']);
    if (asked?.kind !== 'over') throw new Error('the one with no name is not written over');
    expect(block.slice(asked.caret, asked.caret + 'text/csv:'.length)).toBe('text/csv:');
  });

  it('takes one out: its own lines, the caret on the key of the examples', () => {
    const two = written(NOTES_HTTP, [...JSON_OK, 'examples', 'empty']) ?? '';
    expect(written(two, [...JSON_OK, 'examples', 'empty'], false)).toBe(NOTES_HTTP);
    expect(written(two, [...JSON_OK, 'examples', 'firstPage'], false)).toBe(
      NOTES_HTTP.replace(NAMED, '              examples:\n                empty:\n                  value: {}\n'),
    );
    const asked = plan(two, [...JSON_OK, 'examples', 'empty'], false);
    if (asked?.kind !== 'over') throw new Error('no example is taken out');
    expect(two.slice(asked.caret, asked.caret + 'examples:'.length)).toBe('examples:');
  });

  it('takes the last one out with the key of their map, the caret on the content type', () => {
    expect(written(NOTES_HTTP, [...JSON_OK, 'examples', 'firstPage'], false)).toBe(NOTES_HTTP.replace(NAMED, ''));
    const asked = plan(NOTES_HTTP, [...JSON_OK, 'examples', 'firstPage'], false);
    if (asked?.kind !== 'over') throw new Error('no example is taken out');
    expect(NOTES_HTTP.slice(asked.caret, asked.caret + 'application/json:'.length)).toBe('application/json:');
    // What was written first is taken back whole.
    const first = written(NOTES_HTTP, [...CSV_OK, 'examples', 'onePage']) ?? '';
    expect(written(first, [...CSV_OK, 'examples', 'onePage'], false)).toBe(NOTES_HTTP);
  });

  it('takes out the one given with no name', () => {
    const block = unnamed('              example: |\n                id,title\n                note_1,Release\n');
    expect(written(block, [...CSV_OK, 'example'], false)).toBe(NOTES_HTTP);
  });

  it('writes and takes out the examples of a parameter in a list, as a content type’s, each an empty text first', () => {
    const TAG_AT = ['paths', '/notes', 'get', 'parameters', '1'];
    const TAG =
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n';
    const ONE = "          examples:\n            oneWord:\n              value: ''\n";
    const TWO = `${ONE}            phrase:\n              value: ''\n`;
    // A first one: the map's key as the item's last lines.
    const first = written(NOTES_HTTP, [...TAG_AT, 'examples', 'oneWord']) ?? '';
    expect(first).toBe(NOTES_HTTP.replace(TAG, `${TAG}${ONE}`));
    // One more beside it, and taken out again.
    const two = written(first, [...TAG_AT, 'examples', 'phrase']) ?? '';
    expect(two).toBe(NOTES_HTTP.replace(TAG, `${TAG}${TWO}`));
    expect(written(two, [...TAG_AT, 'examples', 'phrase'], false)).toBe(first);
    // The caret is left in the operation: on the key of the examples, and — for an entry of the parameter's
    // own, which nothing but its place in the list holds — on the key of that list.
    const taken = plan(two, [...TAG_AT, 'examples', 'phrase'], false);
    if (taken?.kind !== 'over') throw new Error('no example is taken out');
    expect(two.slice(taken.caret, taken.caret + 'examples:'.length)).toBe('examples:');
    const last = plan(first, [...TAG_AT, 'examples', 'oneWord'], false);
    if (last?.kind !== 'over') throw new Error('no example is taken out');
    expect(first.slice(last.caret, last.caret + 'parameters:'.length)).toBe('parameters:');
    expect(plan(two, [...TAG_AT, 'examples', 'phrase'])).toBeNull();
    // The last one goes with the map's key.
    expect(written(first, [...TAG_AT, 'examples', 'oneWord'], false)).toBe(NOTES_HTTP);
    // The one with no name takes a name once another stands beside it, and goes as its own lines.
    const single = NOTES_HTTP.replace(TAG, `${TAG}          example: release\n`);
    expect(written(single, [...TAG_AT, 'examples', 'phrase'])).toBe(
      NOTES_HTTP.replace(
        TAG,
        `${TAG}          examples:\n            example:\n              value: release\n            phrase:\n              value: ''\n`,
      ),
    );
    expect(written(single, [...TAG_AT, 'example'], false)).toBe(NOTES_HTTP);
    // One written as a reference gives none of its own.
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'parameters', '0', 'examples', 'few'])).toBeNull();
    expect(plan(NOTES_HTTP, ['paths', '/notes', 'get', 'parameters', '9', 'examples', 'few'])).toBeNull();
  });

  it('writes the examples of a header and of a reusable parameter the same way', () => {
    const LINK =
      "              description: The next page's address\n              schema:\n                type: string\n";
    const LINK_AT = ['paths', '/notes', 'get', 'responses', '200', 'headers', 'Link'];
    expect(written(NOTES_HTTP, [...LINK_AT, 'examples', 'next'])).toBe(
      NOTES_HTTP.replace(LINK, `${LINK}              examples:\n                next:\n                  value: ''\n`),
    );
    const LIMIT = '        type: integer\n        default: 20\n';
    expect(written(NOTES_HTTP, ['components', 'parameters', 'limit', 'examples', 'few'])).toBe(
      NOTES_HTTP.replace(LIMIT, `${LIMIT}      examples:\n        few:\n          value: ''\n`),
    );
  });

  it('has no plan for a text that is no name, a name an example beside it goes by, and none to write with no name', () => {
    expect(plan(NOTES_HTTP, [...JSON_OK, 'examples', 'firstPage'])).toBeNull();
    for (const name of ['', ' ', ' led', 'trailed ', 'two\nlines']) {
      expect(plan(NOTES_HTTP, [...JSON_OK, 'examples', name]), JSON.stringify(name)).toBeNull();
    }
    expect(plan(NOTES_HTTP, [...CSV_OK, 'example'])).toBeNull();
    // The one with no name takes the format's word for it: no example beside it goes by that.
    const line = unnamed('              example: ok\n');
    expect(plan(line, [...CSV_OK, 'examples', 'example'])).toBeNull();
    expect(plan(NOTES_HTTP, [...CSV_OK, 'examples', 'example'])).not.toBeNull();
  });

  it('has no plan for one to take out that is not there', () => {
    expect(plan(NOTES_HTTP, [...JSON_OK, 'examples', 'empty'], false)).toBeNull();
    expect(plan(NOTES_HTTP, [...CSV_OK, 'examples', 'onePage'], false)).toBeNull();
    expect(plan(NOTES_HTTP, [...CSV_OK, 'example'], false)).toBeNull();
  });

  it('has no plan where a content type gives its examples both ways, is not written, or is read through a reference', () => {
    const both = NOTES_HTTP.replace(NAMED, `              example: {}\n${NAMED}`);
    if (both === NOTES_HTTP) throw new Error('the fixture writes its examples otherwise');
    expect(plan(both, [...JSON_OK, 'examples', 'empty'])).toBeNull();
    expect(
      plan(NOTES_HTTP, ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/html', 'examples', 'a']),
    ).toBeNull();
    const unauthorized = ['paths', '/notes', 'get', 'responses', '401', 'content', 'application/problem+json'];
    expect(plan(NOTES_HTTP, [...unauthorized, 'examples', 'a'])).toBeNull();
  });

  it('has no plan where a page writes no entry by itself: examples in braces, a key that says no map', () => {
    const braces = NOTES_HTTP.replace(
      NAMED,
      "              examples: { firstPage: { $ref: '#/components/examples/notePage' } }\n",
    );
    if (braces === NOTES_HTTP) throw new Error('the fixture writes its examples otherwise');
    expect(plan(braces, [...JSON_OK, 'examples', 'empty'])).toBeNull();
    expect(plan(braces, [...JSON_OK, 'examples', 'firstPage'], false)).toBeNull();
    const none = NOTES_HTTP.replace(CSV, `${CSV}              examples: {}\n`);
    expect(plan(none, [...CSV_OK, 'examples', 'onePage'])).toBeNull();
    const unsaid = NOTES_HTTP.replace(CSV, `${CSV}              examples:\n`);
    expect(plan(unsaid, [...CSV_OK, 'examples', 'onePage'])).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that writes no such example', () => {
    const path = [...JSON_OK, 'examples', 'empty'];
    expect(planSpecEntry('openapi: [', 'openapi-3.1', 'yaml', { path, held: true })).toBeNull();
    expect(planSpecEntry(NOTES_HTTP, 'openapi-3.1', 'json', { path, held: true })).toBeNull();
    expect(planSpecEntry(NOTES_HTTP, 'asyncapi', 'yaml', { path, held: true })).toBeNull();
  });
});

describe('the value of an example of an OpenAPI text written anew whole', () => {
  const TEXT_VALUE = [
    'components',
    'requestBodies',
    'NoteInput',
    'content',
    'application/json',
    'examples',
    'text',
    'value',
  ];
  const PAGE_VALUE = ['components', 'examples', 'notePage', 'value'];
  const CSV_OK = ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv'];
  const SAID = '              value:\n                title: Release checklist\n';
  const PAGE = '      value:\n        items: []\n        nextCursor: null\n';
  const CSV = '            text/csv:\n              schema:\n                type: string\n';

  const plan = (content: string, path: string[], json: string) =>
    planSpecData(content, 'openapi-3.1', 'yaml', { path, json });

  /** The text once the plan is written, as the tab writes it in one edit. */
  function written(content: string, path: string[], json: string): string | null {
    const asked = plan(content, path, json);
    return asked === null
      ? null
      : content.slice(0, asked.plan.offset) + asked.plan.text + content.slice(asked.plan.end);
  }

  it('writes the lines of the value over, as the text’s syntax writes what the JSON says', () => {
    expect(written(NOTES_HTTP, TEXT_VALUE, '{"title":"Shopping","tags":["home","week"],"done":false}')).toBe(
      NOTES_HTTP.replace(
        SAID,
        '              value:\n                title: Shopping\n                tags:\n                  - home\n                  - week\n                done: false\n',
      ),
    );
    expect(written(NOTES_HTTP, PAGE_VALUE, '{"items":[{"id":"note_1"}],"nextCursor":"b2Zm"}')).toBe(
      NOTES_HTTP.replace(PAGE, '      value:\n        items:\n          - id: note_1\n        nextCursor: b2Zm\n'),
    );
  });

  it('writes an empty collection and a plain value on the key’s line', () => {
    expect(written(NOTES_HTTP, TEXT_VALUE, '{}')).toBe(NOTES_HTTP.replace(SAID, '              value: {}\n'));
    expect(written(NOTES_HTTP, TEXT_VALUE, '"none"')).toBe(NOTES_HTTP.replace(SAID, '              value: none\n'));
    expect(written(NOTES_HTTP, PAGE_VALUE, 'null')).toBe(NOTES_HTTP.replace(PAGE, '      value: null\n'));
  });

  it('writes the one a content type gives with no name the same way, a text of lines as a block', () => {
    const block = NOTES_HTTP.replace(
      CSV,
      `${CSV}              example: |\n                id,title\n                note_1,Release\n`,
    );
    if (block === NOTES_HTTP) throw new Error('the fixture writes its content type otherwise');
    expect(written(block, [...CSV_OK, 'example'], '"id\\nnote_2\\n"')).toBe(
      NOTES_HTTP.replace(CSV, `${CSV}              example: |\n                id\n                note_2\n`),
    );
  });

  it('writes a parameter’s example the same way, under an item of a list: its one with no name, and one it names', () => {
    const TAG =
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n';
    const TAG_AT = ['paths', '/notes', 'get', 'parameters', '1'];
    const single = NOTES_HTTP.replace(TAG, `${TAG}          example: release\n`);
    if (single === NOTES_HTTP) throw new Error('the fixture writes its parameter otherwise');
    expect(written(single, [...TAG_AT, 'example'], '"release checklist"')).toBe(
      NOTES_HTTP.replace(TAG, `${TAG}          example: release checklist\n`),
    );
    const named = NOTES_HTTP.replace(
      TAG,
      `${TAG}          examples:\n            oneWord:\n              value: release\n`,
    );
    expect(written(named, [...TAG_AT, 'examples', 'oneWord', 'value'], '["a","b"]')).toBe(
      NOTES_HTTP.replace(
        TAG,
        `${TAG}          examples:\n            oneWord:\n              value:\n                - a\n                - b\n`,
      ),
    );
  });

  it('takes back what it wrote: the value given and the one before is the text before', () => {
    const next = written(NOTES_HTTP, TEXT_VALUE, '{"title":"Shopping"}') ?? '';
    expect(written(next, TEXT_VALUE, '{"title":"Release checklist"}')).toBe(NOTES_HTTP);
  });

  it('leaves the caret above the lines it writes, on the key of what holds the value', () => {
    const asked = plan(NOTES_HTTP, TEXT_VALUE, '{}');
    if (asked === null) throw new Error('no value is written');
    expect(asked.kind).toBe('over');
    expect(NOTES_HTTP.slice(asked.caret, asked.caret + 'text:'.length)).toBe('text:');
    expect(asked.caret).toBeLessThan(asked.plan.offset);
  });

  it('has no plan for the value the text says already, however the JSON is spaced', () => {
    expect(plan(NOTES_HTTP, TEXT_VALUE, '{"title":"Release checklist"}')).toBeNull();
    expect(plan(NOTES_HTTP, TEXT_VALUE, '{\n  "title": "Release checklist"\n}')).toBeNull();
    expect(plan(NOTES_HTTP, PAGE_VALUE, '{"items":[],"nextCursor":null}')).toBeNull();
  });

  it('has no plan for a text that is no JSON, and one that says a name twice', () => {
    for (const json of ['', '{s}', '{"title": }', 'title: Shopping', '{"a":1,"a":2}']) {
      expect(plan(NOTES_HTTP, TEXT_VALUE, json), JSON.stringify(json)).toBeNull();
    }
  });

  it('has no plan for a place that holds no data, and for a value the text does not write', () => {
    expect(plan(NOTES_HTTP, TEXT_VALUE.slice(0, -1), '{}')).toBeNull();
    expect(plan(NOTES_HTTP, [...TEXT_VALUE.slice(0, -1), 'summary'], '"A note"')).toBeNull();
    expect(plan(NOTES_HTTP, ['info', 'title'], '"Notes"')).toBeNull();
    // An example named by a reference writes no value of its own, and a content type that gives none no example.
    const first = [
      'paths',
      '/notes',
      'get',
      'responses',
      '200',
      'content',
      'application/json',
      'examples',
      'firstPage',
    ];
    expect(plan(NOTES_HTTP, [...first, 'value'], '{}')).toBeNull();
    expect(plan(NOTES_HTTP, [...CSV_OK, 'example'], '"a"')).toBeNull();
  });

  it('has no plan where a page writes no entry by itself: an example in braces', () => {
    const braces = NOTES_HTTP.replace(
      `            text:\n              summary: A text note\n${SAID}`,
      '            text: { summary: A text note, value: { title: Release checklist } }\n',
    );
    if (braces === NOTES_HTTP) throw new Error('the fixture writes its example otherwise');
    expect(plan(braces, TEXT_VALUE, '{}')).toBeNull();
  });

  it('has no plan for a text that does not parse, one written in JSON, or a format that writes no such value', () => {
    expect(planSpecData('openapi: [', 'openapi-3.1', 'yaml', { path: TEXT_VALUE, json: '{}' })).toBeNull();
    expect(planSpecData(NOTES_HTTP, 'openapi-3.1', 'json', { path: TEXT_VALUE, json: '{}' })).toBeNull();
    expect(planSpecData(NOTES_HTTP, 'asyncapi', 'yaml', { path: TEXT_VALUE, json: '{}' })).toBeNull();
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

  it('takes a comment written under an entry and leaves the entry after it whole, where both stand under another', () => {
    // The parser ends an entry a comment follows where the next one starts, past that line's indentation.
    expect(taken('a:\n  b:\n    x: 1\n    # under b\n  c: 3\n', 'b')).toBe('a:\n  c: 3\n');
    expect(taken('a:\n  b: 1 # one\n  # under b\n  c: 3\n', 'b')).toBe('a:\n  # under b\n  c: 3\n');
  });

  it('takes a part with a comment under its last line, and leaves the part after it whole', () => {
    const noted = NOTE_TOPICS.replace(
      '    protocol: mqtt\n  serverVariables:\n',
      '    protocol: mqtt\n      # local only\n  serverVariables:\n',
    );
    expect(noted).not.toBe(NOTE_TOPICS);
    expect(removed(noted, 'component:servers:local')).toBe(
      NOTE_TOPICS.replace('  servers:\n    local:\n      host: localhost:1883\n      protocol: mqtt\n', ''),
    );
    const two = NOTE_TOPICS.replace(
      "      description: The broker's user name and password\n",
      "      description: The broker's user name and password\n      # issued by the operator\n",
    );
    expect(two).not.toBe(NOTE_TOPICS);
    expect(removed(two, 'component:securitySchemes:userPassword')).toBe(
      NOTE_TOPICS.replace(linesFrom(NOTE_TOPICS, '    userPassword:', '    clientCertificate:'), ''),
    );
  });

  it('takes the entry above with an only entry, as far up as one would be left with nothing', () => {
    expect(taken('a: 1\nb:\n  c:\n    d: 1\n', 'd')).toBe('a: 1\n');
    expect(taken('a: 1\nb:\n  c:\n    d: 1\n  e: 2\n', 'd')).toBe('a: 1\nb:\n  e: 2\n');
  });

  it('writes a text with CRLF line ends as it was, less the entry', () => {
    expect(taken('a: 1\r\n\r\nb:\r\n  x: 1\r\n\r\nc: 3\r\n', 'b')).toBe('a: 1\r\n\r\nc: 3\r\n');
  });

  it('has no plan in a flow collection, after anything else on its line, for a mapping’s only entry nothing names, or where an alias would be left', () => {
    expect(taken('a: {b: 1, c: 2}\n', 'b')).toBeNull();
    expect(taken('a: {\n  b: 1,\n  c: 2\n}\nd: 4\n', 'b')).toBeNull();
    expect(taken('a:\n  - - b: 1\n      c: 2\n', 'b')).toBeNull();
    expect(taken('a:\n  - b: 1\n', 'b')).toBeNull();
    expect(taken('a: 1\n', 'a')).toBeNull();
    expect(taken('a: &one\n  x: 1\nb: *one\n', 'a')).toBeNull();
    expect(taken('a: 1\nb: 2\n', 'z')).toBeNull();
  });

  it('takes an entry of a mapping a sequence lists once its key starts a line', () => {
    expect(taken('a:\n  - b: 1\n    c: 2\n', 'c')).toBe('a:\n  - b: 1\n');
  });

  it('takes an entry that stands on a sequence’s line up to the key after it, which then stands there', () => {
    expect(taken('a:\n  - b: 1\n    c: 2\n', 'b')).toBe('a:\n  - c: 2\n');
    expect(taken('a:\n  - b:\n      - x\n      - y\n    c: 2\n    d: 3\ne: 4\n', 'b')).toBe(
      'a:\n  - c: 2\n    d: 3\ne: 4\n',
    );
    expect(taken('a:\r\n  - b: 1\r\n    c: 2\r\n', 'b')).toBe('a:\r\n  - c: 2\r\n');
    // What is written between the two keys goes with it: a comment has no line left to stand on.
    expect(taken('a:\n  - b: 1 # one\n    # about c\n    c: 2\n', 'b')).toBe('a:\n  - c: 2\n');
    // The text is left reading: an alias to an anchor the entry held keeps it.
    expect(taken('a:\n  - b: &one 1\n    c: *one\n', 'b')).toBeNull();
  });

  it('takes an entry and no entry above it where it is asked so: a mapping’s only entry leaves it written as an empty one', () => {
    const alone = (content: string, key: string): string | null => {
      const root = parseYamlRoot(content);
      if (root === null) throw new Error('the text does not parse');
      const plan = planYamlEntryRemoval(content, root, content.indexOf(`${key}:`));
      return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
    };
    expect(alone('a: 1\nb:\n  c: 1\n  d: 2\n', 'c')).toBe('a: 1\nb:\n  d: 2\n');
    expect(alone('a: 1\nb:\n  c:\n    d: 1\n  e: 2\n', 'd')).toBe('a: 1\nb:\n  c: {}\n  e: 2\n');
    expect(alone('a: 1\n', 'a')).toBeNull();
    expect(alone('a: 1\nb: 2\n', 'z')).toBeNull();
  });
});
