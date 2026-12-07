/**
 * What a snapshot says a send went without — the scripts, the token and
 * the vault entries a setting named of its `heldBack`, and the
 * references of `sentAsWritten` the device held back. A plain miss and
 * a path parameter are not the hold's.
 */

import type { ExecutedHeldBack, SentAsWrittenReference } from '@openheaders/core/types';
import { leftOutOf } from '@openheaders/ui/workbench/components/arrival-trust/left-out';
import { describe, expect, it } from 'vitest';

const SCRIPTS: ExecutedHeldBack['scripts'] = [
  { kind: 'pre-request', level: 'collection', uid: 'col00001', name: 'Payments' },
  { kind: 'post-response', level: 'request', uid: 'req00001', name: 'Create charge' },
];

const HELD: SentAsWrittenReference = {
  reference: 'vault.PAYMENTS_KEY',
  hint: 'Not read: this device has not trusted this request yet.',
  kind: 'held',
};
const MISSED: SentAsWrittenReference = { reference: 'env.HOST', hint: 'No active environment is selected.' };
const PATH_PARAM: SentAsWrittenReference = { reference: 'id', hint: 'No value on its row.', kind: 'path-param' };

describe('leftOutOf', () => {
  it('says nothing for a send that is not held', () => {
    expect(leftOutOf(undefined, undefined)).toBeNull();
    expect(leftOutOf(undefined, [])).toBeNull();
  });

  it('says nothing of a reference nothing answered or of a path parameter with no value', () => {
    expect(leftOutOf(undefined, [MISSED, PATH_PARAM])).toBeNull();
  });

  it('names the scripts in the order the snapshot holds them', () => {
    expect(leftOutOf({ scripts: SCRIPTS }, undefined)).toEqual({ scripts: SCRIPTS, references: [], oauthToken: false });
  });

  it('names a held reference where the send carried no script and no token', () => {
    expect(leftOutOf(undefined, [MISSED, HELD, PATH_PARAM])).toEqual({
      scripts: [],
      references: ['vault.PAYMENTS_KEY'],
      oauthToken: false,
    });
  });

  it('names the token not read, with no script beside it', () => {
    expect(leftOutOf({ scripts: [], oauthToken: true }, undefined)).toEqual({
      scripts: [],
      references: [],
      oauthToken: true,
    });
  });

  it('names all three together, each held reference in the order it was written', () => {
    const second: SentAsWrittenReference = { ...HELD, reference: 'TOTP_SEED' };
    expect(leftOutOf({ scripts: SCRIPTS, oauthToken: true }, [HELD, MISSED, second])).toEqual({
      scripts: SCRIPTS,
      references: ['vault.PAYMENTS_KEY', 'TOTP_SEED'],
      oauthToken: true,
    });
  });

  it('names the vault entry a setting named, each alone with no script, no reference and no token beside it', () => {
    expect(leftOutOf({ scripts: [], clientCertificate: 'dev-cert' }, undefined)).toStrictEqual({
      scripts: [],
      references: [],
      oauthToken: false,
      clientCertificate: 'dev-cert',
      proxyCredential: undefined,
    });
    expect(leftOutOf({ scripts: [], proxyCredential: 'corp-proxy' }, [MISSED])).toStrictEqual({
      scripts: [],
      references: [],
      oauthToken: false,
      clientCertificate: undefined,
      proxyCredential: 'corp-proxy',
    });
  });

  it('names both entries beside everything else', () => {
    const all = leftOutOf(
      { scripts: SCRIPTS, oauthToken: true, clientCertificate: 'dev-cert', proxyCredential: 'corp-proxy' },
      [HELD],
    );
    expect(all).toStrictEqual({
      scripts: SCRIPTS,
      references: ['vault.PAYMENTS_KEY'],
      oauthToken: true,
      clientCertificate: 'dev-cert',
      proxyCredential: 'corp-proxy',
    });
  });
});
