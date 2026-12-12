/**
 * A named entry of a YAML text given another name — the key, and every
 * reference of the text that goes through the entry.
 *
 * Pins the contract: a reference is a `$ref` key saying a pointer from
 * the text's root; one that leads to the entry, into it, or from inside
 * it back to it says the new name where it said the old, every other
 * name of the pointer as written, `/` and `~` written as a pointer
 * writes them. Each is written over its own stretch, in the quotes it
 * stands in, once where an anchor holds it. A reference that goes
 * another way, one to another file, and a pointer written anywhere but
 * under a `$ref` stay as they are. No plan where a reference through
 * the entry is written as a block, and for an entry no chain of names
 * leads to. An entry is found by the chain that leads to it too, for
 * one that has no row — names, and a sequence's places as a reference
 * writes them: the same plan, where its own mapping is in block style;
 * whether it can be named anew is said without a name.
 */

import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { pointerRenamed } from '@openheaders/ui/workbench/components/specs/spec-doc-values';
import type { SpecReplacement } from '@openheaders/ui/workbench/components/specs/spec-insertion';
import { parseYamlRoot } from '@openheaders/ui/workbench/components/specs/yaml-insert';
import {
  planYamlRename,
  planYamlRenameAt,
  yamlRenamesAt,
} from '@openheaders/ui/workbench/components/specs/yaml-rename';
import { describe, expect, it } from 'vitest';

function rootOf(content: string) {
  const root = parseYamlRoot(content);
  if (root === null) throw new Error('the text does not parse');
  return root;
}

/** Where the key `key:` starts on a line of its own. */
function keyAt(content: string, key: string): number {
  const at = content.indexOf(`\n${key}:`);
  if (at === -1) throw new Error(`the text has no line ${key}:`);
  return at + 1 + (key.length - key.trimStart().length);
}

function planned(content: string, key: string, name: string) {
  return planYamlRename(rootOf(content), keyAt(content, key), name);
}

function apply(content: string, stretches: readonly SpecReplacement[]): string {
  return [...stretches]
    .sort((a, b) => b.offset - a.offset)
    .reduce((text, { offset, end, text: next }) => text.slice(0, offset) + next + text.slice(end), content);
}

/** The text with the entry under `key:` named `name`; null where there is no plan. */
function renamed(content: string, key: string, name: string): string | null {
  const plan = planned(content, key, name);
  return plan === null ? null : apply(content, [plan.key, ...plan.references]);
}

const TEXT = [
  'channels:',
  '  notes:',
  '    address: notes',
  '    messages:',
  '      created:',
  '        payload:',
  "          $ref: '#/channels/notes/messages/created/x-shape' # its own",
  '  other:',
  "    $ref: '#/servers/notes'",
  'operations:',
  '  onCreated:',
  '    channel:',
  "      $ref: '#/channels/notes' # the channel",
  '    messages:',
  "      - $ref: '#/channels/notes/messages/created'",
  '      - $ref: "#/channels/notes/messages/created"',
  "      - $ref: '#/channels/other/messages/created'",
  '',
].join('\n');

describe('a pointer given another name for a place it goes through', () => {
  it('says the name for a pointer to the place, and for one into it, the names after it as written', () => {
    expect(pointerRenamed('#/channels/notes', ['channels', 'notes'], 'topics')).toBe('#/channels/topics');
    expect(pointerRenamed('#/channels/notes/messages/a~1b', ['channels', 'notes'], 'topics')).toBe(
      '#/channels/topics/messages/a~1b',
    );
    expect(
      pointerRenamed('#/channels/notes/messages/created', ['channels', 'notes', 'messages', 'created'], 'made'),
    ).toBe('#/channels/notes/messages/made');
  });

  it('writes a `/` and a `~` of the name as a pointer writes them, and reads them in the names above it', () => {
    expect(pointerRenamed('#/channels/notes', ['channels', 'notes'], 'user/signed~up')).toBe(
      '#/channels/user~1signed~0up',
    );
    expect(pointerRenamed('#/channels/user~1signed~0up/messages/m', ['channels', 'user/signed~up'], 'plain')).toBe(
      '#/channels/plain/messages/m',
    );
    expect(pointerRenamed('#/a~1b/c', ['a/b', 'c'], 'd')).toBe('#/a~1b/d');
    // `~01` is a `~` then a `1`, never a `/`.
    expect(pointerRenamed('#/channels/a~01', ['channels', 'a~1'], 'b')).toBe('#/channels/b');
    expect(pointerRenamed('#/channels/a~01', ['channels', 'a/'], 'b')).toBeNull();
  });

  it('has none for a pointer that goes another way, a shorter one, and one to another file', () => {
    const place = ['channels', 'notes'];
    expect(pointerRenamed('#/channels/note', place, 'topics')).toBeNull();
    expect(pointerRenamed('#/channels/notesArchive', place, 'topics')).toBeNull();
    expect(pointerRenamed('#/servers/notes', place, 'topics')).toBeNull();
    expect(pointerRenamed('#/components/channels/notes', place, 'topics')).toBeNull();
    expect(pointerRenamed('#/channels', place, 'topics')).toBeNull();
    expect(pointerRenamed('shared.yaml#/channels/notes', place, 'topics')).toBeNull();
    expect(pointerRenamed('#channels/notes', place, 'topics')).toBeNull();
    // A file's own path may end with the place's names: it is no pointer.
    expect(pointerRenamed('./channels/notes', place, 'topics')).toBeNull();
    expect(pointerRenamed('a/channels/notes', place, 'topics')).toBeNull();
  });
});

