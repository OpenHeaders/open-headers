import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import type {
  StateVector,
  SyncHelloMessage,
  SyncStateVectorMessage,
  SyncSyncedMessage,
  SyncWelcomeAccept,
  SyncWelcomeReject,
} from '../../src/protocol';
import {
  BACKEND_REACH,
  HANDSHAKE_REJECT_REASONS,
  HANDSHAKE_ROLES,
  isBackendEvictingReason,
  StateVectorSchema,
  SYNC_HELLO_TYPE,
  SYNC_STATE_VECTOR_TYPE,
  SYNC_SYNCED_TYPE,
  SYNC_WELCOME_TYPE,
  SyncHandshakeMessageSchema,
  SyncHelloMessageSchema,
  SyncStateVectorMessageSchema,
  SyncSyncedMessageSchema,
  SyncWelcomeMessageSchema,
} from '../../src/protocol';

const sampleVector: StateVector = {
  'sw-openheaders': { physicalMs: 1700000000000, logical: 4, nodeId: 'sw-openheaders' },
  'desktop-main': { physicalMs: 1700000000050, logical: 0, nodeId: 'desktop-main' },
};

describe('StateVectorSchema', () => {
  it('parses an empty vector (cold-oracle signal)', () => {
    expect(v.parse(StateVectorSchema, {})).toEqual({});
  });

  it('parses a populated vector', () => {
    expect(v.parse(StateVectorSchema, sampleVector)).toEqual(sampleVector);
  });

  it('rejects a malformed HLC value', () => {
    expect(() => v.parse(StateVectorSchema, { x: { physicalMs: -1, logical: 0, nodeId: 'x' } })).toThrow();
  });
});

describe('SyncHelloMessageSchema', () => {
  const hello: SyncHelloMessage = {
    type: SYNC_HELLO_TYPE,
    protocolVersion: 1,
    role: HANDSHAKE_ROLES.EXTENSION,
    nodeId: 'sw-openheaders',
    workspaceId: '018f1c5e-7b9a-7c4d-9f02-001122334455',
    agent: '@openheaders/extension@5.0.0-pre.42',
  };

  it('round-trips a HELLO', () => {
    expect(v.parse(SyncHelloMessageSchema, hello)).toEqual(hello);
  });

  it('rejects an unknown role', () => {
    expect(() => v.parse(SyncHelloMessageSchema, { ...hello, role: 'phone' })).toThrow();
  });

  it('round-trips the browser a browser-hosted client announces', () => {
    const withBrowser: SyncHelloMessage = { ...hello, browser: 'firefox' };
    expect(v.parse(SyncHelloMessageSchema, withBrowser)).toEqual(withBrowser);
  });

  it('reads a browser or an operating system outside the known kinds as unknown, never a refused HELLO', () => {
    expect(v.parse(SyncHelloMessageSchema, { ...hello, browser: 'netscape' })).toEqual({
      ...hello,
      browser: 'unknown',
    });
    expect(v.parse(SyncHelloMessageSchema, { ...hello, platform: 'haiku' })).toEqual({ ...hello, platform: 'unknown' });
  });

  it('round-trips the operating system and the machine name a client says', () => {
    const withFacts: SyncHelloMessage = { ...hello, platform: 'macos', deviceName: 'Johns-MacBook-Pro' };
    expect(v.parse(SyncHelloMessageSchema, withFacts)).toEqual(withFacts);
    expect(v.parse(SyncHelloMessageSchema, hello)).not.toHaveProperty('platform');
    expect(v.parse(SyncHelloMessageSchema, hello)).not.toHaveProperty('deviceName');
  });

  it('takes a HELLO carrying a key this build does not know, the key dropped', () => {
    expect(v.parse(SyncHelloMessageSchema, { ...hello, saysSomethingLater: 'x' })).toEqual(hello);
  });

  it('rejects protocolVersion < 1', () => {
    expect(() => v.parse(SyncHelloMessageSchema, { ...hello, protocolVersion: 0 })).toThrow();
  });

  it('rejects empty workspaceId', () => {
    expect(() => v.parse(SyncHelloMessageSchema, { ...hello, workspaceId: '' })).toThrow();
  });
});

