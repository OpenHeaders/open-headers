/**
 * The references of a request changed by hand, filled in as a Send fills
 * them: a value a scope holds goes in, the vault's among them; a reference
 * nothing answers goes out as written and is named; a secret manager that
 * hands no value over and a one-time code used already refuse, in the Send's
 * own line; a workspace not trusted yet reads nothing the device keeps secret.
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import type { EditedRequest } from '@openheaders/core/request-lifecycle';
import type { SecretResolution } from '@openheaders/core/secret-providers';
import type { Collection, Vault, WorkspaceVariables } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const arrivalTrust = vi.hoisted(() => ({
  record: { workspaceHeld: false, heldCollections: [] } as ArrivalTrustRecord,
}));
vi.mock('@openheaders/oracle/entity/arrival-trust-store', () => ({
  readArrivalTrust: async () => arrivalTrust.record,
}));

vi.mock('@openheaders/oracle/workspace/extension-workspace-store', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getActiveWorkspaceId: () => 'ws-1',
  peekActiveWorkspaceId: () => 'ws-1',
}));

vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getEnvironments: vi.fn(() => []),
  getActiveEnvironmentId: vi.fn(() => null as string | null),
  getDefaultEnvironmentId: vi.fn(() => null as string | null),
  getWorkspaceVariables: vi.fn(() => ({ schemaVersion: 5, variables: [] }) as WorkspaceVariables),
  getVault: vi.fn(() => ({ schemaVersion: 5, secrets: [] }) as Vault),
}));

vi.mock('@openheaders/oracle/entity/request-store', () => ({
  getRequestCollections: vi.fn(() => [] as Collection[]),
  getRequestUidsForWorkspace: vi.fn(() => null),
}));

vi.mock('@openheaders/oracle/entity/rule-store', () => ({
  getCollections: vi.fn(() => [] as Collection[]),
}));

import { getVault, getWorkspaceVariables } from '@openheaders/oracle/entity/environment-store';
import { __resetForTests as resetCooldowns } from '@openheaders/oracle/entity/totp-cooldown-store';
import { setSecretManagerBroker } from '@openheaders/oracle/live/request-exec/secret-manager-broker';
import {
  HELD_REFERENCE_HINT,
  UNRESOLVED_REQUEST_LEAD,
} from '@openheaders/oracle/live/request-exec/unresolved-references';
import { type FilledReferences, fillReferences } from '@/background/send-again/edited-request-references';

const mockWsVars = getWorkspaceVariables as ReturnType<typeof vi.fn>;
const mockVault = getVault as ReturnType<typeof vi.fn>;

const edited = (overrides: Partial<EditedRequest> = {}): EditedRequest => ({
  url: 'https://api.openheaders.io/v2/orders',
  method: 'GET',
  headers: [],
  body: null,
  ...overrides,
});

type Filled = Extract<FilledReferences, { request: EditedRequest }>;

async function filled(request: EditedRequest): Promise<Filled> {
  const answer = await fillReferences(request);
  if ('refusal' in answer) throw new Error(`refused: ${answer.refusal}`);
  return answer;
}

async function refusal(request: EditedRequest): Promise<string> {
  const answer = await fillReferences(request);
  if (!('refusal' in answer)) throw new Error('nothing refused');
  return answer.refusal;
}

const brokerAsked = vi.fn();
let managed: SecretResolution = { ok: true, value: 'from-the-manager' };

beforeEach(() => {
  resetCooldowns();
  brokerAsked.mockReset();
  managed = { ok: true, value: 'from-the-manager' };
  arrivalTrust.record = { workspaceHeld: false, heldCollections: [] };
  setSecretManagerBroker({
    resolveBatch: async (entries) => {
      brokerAsked(entries.map((entry) => entry.name));
      return new Map(entries.map((entry) => [entry.name, managed]));
    },
  });
  mockWsVars.mockReturnValue({
    schemaVersion: 5,
    variables: [
      { uid: 'wv000001', name: 'HOST', value: 'api.openheaders.io', type: 'default' },
      { uid: 'wv000002', name: 'CUSTOMER', value: 'John Doe', type: 'default' },
      { uid: 'wv000003', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
    ],
  });
  mockVault.mockReturnValue({
    schemaVersion: 5,
    secrets: [
      { uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' },
      {
        uid: 'totp0001',
        kind: 'totp',
        name: 'otp',
        seed: 'JBSWY3DPEHPK3PXP',
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
      },
      {
        uid: 'smrow001',
        kind: 'secret-manager',
        name: 'opToken',
        locator: {
          provider: 'onepassword',
          connectionId: 'conn0001',
          vault: 'Engineering',
          item: 'api.openheaders.io',
          field: 'token',
        },
      },
    ],
  });
});

afterEach(() => {
  setSecretManagerBroker(null);
});

describe('a reference a scope answers', () => {
  it('is filled in the address, in a header’s name and value, and in a text body', async () => {
    const answer = await filled(
      edited({
        url: 'https://{{HOST}}/v2/orders?customer={{CUSTOMER}}',
        method: 'POST',
        headers: [['X-{{HOST}}', 'for {{CUSTOMER}}']],
        body: { content: '{"customer":"{{CUSTOMER}}"}', encoding: '' },
      }),
    );
    expect(answer.request).toEqual({
      url: 'https://api.openheaders.io/v2/orders?customer=John Doe',
      method: 'POST',
      headers: [['X-api.openheaders.io', 'for John Doe']],
      body: { content: '{"customer":"John Doe"}', encoding: '' },
    });
    expect(answer.sentAsWritten).toBeUndefined();
  });

  it('is filled where the device keeps it secret too: a vault entry, a secret variable, a secret manager’s value', async () => {
    const answer = await filled(
      edited({
        headers: [
          ['X-Key', '{{vault.api_key}}'],
          ['X-Token', '{{API_TOKEN}}'],
          ['X-Managed', '{{vault.opToken}}'],
        ],
      }),
    );
    expect(answer.request.headers).toEqual([
      ['X-Key', 'k-john-doe'],
      ['X-Token', 'ws-john-doe'],
      ['X-Managed', 'from-the-manager'],
    ]);
    expect(answer.sentAsWritten).toBeUndefined();
  });

  it('asks a secret manager for the entries the request names, and for no other', async () => {
    await filled(edited({ headers: [['X-Key', '{{vault.api_key}}']] }));
    expect(brokerAsked).not.toHaveBeenCalled();
    await filled(edited({ headers: [['X-Managed', '{{vault.opToken}}']] }));
    expect(brokerAsked).toHaveBeenCalledExactlyOnceWith(['opToken']);
  });

  it('leaves a body of bytes as it was read', async () => {
    const bytes = { content: 'e3tDVVNUT01FUn19', encoding: 'base64' } as const;
    const answer = await filled(edited({ method: 'POST', body: bytes }));
    expect(answer.request.body).toBe(bytes);
  });
});

describe('a reference nothing answers', () => {
  it('goes out as written, and is named once with what to do about it', async () => {
    const answer = await filled(
      edited({
        url: 'https://{{HOST}}/v2/{{nope}}',
        headers: [['X-App', '{{nope}}']],
      }),
    );
    expect(answer.request.url).toBe('https://api.openheaders.io/v2/{{nope}}');
    expect(answer.request.headers).toEqual([['X-App', '{{nope}}']]);
    expect(answer.sentAsWritten).toEqual([{ reference: 'nope', hint: expect.any(String) }]);
  });
});

describe('a secret manager that hands no value over', () => {
  it('refuses the send, in the line a Send says it in', async () => {
    managed = { ok: false, reason: 'authorization-required' };
    const line = await refusal(edited({ headers: [['X-Managed', '{{vault.opToken}}']] }));
    expect(line.startsWith(UNRESOLVED_REQUEST_LEAD)).toBe(true);
    expect(line).toContain('{{vault.opToken}}');
  });
});

describe('a one-time code', () => {
  const withCode = () => edited({ headers: [['X-Otp', '{{vault.otp}}']] });

  it('is filled in, and is used only once the request went out', async () => {
    const first = await filled(withCode());
    expect(first.request.headers[0]?.[1]).toMatch(/^\d{6}$/);
    // Not sent: the code is still to be used.
    const again = await filled(withCode());
    again.sent();
    const line = await refusal(withCode());
    expect(line).toContain('otp');
  });

  it('keeps no request that carries none from going out twice', async () => {
    const first = await filled(edited({ headers: [['X-Key', '{{vault.api_key}}']] }));
    first.sent();
    await expect(filled(edited({ headers: [['X-Key', '{{vault.api_key}}']] }))).resolves.toBeDefined();
  });
});

describe('in a workspace this device has not trusted yet', () => {
  it('reads nothing the device keeps secret, asks no manager, and names each reference as held', async () => {
    arrivalTrust.record = { workspaceHeld: true, heldCollections: [] };
    const answer = await filled(
      edited({
        url: 'https://{{HOST}}/v2/orders',
        headers: [
          ['X-Key', '{{vault.api_key}}'],
          ['X-Token', '{{API_TOKEN}}'],
          ['X-Otp', '{{vault.otp}}'],
          ['X-Managed', '{{vault.opToken}}'],
        ],
      }),
    );
    expect(answer.request.url).toBe('https://api.openheaders.io/v2/orders');
    expect(answer.request.headers).toEqual([
      ['X-Key', '{{vault.api_key}}'],
      ['X-Token', '{{API_TOKEN}}'],
      ['X-Otp', '{{vault.otp}}'],
      ['X-Managed', '{{vault.opToken}}'],
    ]);
    expect(answer.sentAsWritten).toEqual([
      { reference: 'vault.api_key', hint: HELD_REFERENCE_HINT, kind: 'held' },
      { reference: 'API_TOKEN', hint: HELD_REFERENCE_HINT, kind: 'held' },
      { reference: 'vault.otp', hint: HELD_REFERENCE_HINT, kind: 'held' },
      { reference: 'vault.opToken', hint: HELD_REFERENCE_HINT, kind: 'held' },
    ]);
    expect(brokerAsked).not.toHaveBeenCalled();
  });

  it('a collection held on its own holds no copy: a copy is no leaf of it', async () => {
    arrivalTrust.record = { workspaceHeld: false, heldCollections: ['rcol0001'] };
    const answer = await filled(edited({ headers: [['X-Key', '{{vault.api_key}}']] }));
    expect(answer.request.headers).toEqual([['X-Key', 'k-john-doe']]);
  });
});