describe('a named entry of a YAML text given another name', () => {
  it('writes its key, and every reference to it, into it, and from inside it back to it', () => {
    expect(renamed(TEXT, '  notes', 'topics')).toBe(
      TEXT.replace('  notes:', '  topics:').replaceAll('#/channels/notes', '#/channels/topics'),
    );
  });

  it('says in the references the name the key says: the spaces around a typed name left out of both', () => {
    expect(renamed(TEXT, '  notes', '  topics ')).toBe(renamed(TEXT, '  notes', 'topics'));
  });

  it('keeps a reference on its line however long the name is, in either quotes', () => {
    const long = Array.from({ length: 24 }, (_, index) => `word${index}`).join(' ');
    const next = renamed(TEXT, '  notes', long) ?? '';
    expect(next).toContain(`      $ref: '#/channels/${long}' # the channel\n`);
    expect(next).toContain(`      - $ref: "#/channels/${long}/messages/created"\n`);
    expect(next.split('\n')).toHaveLength(TEXT.split('\n').length);
  });

  it('says the key apart from the references, which stand in the order the text writes them', () => {
    const plan = planned(TEXT, '  notes', 'topics');
    expect(plan?.key).toEqual({ offset: keyAt(TEXT, '  notes'), end: keyAt(TEXT, '  notes') + 5, text: 'topics' });
    expect(plan?.references.map((reference) => reference.text)).toEqual([
      "'#/channels/topics/messages/created/x-shape'",
      "'#/channels/topics'",
      "'#/channels/topics/messages/created'",
      '"#/channels/topics/messages/created"',
    ]);
    const offsets = plan?.references.map((reference) => reference.offset) ?? [];
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
  });

  it('writes each reference over its own stretch: its quotes kept, a comment after it and every other line as they are', () => {
    const next = renamed(TEXT, '  notes', 'topics') ?? '';
    expect(next).toContain("      $ref: '#/channels/topics' # the channel\n");
    expect(next).toContain('      - $ref: "#/channels/topics/messages/created"\n');
    expect(next).toContain("          $ref: '#/channels/topics/messages/created/x-shape' # its own\n");
    // Another section's part of the same name, and another channel's message, are no reference to it.
    expect(next).toContain("    $ref: '#/servers/notes'\n");
    expect(next).toContain("      - $ref: '#/channels/other/messages/created'\n");
  });

  it('follows an entry written under another: the references through it, and none that stop above it', () => {
    const next = renamed(TEXT, '      created', 'made') ?? '';
    expect(next).toBe(
      TEXT.replace('      created:', '      made:').replaceAll(
        '#/channels/notes/messages/created',
        '#/channels/notes/messages/made',
      ),
    );
    expect(next).toContain("      $ref: '#/channels/notes' # the channel\n");
    expect(next).toContain("      - $ref: '#/channels/other/messages/created'\n");
  });

  it('writes a name that holds `/` or `~` as the text needs it in a key and as a pointer writes it in a reference', () => {
    const next = renamed(TEXT, '  notes', 'user/signed~up') ?? '';
    expect(next).toContain('\n  user/signed~up:\n');
    expect(next).toContain("      $ref: '#/channels/user~1signed~0up' # the channel\n");
    expect(next).toContain("      - $ref: '#/channels/user~1signed~0up/messages/created'\n");
    // And names it back: the references are found by the name the key says, not by how they write it.
    expect(renamed(next, '  user/signed~up', 'notes')).toBe(TEXT);
  });

  it('writes a name the quotes need written out: a quote doubled in single quotes, escaped in double', () => {
    const next = renamed(TEXT, '  notes', 'it\'s "new"') ?? '';
    expect(next).toContain("      $ref: '#/channels/it''s \"new\"' # the channel\n");
    expect(next).toContain('      - $ref: "#/channels/it\'s \\"new\\"/messages/created"\n');
    expect(rootOf(next).getIn(['operations', 'onCreated', 'channel', '$ref'])).toBe('#/channels/it\'s "new"');
  });

  it('follows a reference in flow style, under a quoted key, and one written over lines in its quotes', () => {
    const text = [
      'servers:',
      '  main:',
      '    host: a.openheaders.io',
      'channels:',
      '  notes:',
      '    servers: [{ $ref: \'#/servers/main\' }, { "$ref": "#/servers/main" }]',
      '    x-long:',
      "      $ref: '#/servers/main/bindings/a",
      "        b'",
      '',
    ].join('\n');
    expect(renamed(text, '  main', 'core')).toBe(
      [
        'servers:',
        '  core:',
        '    host: a.openheaders.io',
        'channels:',
        '  notes:',
        '    servers: [{ $ref: \'#/servers/core\' }, { "$ref": "#/servers/core" }]',
        '    x-long:',
        "      $ref: '#/servers/core/bindings/a b'",
        '',
      ].join('\n'),
    );
  });

  it('leaves what is no reference of the text: another file’s, a comment, a description, a pointer under another key', () => {
    const text = [
      'servers:',
      '  main:',
      "    description: See '#/servers/main'.",
      'channels:',
      '  notes:',
      '    servers:',
      "      - $ref: 'shared.yaml#/servers/main'",
      "      # - $ref: '#/servers/main'",
      "    x-ref: '#/servers/main'",
      '    $ref:',
      "      nested: '#/servers/main'",
      '  count:',
      '    $ref: 5',
      '',
    ].join('\n');
    const plan = planned(text, '  main', 'core');
    expect(plan?.references).toEqual([]);
    expect(renamed(text, '  main', 'core')).toBe(text.replace('  main:', '  core:'));
  });

  it('writes once a reference an anchor holds, whatever stands for it by an alias', () => {
    const text = [
      'servers:',
      '  main:',
      '    host: a.openheaders.io',
      'channels:',
      '  notes:',
      '    servers: &on',
      "      - $ref: '#/servers/main'",
      '  other:',
      '    servers: *on',
      '',
    ].join('\n');
    expect(planned(text, '  main', 'core')?.references).toHaveLength(1);
    const next = renamed(text, '  main', 'core') ?? '';
    expect(next).toBe(text.replace('  main:', '  core:').replace('#/servers/main', '#/servers/core'));
    expect(parseSpecDocument(next)?.toJS()).toMatchObject({
      channels: { other: { servers: [{ $ref: '#/servers/core' }] } },
    });
  });

  it('names an entry whose name, or a name above it, the text writes as a number or in quotes', () => {
    const text = [
      'responses:',
      '  200:',
      '    description: Fine',
      "  'not found':",
      '    description: None',
      'uses:',
      "  - $ref: '#/responses/200'",
      "  - $ref: '#/responses/not found/description'",
      '',
    ].join('\n');
    expect(renamed(text, '  200', 'ok')).toBe(
      text.replace('  200:', '  ok:').replace('#/responses/200', '#/responses/ok'),
    );
    const at = text.indexOf("'not found'");
    const plan = planYamlRename(rootOf(text), at, 'missing');
    expect(plan?.key).toEqual({ offset: at, end: at + "'not found'".length, text: 'missing' });
    expect(plan?.references.map((reference) => reference.text)).toEqual(["'#/responses/missing/description'"]);
  });

  it('has no plan where a reference through the entry is written as a block, literal or folded', () => {
    const block = (mark: string) =>
      ['servers:', '  main:', '    host: a', 'uses:', `  $ref: ${mark}`, '    #/servers/main', ''].join('\n');
    expect(planned(block('|-'), '  main', 'core')).toBeNull();
    expect(planned(block('>-'), '  main', 'core')).toBeNull();
    // A block that goes another way stops nothing.
    const other = block('|-').replace('#/servers/main', '#/servers/other');
    expect(renamed(other, '  main', 'core')).toBe(other.replace('  main:', '  core:'));
  });

  it('has no plan for an entry a sequence stands above, which no chain of names leads to', () => {
    const text = ['list:', '  - main:', '      host: a', '    other: b', 'top:', '  main: c', ''].join('\n');
    expect(planYamlRename(rootOf(text), text.indexOf('main'), 'core')).toBeNull();
    expect(planYamlRename(rootOf(text), text.lastIndexOf('main'), 'core')).not.toBeNull();
  });

  it('has no plan for an entry under a key that is no name: one the text reads as true', () => {
    const text = ['true:', '  main: a', 'named:', '  main: b', ''].join('\n');
    expect(planYamlRename(rootOf(text), text.indexOf('main'), 'core')).toBeNull();
    expect(planYamlRename(rootOf(text), text.lastIndexOf('main'), 'core')).not.toBeNull();
  });

  it('has no plan for no name, a name of two lines, the name the entry has, one its mapping holds, and a place that starts no key', () => {
    expect(planned(TEXT, '  notes', '   ')).toBeNull();
    expect(planned(TEXT, '  notes', 'a\nb')).toBeNull();
    expect(planned(TEXT, '  notes', ' notes ')).toBeNull();
    expect(planned(TEXT, '  notes', 'other')).toBeNull();
    expect(planYamlRename(rootOf(TEXT), keyAt(TEXT, '  notes') + 1, 'topics')).toBeNull();
    // Another mapping's name is free.
    expect(planned(TEXT, '  notes', 'onCreated')).not.toBeNull();
  });
});