describe('SyncWelcomeMessageSchema', () => {
  const accept: SyncWelcomeAccept = {
    type: SYNC_WELCOME_TYPE,
    accepted: true,
    protocolVersion: 1,
    role: HANDSHAKE_ROLES.DESKTOP,
    nodeId: 'desktop-main',
    workspaceId: '018f1c5e-7b9a-7c4d-9f02-001122334455',
    agent: '@openheaders/desktop@2026.7.0',
  };

  const reject: SyncWelcomeReject = {
    type: SYNC_WELCOME_TYPE,
    accepted: false,
    reason: HANDSHAKE_REJECT_REASONS.WORKSPACE_UNKNOWN,
    protocolVersion: 1,
    detail: 'no workspace by that id on this node',
  };

  it('round-trips an accept', () => {
    expect(v.parse(SyncWelcomeMessageSchema, accept)).toEqual(accept);
  });

  it('round-trips an accept carrying a reach tier', () => {
    const withReach = { ...accept, reach: BACKEND_REACH.LAN };
    expect(v.parse(SyncWelcomeMessageSchema, withReach)).toEqual(withReach);
  });

  it('rejects an unknown reach value', () => {
    expect(() => v.parse(SyncWelcomeMessageSchema, { ...accept, reach: 'mesh' })).toThrow();
  });

  it('round-trips an accept naming the person a bound token acts as, with or without an email', () => {
    const named = { ...accept, user: { displayName: 'Alice', email: 'alice@openheaders.io' } };
    expect(v.parse(SyncWelcomeMessageSchema, named)).toEqual(named);
    const emailless = { ...accept, user: { displayName: 'Operator', email: null } };
    expect(v.parse(SyncWelcomeMessageSchema, emailless)).toEqual(emailless);
    // Additive: an accept without one is the unbound token's shape.
    expect(v.parse(SyncWelcomeMessageSchema, accept)).not.toHaveProperty('user');
  });

  it('rejects a user without a display name or with a non-string email', () => {
    expect(() => v.parse(SyncWelcomeMessageSchema, { ...accept, user: { displayName: '', email: null } })).toThrow();
    expect(() => v.parse(SyncWelcomeMessageSchema, { ...accept, user: { displayName: 'Alice', email: 42 } })).toThrow();
    expect(() => v.parse(SyncWelcomeMessageSchema, { ...accept, user: { email: null } })).toThrow();
  });

  it('round-trips an accept from a backend that tells acts, and reads none into one that does not say', () => {
    const telling = { ...accept, tellsActs: true };
    expect(v.parse(SyncWelcomeMessageSchema, telling)).toEqual(telling);
    expect(v.parse(SyncWelcomeMessageSchema, accept)).not.toHaveProperty('tellsActs');
    expect(() => v.parse(SyncWelcomeMessageSchema, { ...accept, tellsActs: 'yes' })).toThrow();
  });

  it('round-trips an accept saying its public links are on or off, and reads neither where none is said', () => {
    const on = { ...accept, servesPublicCopies: true };
    const off = { ...accept, servesPublicCopies: false };
    expect(v.parse(SyncWelcomeMessageSchema, on)).toEqual(on);
    expect(v.parse(SyncWelcomeMessageSchema, off)).toEqual(off);
    expect(v.parse(SyncWelcomeMessageSchema, accept)).not.toHaveProperty('servesPublicCopies');
    expect(() => v.parse(SyncWelcomeMessageSchema, { ...accept, servesPublicCopies: 'off' })).toThrow();
  });

  it('takes an accept carrying a key this build does not know, the key dropped', () => {
    expect(v.parse(SyncWelcomeMessageSchema, { ...accept, saysSomethingLater: true })).toEqual(accept);
  });

  it('round-trips a reject', () => {
    expect(v.parse(SyncWelcomeMessageSchema, reject)).toEqual(reject);
  });

  it('rejects an unknown reason code', () => {
    expect(() => v.parse(SyncWelcomeMessageSchema, { ...reject, reason: 'because' })).toThrow();
  });
});

