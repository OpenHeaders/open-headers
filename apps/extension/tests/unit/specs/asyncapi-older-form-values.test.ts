/**
 * What a page writes in place into an AsyncAPI 2.x text, each the way a
 * 2.x text says it: another name for a server and a security scheme,
 * which what names them by name follows; the servers a channel lists by
 * their names, ticked; the word an operation is written under, written
 * as the other while its channel has room; how a part may sign in, as
 * ways that name their schemes with the scopes asked of each; the types
 * a scheme of the text's version is one of; and the schemas a message
 * an operation is of and a parameter write — a type as a pick, what a
 * schema requires and allows as lists, a keyword more — with the
 * content types known for such a message.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import {
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCardField,
  type SpecCardSource,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecInsertion, SpecReplacement } from '@openheaders/ui/workbench/components/specs/spec-insertion';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import {
  planSpecField,
  planSpecListed,
  planSpecMember,
  planSpecName,
  planSpecRename,
  planSpecScheme,
} from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { specFieldsAt } from '@openheaders/ui/workbench/components/specs/spec-part-fields';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueKind } from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { specValueList } from '@openheaders/ui/workbench/components/specs/spec-value-lists';
import { specValueMembers } from '@openheaders/ui/workbench/components/specs/spec-value-members';
import { specValueName } from '@openheaders/ui/workbench/components/specs/spec-value-names';
import { specValueSchemes } from '@openheaders/ui/workbench/components/specs/spec-value-schemes';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTE_TOPICS_26 } from '../../__fixtures__/asyncapi-note-topics-26';

const EVENTS = ['channels', 'notes/{noteId}/events'];
const COMMANDS = ['channels', 'notes/commands'];
const PRODUCTION = ['servers', 'production'];

/** The fixture as a text of another 2.x version. */
const declaring = (version: string) => NOTE_TOPICS_26.replace('asyncapi: 2.6.0', `asyncapi: ${version}`);
/** The fixture with the channel's servers written on its key's line. */
const FLOW = NOTE_TOPICS_26.replace('    servers:\n      - production\n', '    servers: [production]\n');
/** The fixture with a scheme that declares its scopes, and a reusable trait of an operation as its last part. */
const DECLARED = `${NOTE_TOPICS_26.replace(
  '    tokens:\n      type: oauth2\n',
  `    tokens:
      type: oauth2
      flows:
        clientCredentials:
          tokenUrl: https://openheaders.io/oauth/token
          scopes:
            notes:read: Read notes
            notes:write: Change notes
            notes:admin: Manage every note
`,
)}  operationTraits:
    signed:
      summary: Signed by its sender
`;

function sourceOf(text: string): SpecCardSource {
  const groups = buildSpecOutlineGroups(text, 'asyncapi');
  if (groups === null) throw new Error('the text does not parse');
  return readSpecCardSource(text, 'asyncapi', groups);
}

function offsetOf(groups: readonly SpecOutlineNode[], outlineKey: string): number {
  for (const node of groups) {
    if (node.key === outlineKey && node.offset !== null) return node.offset;
    const inner = node.children.length > 0 ? offsetOf(node.children, outlineKey) : -1;
    if (inner !== -1) return inner;
  }
  return -1;
}

function renamed(text: string, outlineKey: string, name: string) {
  const groups = buildAsyncApiOutline(text);
  if (groups === null) throw new Error('the text has no outline');
  return planSpecRename(text, 'asyncapi', 'yaml', offsetOf(groups, outlineKey), name);
}

/** A text with a plan's stretch written: lines it did not hold, or a stretch written over. */
function written(text: string, plan: SpecInsertion | SpecReplacement | undefined): string {
  if (plan === undefined) throw new Error('nothing is written');
  const end = 'end' in plan ? plan.end : plan.offset;
  return text.slice(0, plan.offset) + plan.text + text.slice(end);
}