describe('an entry of a YAML text found by the names that lead to it', () => {
  const BODIES = [
    'content:',
    '  application/json:',
    '    schema:',
    '      type: object',
    "  'text/plain; charset=utf-8':",
    '    schema:',
    '      type: string',
    'codes:',
    '  200:',
    '    fine: true',
    'uses:',
    "  $ref: '#/content/application~1json/schema'",
    'flow: { one: 1, two: 2 }',
    '',
  ].join('\n');
  const block = (mark: string) =>
    ['servers:', '  main:', '    host: a', 'uses:', `  $ref: ${mark}`, '    #/servers/main', ''].join('\n');

  it('is given the plan of the entry whose key starts there', () => {
    expect(planYamlRenameAt(rootOf(TEXT), ['channels', 'notes'], 'topics')).toEqual(planned(TEXT, '  notes', 'topics'));
    expect(planYamlRenameAt(rootOf(TEXT), ['channels', 'notes', 'messages', 'created'], 'made')).toEqual(
      planned(TEXT, '      created', 'made'),
    );
  });

  it('is found under a name the text writes with a `/`, in quotes or as a number', () => {
    const root = rootOf(BODIES);
    const json = planYamlRenameAt(root, ['content', 'application/json'], 'application/xml');
    expect(json?.key).toEqual({
      offset: BODIES.indexOf('application/json'),
      end: BODIES.indexOf('application/json') + 'application/json'.length,
      text: 'application/xml',
    });
    expect(json?.references.map((reference) => reference.text)).toEqual(["'#/content/application~1xml/schema'"]);
    const quoted = planYamlRenameAt(root, ['content', 'text/plain; charset=utf-8'], 'text/plain');
    expect(quoted?.key).toEqual({
      offset: BODIES.indexOf("'text/plain"),
      end: BODIES.indexOf("'text/plain") + "'text/plain; charset=utf-8'".length,
      text: 'text/plain',
    });
    expect(planYamlRenameAt(root, ['codes', '200'], 'ok')?.key.text).toBe('ok');
  });

  it('writes a name the text needs in quotes in them, and plain in the reference through it', () => {
    const plan = planYamlRenameAt(rootOf(BODIES), ['content', 'application/json'], '*/*');
    expect(plan?.key.text).toBe("'*/*'");
    expect(plan?.references.map((reference) => reference.text)).toEqual(["'#/content/*~1*/schema'"]);
  });

  it('is found through a sequence by its item’s place, and a reference through that place says the new name', () => {
    const LISTED = [
      'parameters:',
      '  - name: q',
      '    examples:',
      '      oneWord:',
      '        value: release',
      '      phrase:',
      '        value: release checklist',
      'uses:',
      "  $ref: '#/parameters/0/examples/oneWord'",
      '',
    ].join('\n');
    const at = ['parameters', '0', 'examples', 'oneWord'];
    const plan = planYamlRenameAt(rootOf(LISTED), at, 'single');
    expect(plan?.key).toEqual({
      offset: LISTED.indexOf('oneWord'),
      end: LISTED.indexOf('oneWord') + 'oneWord'.length,
      text: 'single',
    });
    expect(plan?.references.map((reference) => reference.text)).toEqual(["'#/parameters/0/examples/single'"]);
    expect(yamlRenamesAt(rootOf(LISTED), at)).toBe(true);
    // The plan's own refusals hold there: a name the one beside it goes by.
    expect(planYamlRenameAt(rootOf(LISTED), at, 'phrase')).toBeNull();
    // A place past the list's last item leads to none.
    expect(planYamlRenameAt(rootOf(LISTED), ['parameters', '1', 'examples', 'oneWord'], 'single')).toBeNull();
    expect(yamlRenamesAt(rootOf(LISTED), ['parameters', '1', 'examples', 'oneWord'])).toBe(false);
  });

  it('has no plan for a chain that leads to no entry, for none, and for an entry in flow style', () => {
    expect(planYamlRenameAt(rootOf(TEXT), [], 'topics')).toBeNull();
    expect(planYamlRenameAt(rootOf(TEXT), ['channels', 'missing'], 'topics')).toBeNull();
    expect(planYamlRenameAt(rootOf(TEXT), ['channels', 'notes', 'address', 'deeper'], 'topics')).toBeNull();
    expect(planYamlRenameAt(rootOf(TEXT), ['operations', 'onCreated', 'messages', '9', '$ref'], 'ref')).toBeNull();
    expect(planYamlRenameAt(rootOf(BODIES), ['flow', 'one'], 'first')).toBeNull();
    // The entry that holds a flow mapping is one of a mapping in block style.
    expect(planYamlRenameAt(rootOf(BODIES), ['flow'], 'braces')).not.toBeNull();
  });

  it('has the plan’s own refusals: the name the entry has, one its mapping holds, no name', () => {
    expect(planYamlRenameAt(rootOf(BODIES), ['content', 'application/json'], 'application/json')).toBeNull();
    expect(planYamlRenameAt(rootOf(BODIES), ['content', 'application/json'], 'text/plain; charset=utf-8')).toBeNull();
    expect(planYamlRenameAt(rootOf(BODIES), ['content', 'application/json'], '  ')).toBeNull();
  });

  it('can be named anew where the chain leads to it, whatever refers to it', () => {
    expect(yamlRenamesAt(rootOf(TEXT), ['channels', 'notes'])).toBe(true);
    expect(yamlRenamesAt(rootOf(TEXT), ['channels', 'notes', 'messages', 'created'])).toBe(true);
    expect(yamlRenamesAt(rootOf(BODIES), ['content', 'application/json'])).toBe(true);
    expect(yamlRenamesAt(rootOf(BODIES), ['content', 'text/plain; charset=utf-8'])).toBe(true);
    expect(yamlRenamesAt(rootOf(BODIES), ['codes', '200'])).toBe(true);
  });

  it('cannot where the chain leads to none, or into flow style', () => {
    expect(yamlRenamesAt(rootOf(TEXT), [])).toBe(false);
    expect(yamlRenamesAt(rootOf(TEXT), ['channels', 'missing'])).toBe(false);
    expect(yamlRenamesAt(rootOf(TEXT), ['operations', 'onCreated', 'messages', '9', '$ref'])).toBe(false);
    expect(yamlRenamesAt(rootOf(BODIES), ['flow', 'one'])).toBe(false);
  });

  it('cannot where a reference through the entry is written as a block, and can where the block goes another way', () => {
    expect(yamlRenamesAt(rootOf(block('|-')), ['servers', 'main'])).toBe(false);
    expect(yamlRenamesAt(rootOf(block('>-')), ['servers', 'main'])).toBe(false);
    expect(yamlRenamesAt(rootOf(block('|-').replace('#/servers/main', '#/servers/other')), ['servers', 'main'])).toBe(
      true,
    );
  });
});
