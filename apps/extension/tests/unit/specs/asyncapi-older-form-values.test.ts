/**
 * What a page writes in place into an AsyncAPI 2.x text, each the way a
 * 2.x text says it: another name for a server and a security scheme,
 * which what names them by name follows; the servers a channel lists by
 * their names, ticked; the word an operation is written under, written
 * as the other while its channel has room; how a part may sign in, as
 * ways that name their schemes with the scopes asked of each; and the
 * types a scheme of the text's version is one of.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import {
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCardSource,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecInsertion, SpecReplacement } from '@openheaders/ui/workbench/components/specs/spec-insertion';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import {
  planSpecListed,
  planSpecMember,
  planSpecName,
  planSpecRename,
  planSpecScheme,
} from '@openheaders/ui/workbench/components/specs/spec-part-edits';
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