describe('a part of a 2.x text that is named by name, named anew', () => {
  it('a server: its key, and the item of every channel’s list that is its name', () => {
    const plan = renamed(NOTE_TOPICS_26, 'server:production', 'live');
    expect(plan?.stretches.map(({ offset, end, text }) => [NOTE_TOPICS_26.slice(offset, end), text])).toEqual([
      ['production', 'live'],
      ['production', 'live'],
    ]);
    const [key, item] = plan?.stretches ?? [];
    expect(NOTE_TOPICS_26.slice(key.offset - 2, key.end + 1)).toBe('  production:');
    expect(NOTE_TOPICS_26.slice(item.offset - 2, item.end)).toBe('- production');
    // The key leads the text's uses of it: the caret stays on it.
    expect(plan?.caret).toEqual({ from: key.offset, to: key.offset });
  });

  it('a server named on its list’s own line, and by no channel', () => {
    const flow = renamed(FLOW, 'server:production', 'live site');
    expect(flow?.stretches.map(({ offset, end, text }) => [FLOW.slice(offset, end), text])).toEqual([
      ['production', 'live site'],
      ['production', 'live site'],
    ]);
    expect(renamed(NOTE_TOPICS_26, 'server:development', 'local')?.stretches).toHaveLength(1);
    // A name another server goes by is none it takes.
    expect(renamed(NOTE_TOPICS_26, 'server:production', 'development')).toBeNull();
  });

  it('a security scheme: its key, and the key of every way that needs it — a server’s and an operation’s', () => {
    const plan = renamed(NOTE_TOPICS_26, 'component:securitySchemes:userPassword', 'basic');
    const stretches = plan?.stretches ?? [];
    expect(stretches.map(({ offset, end, text }) => [NOTE_TOPICS_26.slice(offset, end), text])).toEqual([
      ['userPassword', 'basic'],
      ['userPassword', 'basic'],
      ['userPassword', 'basic'],
    ]);
    expect(stretches.map(({ offset }) => NOTE_TOPICS_26.slice(offset - 2, offset))).toEqual(['- ', '- ', '  ']);
    // The type it says is a value of its own, and stays.
    const key = stretches[2];
    expect(NOTE_TOPICS_26.slice(key.end, key.end + 26)).toBe(':\n      type: userPassword');
    // Two ways above the key are each seven letters shorter.
    expect(plan?.caret).toEqual({ from: key.offset, to: key.offset - 14 });
  });

  it('a part of a 3.x text is named by reference alone', () => {
    const groups = buildAsyncApiOutline(NOTE_TOPICS);
    const server = groups?.[0].children[0];
    if (server === undefined || server.offset === null) throw new Error('the newer fixture has no server');
    const plan = planSpecRename(NOTE_TOPICS, 'asyncapi', 'yaml', server.offset, 'renamed');
    const over = (plan?.stretches ?? []).map(({ offset, end }) => NOTE_TOPICS.slice(offset, end));
    // Its key, and nothing else that is no reference.
    expect(over.filter((stretch) => !stretch.includes('#/'))).toEqual([server.label]);
  });
});

