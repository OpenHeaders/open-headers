import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import type { SyncActsChangeMessage, SyncActsWholeMessage } from '../../src/protocol';
import { SYNC_ACTS_TYPE, SyncActsMessageSchema } from '../../src/protocol';

describe('SyncActsMessageSchema', () => {
  const whole: SyncActsWholeMessage = {
    type: SYNC_ACTS_TYPE,
    whole: true,
    known: ['workspace:read', 'rule:update', 'user:read'],
    server: ['user:read'],
    lists: [['workspace:read'], ['workspace:read', 'rule:update']],
    workspaces: { 'ws-1': 0, 'ws-2': 1, 'ws-3': 0 },
  };

  const change: SyncActsChangeMessage = {
    type: SYNC_ACTS_TYPE,
    whole: false,
    lists: [['workspace:read', 'rule:update']],
    workspaces: { 'ws-1': 0 },
  };

  it('round-trips a whole message', () => {
    expect(v.parse(SyncActsMessageSchema, whole)).toEqual(whole);
  });

  it('round-trips a whole message of someone who holds nothing', () => {
    const nothing: SyncActsWholeMessage = { ...whole, server: [], lists: [], workspaces: {} };
    expect(v.parse(SyncActsMessageSchema, nothing)).toEqual(nothing);
  });

  it("round-trips a change, with the server's acts or without", () => {
    expect(v.parse(SyncActsMessageSchema, change)).toEqual(change);
    expect(v.parse(SyncActsMessageSchema, change)).not.toHaveProperty('server');
    const withServer: SyncActsChangeMessage = { ...change, server: [] };
    expect(v.parse(SyncActsMessageSchema, withServer)).toEqual(withServer);
  });

  it('takes a workspace the person lost, pointing at an empty list', () => {
    const lost: SyncActsChangeMessage = { ...change, lists: [[]], workspaces: { 'ws-2': 0 } };
    expect(v.parse(SyncActsMessageSchema, lost)).toEqual(lost);
  });

  it('takes a name this build does not know', () => {
    const later: SyncActsWholeMessage = {
      ...whole,
      known: [...whole.known, 'dashboard:pin'],
      server: ['dashboard:pin'],
      lists: [['workspace:read', 'dashboard:pin']],
      workspaces: { 'ws-1': 0 },
    };
    expect(v.parse(SyncActsMessageSchema, later)).toEqual(later);
  });

  it('drops a key this build does not know', () => {
    expect(v.parse(SyncActsMessageSchema, { ...whole, roles: { 'ws-1': 'owner' } })).toEqual(whole);
  });

  it('refuses a whole message that leaves out what the server knows, or what the person holds of it', () => {
    const { known: _known, ...withoutKnown } = whole;
    const { server: _server, ...withoutServer } = whole;
    expect(() => v.parse(SyncActsMessageSchema, withoutKnown)).toThrow();
    expect(() => v.parse(SyncActsMessageSchema, withoutServer)).toThrow();
  });

  it('refuses a message that does not say which form it is', () => {
    const { whole: _whole, ...formless } = whole;
    expect(() => v.parse(SyncActsMessageSchema, formless)).toThrow();
    expect(() => v.parse(SyncActsMessageSchema, { ...whole, whole: 'yes' })).toThrow();
  });

  it('refuses a workspace that points outside the lists, in either form', () => {
    expect(() => v.parse(SyncActsMessageSchema, { ...whole, workspaces: { 'ws-1': 2 } })).toThrow();
    expect(() => v.parse(SyncActsMessageSchema, { ...change, workspaces: { 'ws-1': 1 } })).toThrow();
    expect(() => v.parse(SyncActsMessageSchema, { ...whole, workspaces: { 'ws-1': -1 } })).toThrow();
    expect(() => v.parse(SyncActsMessageSchema, { ...whole, workspaces: { 'ws-1': 0.5 } })).toThrow();
  });

  it('refuses a list that is not names', () => {
    expect(() => v.parse(SyncActsMessageSchema, { ...whole, lists: [['workspace:read', 7]] })).toThrow();
    expect(() => v.parse(SyncActsMessageSchema, { ...whole, known: 'workspace:read' })).toThrow();
  });
});
