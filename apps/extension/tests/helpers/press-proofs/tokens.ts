/**
 * The presses on a token in the OAuth editor: one got, one refreshed,
 * one disconnected.
 *
 * A token got or refreshed is no write a page sends. The host that ran
 * the exchange writes when it ends: the token set, with the config it
 * was got by, built by one of core's builders. Here the same builder
 * makes that write and a person sends it, so each row is held to what
 * its press leaves. Disconnect is the page's own write, through the
 * client its button calls.
 */

import type { OAuth2TokenBundle } from '@openheaders/core/oauth';
import { buildSetOAuthTokenBatch } from '@openheaders/core/sync-builders/mutations/oauth-bundle-mutations';
import type { OAuth2Auth } from '@openheaders/core/types';
import { applySyncPayload, type SyncSimpleResult } from '@openheaders/ui/shared/sync/apply-payload';
import { applyOAuthRevoke } from '@openheaders/ui/shared/sync/oauth-bundle-write-client';
import type { PageOverEngine } from '../page-over-engine';
import { landed, type ProofSlice } from './proof';

const CONFIG: OAuth2Auth = {
  type: 'oauth2',
  credentialRef: 'oauth2-cred-johndoe',
  flow: 'client-credentials',
  tokenEndpoint: 'https://auth.openheaders.io/oauth/token',
  clientId: 'john-doe',
  scopes: [],
};

const tokenOf = (accessToken: string): OAuth2TokenBundle => ({
  accessToken,
  refreshToken: 'refresh-token',
  tokenType: 'Bearer',
  expiresAt: null,
  issuedAt: 1,
  scope: '',
});

/** What the host writes when an exchange ends: the token under its credential, with its config. */
function setToken(page: PageOverEngine, accessToken: string): Promise<SyncSimpleResult> {
  const { context } = page.writeOptions();
  const { batch } = buildSetOAuthTokenBatch(
    { credentialRef: CONFIG.credentialRef, bundle: tokenOf(accessToken), config: CONFIG },
    context.next(),
  );
  return applySyncPayload({ batch });
}

export const TOKEN_PROOFS = {
  'access-token.get': async (page) => () => setToken(page, 'first-token'),
  'access-token.refresh': async (page) => {
    landed(await setToken(page, 'first-token'));
    return () => setToken(page, 'second-token');
  },
  'access-token.disconnect': async (page) => {
    landed(await setToken(page, 'first-token'));
    return () => applyOAuthRevoke({ credentialRef: CONFIG.credentialRef }, page.writeOptions());
  },
} satisfies ProofSlice;