describe('the servers a channel of a 2.x text lists by their names', () => {
  const servers = [...EVENTS, 'servers'];

  it('are the document’s own servers, each written as its name, the listed ones marked', () => {
    expect(specValueList(sourceOf(NOTE_TOPICS_26), servers)).toEqual({
      parts: [
        { written: 'production', name: 'production', outlineKey: 'server:production', said: true },
        { written: 'development', name: 'development', outlineKey: 'server:development', said: false },
      ],
      strays: [],
    });
    // A word that is the name of no server is said as written, ruled out.
    const stray = NOTE_TOPICS_26.replace('      - production\n', '      - production\n      - staging\n');
    expect(specValueList(sourceOf(stray), servers)?.strays).toEqual([{ written: 'staging', ruledOut: true }]);
    // A channel that lists none has every server to tick.
    expect(specValueList(sourceOf(NOTE_TOPICS_26), [...COMMANDS, 'servers'])?.parts.map((part) => part.said)).toEqual([
      false,
      false,
    ]);
  });

  it('take a name more as a word, and their key with the first', () => {
    const more = planSpecListed(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
      path: servers,
      written: 'development',
      listed: true,
    });
    expect(more?.kind).toBe('add');
    expect(written(NOTE_TOPICS_26, more?.plan)).toContain('    servers:\n      - production\n      - development\n');
    const first = planSpecListed(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
      path: [...COMMANDS, 'servers'],
      written: 'production',
      listed: true,
    });
    expect(written(NOTE_TOPICS_26, first?.plan)).toContain('    servers:\n      - production\n  notes/presence:\n');
    // One it names already is none it takes again.
    expect(
      planSpecListed(NOTE_TOPICS_26, 'asyncapi', 'yaml', { path: servers, written: 'production', listed: true }),
    ).toBeNull();
  });

  it('lose a name, and their key with the last; on their key’s line they are written there', () => {
    const none = planSpecListed(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
      path: servers,
      written: 'production',
      listed: false,
    });
    expect(none?.kind).toBe('take');
    expect(written(NOTE_TOPICS_26, none?.plan)).toContain(
      '    description: Every change to a note.\n    parameters:\n',
    );
    const flow = planSpecListed(FLOW, 'asyncapi', 'yaml', { path: servers, written: 'development', listed: true });
    expect(written(FLOW, flow?.plan)).toContain('    servers: [production, development]\n');
  });

  it('say their place from the version that brought the list on, and where a channel writes one already', () => {
    const placeOf = (text: string, outlineKey: string) => {
      const [section] = buildSpecCardOf(sourceOf(text), outlineKey)?.sections ?? [];
      return section?.kind === 'links' ? section.listAt : undefined;
    };
    expect(placeOf(declaring('2.2.0'), 'channel:notes/commands')).toEqual([...COMMANDS, 'servers']);
    expect(placeOf(declaring('2.1.0'), 'channel:notes/commands')).toBeUndefined();
    expect(placeOf(declaring('2.1.0'), 'channel:notes/{noteId}/events')).toEqual(servers);
  });
});

describe('the word an operation of a 2.x text is written under', () => {
  const publish = [...COMMANDS, 'publish'];

  it('is one of the two, where its channel writes no operation under the other', () => {
    const names = specValueName(sourceOf(NOTE_TOPICS_26), publish);
    expect(names).toMatchObject({ taken: [], known: [], oneOf: ['publish', 'subscribe'] });
    expect(names?.fits?.('subscribe')).toBe(true);
    expect(names?.fits?.('receive')).toBe(false);
    // The two stand in one order, whichever the operation is written under.
    expect(specValueName(sourceOf(NOTE_TOPICS_26), [...EVENTS, 'subscribe'])?.oneOf).toEqual(['publish', 'subscribe']);
    expect(specValueName(sourceOf(NOTE_TOPICS_26), ['channels', 'notes/presence', 'publish'])).toBeNull();
    expect(specValueName(sourceOf(NOTE_TOPICS_26), COMMANDS)).toBeNull();
  });

  it('is written as the other: the key alone, what the operation says left as it is', () => {
    const plan = planSpecName(NOTE_TOPICS_26, 'asyncapi', 'yaml', { path: publish, name: 'subscribe' });
    expect(plan?.stretches.map(({ offset, end, text }) => [NOTE_TOPICS_26.slice(offset, end), text])).toEqual([
      ['publish', 'subscribe'],
    ]);
    expect(written(NOTE_TOPICS_26, plan?.stretches[0])).toContain(
      '    subscribe:\n      operationId: sendCreateNote\n',
    );
  });

  it('takes no other word, and none where the channel writes both', () => {
    expect(planSpecName(NOTE_TOPICS_26, 'asyncapi', 'yaml', { path: publish, name: 'publish' })).toBeNull();
    expect(planSpecName(NOTE_TOPICS_26, 'asyncapi', 'yaml', { path: publish, name: 'receive' })).toBeNull();
    expect(
      planSpecName(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
        path: ['channels', 'notes/presence', 'publish'],
        name: 'subscribe',
      }),
    ).toBeNull();
    expect(planSpecName(NOTE_TOPICS_26, 'asyncapi', 'yaml', { path: COMMANDS, name: 'subscribe' })).toBeNull();
  });
});