describe('SyncStateVectorMessageSchema', () => {
  const msg: SyncStateVectorMessage = {
    type: SYNC_STATE_VECTOR_TYPE,
    workspaceId: 'ws-1',
    perNodeMaxHlc: sampleVector,
  };

  it('round-trips a populated vector', () => {
    expect(v.parse(SyncStateVectorMessageSchema, msg)).toEqual(msg);
  });

  it('accepts an empty vector', () => {
    const empty: SyncStateVectorMessage = { ...msg, perNodeMaxHlc: {} };
    expect(v.parse(SyncStateVectorMessageSchema, empty)).toEqual(empty);
  });
});

describe('SyncSyncedMessageSchema', () => {
  const msg: SyncSyncedMessage = {
    type: SYNC_SYNCED_TYPE,
    workspaceId: 'ws-1',
    stateVectorAfter: sampleVector,
  };

  it('round-trips a SYNCED ack', () => {
    expect(v.parse(SyncSyncedMessageSchema, msg)).toEqual(msg);
  });

  it('carries the responder’s checked-out HEAD stamp when present — branch name, detached, or none (§3.5)', () => {
    for (const gitHead of ['main', '@{0123456789abcdef0123456789abcdef01234567}', '']) {
      const stamped: SyncSyncedMessage = { ...msg, gitHead };
      expect(v.parse(SyncSyncedMessageSchema, stamped)).toEqual(stamped);
    }
  });

  it('rejects a gitHead that is not a string', () => {
    expect(() => v.parse(SyncSyncedMessageSchema, { ...msg, gitHead: 7 })).toThrow();
    expect(() => v.parse(SyncSyncedMessageSchema, { ...msg, gitHead: null })).toThrow();
  });
});

describe('SyncHandshakeMessageSchema (union)', () => {
  it('routes each of the four message types by discriminator', () => {
    const messages = [
      { type: SYNC_HELLO_TYPE, protocolVersion: 1, role: 'extension', nodeId: 'a', workspaceId: 'w', agent: '' },
      {
        type: SYNC_WELCOME_TYPE,
        accepted: true,
        protocolVersion: 1,
        role: 'desktop',
        nodeId: 'b',
        workspaceId: 'w',
        agent: '',
      },
      { type: SYNC_STATE_VECTOR_TYPE, workspaceId: 'w', perNodeMaxHlc: {} },
      { type: SYNC_SYNCED_TYPE, workspaceId: 'w', stateVectorAfter: {} },
    ];
    for (const m of messages) {
      const parsed = v.parse(SyncHandshakeMessageSchema, m);
      expect(parsed.type).toBe(m.type);
    }
  });

  it('rejects unknown message types', () => {
    expect(() => v.parse(SyncHandshakeMessageSchema, { type: 'oh.sync.elsewhere' })).toThrow();
  });
});

describe('isBackendEvictingReason (audit X-1)', () => {
  it('treats auth-required as evicting — the revoke/rotate kill-switch case', () => {
    // Backend is alive, hosts the workspace, runs the cred, but kicked THIS
    // peer → self-electing would race the live backend.
    expect(isBackendEvictingReason(HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED)).toBe(true);
  });

  it("treats both protocol-mismatch reasons as evicting (backend running, can't talk to this peer)", () => {
    expect(isBackendEvictingReason(HANDSHAKE_REJECT_REASONS.PROTOCOL_TOO_OLD)).toBe(true);
    expect(isBackendEvictingReason(HANDSHAKE_REJECT_REASONS.PROTOCOL_TOO_NEW)).toBe(true);
  });

  it('does NOT treat workspace-unknown as evicting — backend is not running that workspace', () => {
    // If the backend doesn't know the workspace it isn't producing the
    // workflow, so the peer self-electing is the legitimate sole runner.
    expect(isBackendEvictingReason(HANDSHAKE_REJECT_REASONS.WORKSPACE_UNKNOWN)).toBe(false);
  });

  it('does NOT treat null/undefined as evicting — that is the genuinely-offline case', () => {
    expect(isBackendEvictingReason(null)).toBe(false);
    expect(isBackendEvictingReason(undefined)).toBe(false);
  });
});
