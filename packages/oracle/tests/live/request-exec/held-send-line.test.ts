/**
 * The one line a held send's report row carries: what the send went
 * without, each kind counted, and nothing for a send that went without
 * nothing.
 */

import type { ExecutedHeldBack, HeldBackScript, SentAsWrittenReference } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';
import { heldSendLine } from '../../../src/live/request-exec/held-send-line';
import { HELD_REFERENCE_HINT } from '../../../src/live/request-exec/unresolved-references';

const line = (went: string): string =>
  `This device has not trusted this request yet: ${went}. Trust it in the app, then run again.`;

const script = (kind: HeldBackScript['kind']): HeldBackScript => ({
  kind,
  level: 'request',
  uid: 'req00001',
  name: 'Ping',
});

const held = (reference: string): SentAsWrittenReference => ({ reference, hint: HELD_REFERENCE_HINT, kind: 'held' });

describe('the line of a held send', () => {
  it('is none for a send that is not held, and for a held one that went without nothing', () => {
    expect(heldSendLine({})).toBeNull();
    expect(heldSendLine({ heldBack: { scripts: [] } })).toBeNull();
  });

  it('counts the scripts that did not run, one and several', () => {
    expect(heldSendLine({ heldBack: { scripts: [script('post-response')] } })).toBe(line('1 script not run'));
    expect(heldSendLine({ heldBack: { scripts: [script('pre-request'), script('post-response')] } })).toBe(
      line('2 scripts not run'),
    );
  });

  it('counts each reference the hold took, with no script to name', () => {
    expect(heldSendLine({ sentAsWritten: [held('vault.api_key')] })).toBe(line("1 of this device's secrets not read"));
    expect(heldSendLine({ sentAsWritten: [held('vault.api_key'), held('API_TOKEN')] })).toBe(
      line("2 of this device's secrets not read"),
    );
  });

  it('counts a token, a client certificate and a proxy credential not read, one each', () => {
    const everyEntry: ExecutedHeldBack = {
      scripts: [],
      oauthToken: true,
      clientCertificate: 'dev-cert',
      proxyCredential: 'corp-proxy',
    };
    expect(heldSendLine({ heldBack: { scripts: [], oauthToken: true } })).toBe(
      line("1 of this device's secrets not read"),
    );
    expect(heldSendLine({ heldBack: everyEntry, sentAsWritten: [held('vault.api_key')] })).toBe(
      line("4 of this device's secrets not read"),
    );
  });

  it('leaves out a reference nothing would have answered, and a path parameter with no value', () => {
    const plain: SentAsWrittenReference[] = [
      { reference: 'vault.no_such_entry', hint: 'Set this secret in the Vault.' },
      { reference: 'id', hint: 'No value on its Path Parameters row.', kind: 'path-param' },
    ];
    expect(heldSendLine({ sentAsWritten: plain })).toBeNull();
    expect(heldSendLine({ heldBack: { scripts: [script('pre-request')] }, sentAsWritten: plain })).toBe(
      line('1 script not run'),
    );
  });

  it('says the scripts first, then the secrets', () => {
    expect(
      heldSendLine({
        heldBack: { scripts: [script('pre-request'), script('post-response')], oauthToken: true },
        sentAsWritten: [held('vault.api_key')],
      }),
    ).toBe(line("2 scripts not run, 2 of this device's secrets not read"));
  });
});