describe('how a part of a 2.x text may sign in', () => {
  const list = [...PRODUCTION, 'security'];

  it('can be given the schemes the text defines: a way those it does not name, a list those that are no way of it alone', () => {
    const source = sourceOf(NOTE_TOPICS_26);
    expect(specValueSchemes(source, list)).toEqual([
      { name: 'tokens', detail: 'oauth2' },
      { name: 'spare', detail: 'X509' },
    ]);
    expect(specValueSchemes(source, [...list, '0'])?.map((scheme) => scheme.name)).toEqual(['tokens', 'spare']);
    // A list that holds no way yet takes its first: there are no document's ways for it to take.
    expect(specValueSchemes(source, ['servers', 'development', 'security'])?.map((scheme) => scheme.name)).toEqual([
      'userPassword',
      'tokens',
      'spare',
    ]);
    expect(specValueSchemes(source, [...COMMANDS, 'security'])).toBeNull();
    expect(specValueSchemes(sourceOf(NOTE_TOPICS), ['servers', 'production', 'security'])).toBeNull();
  });

  it('takes a way more, its first with the list’s key, and a scheme more in a way', () => {
    const more = planSpecScheme(NOTE_TOPICS_26, 'asyncapi', 'yaml', { path: list, name: 'spare', held: true });
    expect(more?.kind).toBe('add');
    expect(written(NOTE_TOPICS_26, more?.plan)).toContain(
      '      - tokens: [notes:read, notes:write]\n      - spare: []\n',
    );
    const first = planSpecScheme(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
      path: ['servers', 'development', 'security'],
      name: 'userPassword',
      held: true,
    });
    expect(written(NOTE_TOPICS_26, first?.plan)).toContain(
      '    protocol: mqtt\n    security:\n      - userPassword: []\nchannels:\n',
    );
    const together = planSpecScheme(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
      path: [...list, '0'],
      name: 'spare',
      held: true,
    });
    expect(written(NOTE_TOPICS_26, together?.plan)).toContain('      - userPassword: []\n        spare: []\n');
  });

  it('loses a scheme: its way with it, and the list’s key with the last way', () => {
    const one = planSpecScheme(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
      path: [...list, '0'],
      name: 'userPassword',
      held: false,
    });
    expect(one?.kind).toBe('over');
    expect(written(NOTE_TOPICS_26, one?.plan)).toContain(
      '    security:\n      - tokens: [notes:read, notes:write]\n  development:\n',
    );
    const last = planSpecScheme(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
      path: [...COMMANDS, 'publish', 'security', '0'],
      name: 'userPassword',
      held: false,
    });
    expect(written(NOTE_TOPICS_26, last?.plan)).toContain(
      '      description: Publish to ask for a new note.\n      bindings:\n',
    );
  });

  it('is written into no text that writes its schemes in place, and at no other place', () => {
    expect(
      planSpecScheme(NOTE_TOPICS, 'asyncapi', 'yaml', {
        path: ['servers', 'production', 'security'],
        name: 'x',
        held: true,
      }),
    ).toBeNull();
    expect(
      planSpecScheme(NOTE_TOPICS_26, 'asyncapi', 'yaml', {
        path: [...COMMANDS, 'security'],
        name: 'spare',
        held: true,
      }),
    ).toBeNull();
  });

  it('says its place for an operation from the version that brought its list on', () => {
    const signIn = (text: string, outlineKey: string) =>
      buildSpecCardOf(sourceOf(text), outlineKey)?.sections.find((section) => section.kind === 'ways');
    expect(signIn(declaring('2.4.0'), 'asyncOperation:onNoteEvent')).toMatchObject({ ways: [] });
    expect(signIn(declaring('2.3.0'), 'asyncOperation:onNoteEvent')).toBeUndefined();
    // One that writes a list in an older text reads, and is changed, all the same.
    expect(signIn(declaring('2.3.0'), 'asyncOperation:sendCreateNote')).toMatchObject({
      at: [...COMMANDS, 'publish', 'security'],
    });
    expect(signIn(declaring('2.0.0'), 'server:development')).toMatchObject({ ways: [] });
  });
});

