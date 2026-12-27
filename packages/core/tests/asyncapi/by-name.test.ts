/**
 * What a text that names parts by their names names so, and where: the
 * servers a channel lists, the ways to sign in a server, an operation
 * and an operation's trait say, the scopes a way asks of a scheme, and
 * the types a scheme of a version is one of.
 */

import { describe, expect, it } from 'vitest';
import {
  ASYNCAPI_NEWEST_RULE,
  asyncApiAsksSchemes,
  asyncApiChannelListsServers,
  asyncApiNamesServers,
  asyncApiOperationWrittenAt,
  asyncApiRule,
  asyncApiSchemeTakesScopes,
  asyncApiScopesAt,
  asyncApiSecurityAt,
  asyncApiSecuritySchemeTypes,
  asyncApiTakesSecurity,
} from '../../src/asyncapi';
import { numberedSpecVersion } from '../../src/spec-version';

const declared = (declaration: string) => numberedSpecVersion(declaration);
const older = asyncApiRule(declared('2.6.0'));

describe('the servers a channel lists by name', () => {
  it('are a channel’s, the document’s own or a reusable one, and no other part’s', () => {
    expect(asyncApiNamesServers(older, ['channels', 'notes/events'])).toBe(true);
    expect(asyncApiNamesServers(older, ['components', 'channels', 'events'])).toBe(true);
    expect(asyncApiNamesServers(older, ['channels'])).toBe(false);
    expect(asyncApiNamesServers(older, ['channels', 'notes/events', 'publish'])).toBe(false);
    expect(asyncApiNamesServers(older, ['servers', 'production'])).toBe(false);
  });

  it('are named by reference in a text of the newest form', () => {
    expect(asyncApiNamesServers(ASYNCAPI_NEWEST_RULE, ['channels', 'events'])).toBe(false);
  });

  it('are a list a channel takes from 2.2 on', () => {
    expect(asyncApiChannelListsServers(declared('2.0.0'))).toBe(false);
    expect(asyncApiChannelListsServers(declared('2.1.0'))).toBe(false);
    expect(asyncApiChannelListsServers(declared('2.2.0'))).toBe(true);
    expect(asyncApiChannelListsServers(declared('2.6.0'))).toBe(true);
    expect(asyncApiChannelListsServers(null)).toBe(false);
  });
});

describe('the operation a channel writes at a place', () => {
  it('is the one under a word for a direction, in a channel of the document’s own or a reusable one', () => {
    expect(asyncApiOperationWrittenAt(older, ['channels', 'notes/commands', 'publish'])).toEqual({
      key: 'publish',
      action: 'send',
    });
    expect(asyncApiOperationWrittenAt(older, ['components', 'channels', 'commands', 'subscribe'])?.key).toBe(
      'subscribe',
    );
    expect(asyncApiOperationWrittenAt(older, ['channels', 'notes/commands', 'parameters'])).toBeNull();
    expect(asyncApiOperationWrittenAt(older, ['servers', 'publish'])).toBeNull();
    expect(asyncApiOperationWrittenAt(older, ['channels', 'notes/commands', 'publish', 'message'])).toBeNull();
    expect(asyncApiOperationWrittenAt(ASYNCAPI_NEWEST_RULE, ['channels', 'commands', 'publish'])).toBeNull();
  });
});

describe('the ways to sign in a part says by name', () => {
  it('are a server’s, an operation’s a channel writes, and an operation’s trait’s', () => {
    expect(asyncApiAsksSchemes(older, ['servers', 'production'])).toBe(true);
    expect(asyncApiAsksSchemes(older, ['components', 'servers', 'broker'])).toBe(true);
    expect(asyncApiAsksSchemes(older, ['channels', 'notes/commands', 'publish'])).toBe(true);
    expect(asyncApiAsksSchemes(older, ['components', 'channels', 'commands', 'subscribe'])).toBe(true);
    expect(asyncApiAsksSchemes(older, ['components', 'operationTraits', 'signed'])).toBe(true);
    expect(asyncApiAsksSchemes(older, ['channels', 'notes/commands'])).toBe(false);
    expect(asyncApiAsksSchemes(older, ['channels', 'notes/commands', 'parameters'])).toBe(false);
    expect(asyncApiAsksSchemes(older, ['operationTraits', 'signed'])).toBe(false);
    expect(asyncApiAsksSchemes(older, ['components', 'messages', 'Note'])).toBe(false);
  });

  it('are none in a text of the newest form, which writes its schemes in place', () => {
    expect(asyncApiAsksSchemes(ASYNCAPI_NEWEST_RULE, ['servers', 'production'])).toBe(false);
    expect(asyncApiSecurityAt(ASYNCAPI_NEWEST_RULE, ['servers', 'production', 'security'])).toBeNull();
  });

  it('are a list a server takes in every version, an operation and a trait from 2.4 on', () => {
    expect(asyncApiTakesSecurity(older, declared('2.0.0'), ['servers', 'production'])).toBe(true);
    expect(asyncApiTakesSecurity(older, declared('2.3.0'), ['channels', 'notes/commands', 'publish'])).toBe(false);
    expect(asyncApiTakesSecurity(older, declared('2.4.0'), ['channels', 'notes/commands', 'publish'])).toBe(true);
    expect(asyncApiTakesSecurity(older, declared('2.3.0'), ['components', 'operationTraits', 'signed'])).toBe(false);
    expect(asyncApiTakesSecurity(older, declared('2.6.0'), ['components', 'operationTraits', 'signed'])).toBe(true);
    expect(asyncApiTakesSecurity(older, declared('2.6.0'), ['channels', 'notes/commands'])).toBe(false);
  });

  it('say a list, a way at its index in one, and the scopes asked under a scheme’s name', () => {
    const list = ['channels', 'notes/commands', 'publish', 'security'];
    expect(asyncApiSecurityAt(older, list)).toBe('list');
    expect(asyncApiSecurityAt(older, [...list, '0'])).toBe('way');
    expect(asyncApiSecurityAt(older, [...list, 'first'])).toBeNull();
    expect(asyncApiSecurityAt(older, ['channels', 'notes/commands', 'security'])).toBeNull();
    expect(asyncApiSecurityAt(older, ['security'])).toBeNull();
    expect(asyncApiScopesAt(older, [...list, '0', 'tokens'])).toBe(true);
    expect(asyncApiScopesAt(older, [...list, '0'])).toBe(false);
    expect(asyncApiScopesAt(older, [])).toBe(false);
  });

  it('ask scopes of a scheme a connection is given scopes by', () => {
    expect(asyncApiSchemeTakesScopes('oauth2')).toBe(true);
    expect(asyncApiSchemeTakesScopes('openIdConnect')).toBe(true);
    expect(asyncApiSchemeTakesScopes('userPassword')).toBe(false);
  });
});

describe('the types a security scheme is one of', () => {
  it('are nine in a 2.0 text, and thirteen from 2.1 on', () => {
    const first = asyncApiSecuritySchemeTypes(declared('2.0.0'));
    expect(first).toHaveLength(9);
    expect(first).not.toContain('plain');
    const later = asyncApiSecuritySchemeTypes(declared('2.1.0'));
    expect(later).toHaveLength(13);
    expect(later.slice(0, 9)).toEqual(first);
    expect(later.slice(9)).toEqual(['plain', 'scramSha256', 'scramSha512', 'gssapi']);
    expect(asyncApiSecuritySchemeTypes(declared('3.0.0'))).toEqual(later);
    expect(asyncApiSecuritySchemeTypes(null)).toEqual(later);
  });
});