describe('the scopes a way of a 2.x text asks of a scheme', () => {
  const scopes = [...PRODUCTION, 'security', '1', 'tokens'];

  it('are words, with the ones the scheme declares and is not asked yet known for a new one', () => {
    expect(specValueMembers(sourceOf(NOTE_TOPICS_26), scopes)).toEqual({
      kind: 'string',
      members: ['notes:read', 'notes:write'],
    });
    expect(specValueMembers(sourceOf(DECLARED), scopes)).toEqual({
      kind: 'string',
      members: ['notes:read', 'notes:write'],
      known: ['notes:admin'],
    });
    // A scheme of a type that takes none, asked none, has no list here.
    expect(specValueMembers(sourceOf(NOTE_TOPICS_26), [...PRODUCTION, 'security', '0', 'userPassword'])).toBeNull();
  });

  it('take a word more, and stay under the scheme’s name with the last gone', () => {
    const more = planSpecMember(DECLARED, 'asyncapi', 'yaml', { path: scopes, text: 'notes:admin', held: true });
    expect(written(DECLARED, more?.plan)).toContain('      - tokens: [notes:read, notes:write, notes:admin]\n');
    const one = planSpecMember(NOTE_TOPICS_26, 'asyncapi', 'yaml', { path: scopes, text: 'notes:read', held: false });
    const left = written(NOTE_TOPICS_26, one?.plan);
    expect(left).toContain('      - tokens: [notes:write]\n');
    const none = planSpecMember(left, 'asyncapi', 'yaml', { path: scopes, text: 'notes:write', held: false });
    expect(written(left, none?.plan)).toContain('      - tokens: []\n');
  });
});

describe('what else a 2.x text takes written in place', () => {
  it('a scheme’s type, one of the types of the text’s own version', () => {
    const type = ['components', 'securitySchemes', 'spare', 'type'];
    const newest = specValueKind(sourceOf(NOTE_TOPICS_26), type);
    expect(newest.kind === 'oneOf' ? newest.values : []).toHaveLength(13);
    const first = specValueKind(sourceOf(declaring('2.0.0')), type);
    expect(first.kind === 'oneOf' ? first.values : []).toHaveLength(9);
    expect(first.kind === 'oneOf' ? first.values : []).not.toContain('scramSha256');
  });

  it('the traits an operation its channel writes lists, each a reference', () => {
    const traits = [...COMMANDS, 'publish', 'traits'];
    expect(specValueList(sourceOf(DECLARED), traits)).toEqual({
      parts: [
        {
          written: '#/components/operationTraits/signed',
          name: 'signed',
          outlineKey: 'component:operationTraits:signed',
          said: false,
        },
      ],
      strays: [],
    });
    const more = planSpecListed(DECLARED, 'asyncapi', 'yaml', {
      path: traits,
      written: '#/components/operationTraits/signed',
      listed: true,
    });
    expect(written(DECLARED, more?.plan)).toContain(
      "      traits:\n        - $ref: '#/components/operationTraits/signed'\n",
    );
    // An operation such a channel writes lists no messages: it is of the ones it writes.
    expect(specValueList(sourceOf(DECLARED), [...COMMANDS, 'publish', 'messages'])).toBeNull();
  });
});

describe('the schemas a 2.x text writes in a message an operation is of, and in a parameter', () => {
  const STATUS = ['channels', 'notes/presence', 'subscribe', 'message', 'oneOf', '1'];
  const PRESENCE = ['channels', 'notes/presence', 'publish', 'message'];
  const NOTE_ID = [...EVENTS, 'parameters', 'noteId'];
  const TYPES = ['array', 'boolean', 'integer', 'null', 'number', 'object', 'string'];
  const STATUS_KEY = 'channel:notes/presence:message:status';
  const PRESENCE_KEY = 'channel:notes/presence:message:presence';

  /** The fixture with a property that allows two values, in the second message of a list. */
  const ALLOWED = NOTE_TOPICS_26.replace(
    '                online:\n                  type: boolean\n    publish:',
    '                online:\n                  type: boolean\n                mood:\n                  type: string\n' +
      '                  enum: [here, away]\n    publish:',
  );
  /** The fixture with a parameter whose schema allows two values. */
  const NUMBERED = NOTE_TOPICS_26.replace("          examples: ['42']\n", '          enum: [first, second]\n');
  /** The fixture with the payload of the message an operation writes said in another language. */
  const AVRO = NOTE_TOPICS_26.replace(
    'application/vnd.aai.asyncapi;version=2.6.0',
    'application/vnd.apache.avro;version=1.9.0',
  );
  /** The fixture with a content type said by the message an operation writes, and by one of a list. */
  const TYPED = NOTE_TOPICS_26.replace(
    '        name: presence\n',
    '        name: presence\n        contentType: application/cloudevents+json\n',
  ).replace('          - name: status\n', '          - name: status\n            contentType: text/plain\n');
  /** The fixture with a reusable parameter as its last part. */
  const KEPT = `${NOTE_TOPICS_26}  parameters:
    noteId:
      description: The note's number
      schema:
        type: string
`;

  /** The fields a card lists under a heading, whatever kind of heading it is. */
  function fieldsOf(text: string, outlineKey: string, heading: string | null): SpecCardField[] {
    const sections = buildSpecCardOf(sourceOf(text), outlineKey)?.sections ?? [];
    return sections.flatMap((section) => {
      const said = section.heading;
      const word = said === null ? null : said.kind === 'label' ? said.label : said.kind === 'names' ? null : said.text;
      if (word !== heading) return [];
      // A message written in place says all a message says: its payload's fields are a section of its own.
      const held = section.kind === 'parts' ? section.sections : [section];
      const payload = section.kind === 'parts';
      return held.flatMap((inner) => {
        if (inner.kind !== 'fields') return [];
        const labelled = inner.heading?.kind === 'label' && inner.heading.label === 'payload';
        return !payload || labelled ? inner.fields : [];
      });
    });
  }

  it('take a type as one of the seven: a payload’s, a property’s, and the schema’s a parameter says', () => {
    const source = sourceOf(NOTE_TOPICS_26);
    const types = [
      [...STATUS, 'payload', 'type'],
      [...STATUS, 'payload', 'properties', 'online', 'type'],
      [...PRESENCE, 'payload', 'properties', 'online', 'type'],
      [...NOTE_ID, 'schema', 'type'],
    ];
    for (const at of types) expect(specValueKind(source, at), at.join('/')).toEqual({ kind: 'oneOf', values: TYPES });
    // What a message and a parameter say beside their schema is no schema's.
    expect(specValueKind(source, [...PRESENCE, 'name'])).toEqual({ kind: 'text' });
    expect(specValueKind(source, [...NOTE_ID, 'description'])).toEqual({ kind: 'text' });
    // A text of the newest form writes no operation in a channel, and no schema in a parameter.
    const newer = sourceOf(declaring('3.0.0'));
    for (const at of types) expect(specValueKind(newer, at), at.join('/')).toEqual({ kind: 'text' });
  });

  it('say where a property is written and where its schema lists what it requires, on every card that writes it', () => {
    const payload = [...STATUS, 'payload'];
    const online = {
      name: 'online',
      required: true,
      type: [{ text: 'boolean', at: [...payload, 'properties', 'online', 'type'] }],
      at: [...payload, 'properties', 'online'],
      requiredAt: [...payload, 'required'],
    };
    expect(fieldsOf(NOTE_TOPICS_26, STATUS_KEY, 'payload')).toMatchObject([online]);
    // The operation that writes the message, and its channel, say the same places.
    expect(fieldsOf(NOTE_TOPICS_26, 'asyncOperation:subscribe:notes/presence', 'status')).toMatchObject([online]);
    expect(fieldsOf(NOTE_TOPICS_26, 'channel:notes/presence', 'status')).toMatchObject([online]);
    // A message that says the format's own schema format beside its payload: the list is one it writes none of yet.
    expect(fieldsOf(NOTE_TOPICS_26, PRESENCE_KEY, 'payload')).toMatchObject([
      {
        name: 'online',
        required: false,
        at: [...PRESENCE, 'payload', 'properties', 'online'],
        requiredAt: [...PRESENCE, 'payload', 'required'],
      },
    ]);
  });

  it('hold the values a schema allows as members, which take one more', () => {
    const at = [...STATUS, 'payload', 'properties', 'mood', 'enum'];
    expect(specValueMembers(sourceOf(ALLOWED), at)).toEqual({ kind: 'string', members: ['here', 'away'] });
    const [, mood] = fieldsOf(ALLOWED, STATUS_KEY, 'payload');
    expect(mood.facts).toMatchObject([{ keyword: 'enum', text: 'here, away', listAt: at }]);
    const more = planSpecMember(ALLOWED, 'asyncapi', 'yaml', { path: at, text: 'busy', held: true });
    expect(written(ALLOWED, more?.plan)).toContain('                  enum: [here, away, busy]\n');
  });

  it('take a keyword more, of the ones their type takes', () => {
    const source = sourceOf(NOTE_TOPICS_26);
    const online = [...STATUS, 'payload', 'properties', 'online'];
    expect(specFieldsAt(source, online).map((field) => field.keyword)).toEqual([
      'description',
      'const',
      'default',
      'enum',
      'examples',
      'deprecated',
    ]);
    const plan = planSpecField(NOTE_TOPICS_26, 'asyncapi', 'yaml', { path: online, keyword: 'default' });
    expect(written(NOTE_TOPICS_26, plan ?? undefined)).toContain(
      '                  type: boolean\n                  default: true\n',
    );
    expect(specFieldsAt(source, [...NOTE_ID, 'schema']).map((field) => field.keyword)).toEqual([
      'description',
      'format',
      'const',
      'default',
      'enum',
      'minLength',
      'maxLength',
      'pattern',
      'deprecated',
    ]);
  });

  it('say a channel’s parameter by its schema: the type and the values it allows, each where it is written', () => {
    const [noteId] = fieldsOf(NUMBERED, 'channel:notes/{noteId}/events', 'parameters');
    expect(noteId).toMatchObject({
      name: 'noteId',
      type: [{ text: 'string', at: [...NOTE_ID, 'schema', 'type'] }],
      facts: [{ keyword: 'enum', text: 'first, second', listAt: [...NOTE_ID, 'schema', 'enum'] }],
      description: "The note's number",
    });
    expect(specValueMembers(sourceOf(NUMBERED), [...NOTE_ID, 'schema', 'enum'])).toEqual({
      kind: 'string',
      members: ['first', 'second'],
    });
    // The parameter's line says where the parameter is written, for what it and its schema can say more.
    expect(noteId.at).toEqual(NOTE_ID);
  });

  it('say a reusable parameter’s schema as one field under its key, its type a pick', () => {
    const at = ['components', 'parameters', 'noteId', 'schema', 'type'];
    expect(fieldsOf(KEPT, 'component:parameters:noteId', null)).toMatchObject([
      { name: 'schema', type: [{ text: 'string', at }], facts: [] },
    ]);
    expect(specValueKind(sourceOf(KEPT), at)).toEqual({ kind: 'oneOf', values: TYPES });
  });

  it('leave a payload said in another language as the text wrote it', () => {
    const source = sourceOf(AVRO);
    const online = [...PRESENCE, 'payload', 'properties', 'online'];
    expect(specValueKind(source, [...online, 'type'])).toEqual({ kind: 'text' });
    expect(specFieldsAt(source, online)).toEqual([]);
    const [field] = fieldsOf(AVRO, PRESENCE_KEY, 'payload');
    expect(field.at).toBeUndefined();
    expect(field.requiredAt).toBeUndefined();
    expect(planSpecField(AVRO, 'asyncapi', 'yaml', { path: online, keyword: 'default' })).toBeNull();
    // The message beside it in the same channel says no format, and is the format's own.
    expect(specValueKind(source, [...STATUS, 'payload', 'type'])).toEqual({ kind: 'oneOf', values: TYPES });
  });

  it('know the content types for the one such a message says, and what it says for every other place', () => {
    const source = sourceOf(TYPED);
    const known = ['application/cloudevents+json', 'application/json', 'text/plain'];
    expect(specValueKind(source, [...PRESENCE, 'contentType'])).toEqual({ kind: 'text', known });
    expect(specValueKind(source, [...STATUS, 'contentType'])).toEqual({ kind: 'text', known });
    expect(specValueKind(source, ['defaultContentType'])).toEqual({ kind: 'text', known });
    // No other key of such a message, and nothing a channel of the newest form would list, is of the set.
    expect(specValueKind(source, [...PRESENCE, 'summary'])).toEqual({ kind: 'text' });
    const newer = sourceOf(TYPED.replace('asyncapi: 2.6.0', 'asyncapi: 3.0.0'));
    expect(specValueKind(newer, ['defaultContentType'])).toEqual({ kind: 'text', known: ['application/json'] });
  });
});
