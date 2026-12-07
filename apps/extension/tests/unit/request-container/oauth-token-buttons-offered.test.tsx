/**
 * The OAuth editor's token buttons, by what the person is offered —
 * in every place the editor is mounted.
 *
 * Pins:
 *   - an editor handed no answers draws all four: Refresh now and
 *     Disconnect in the Status row, Get new access token and the removal
 *     beside it at the form's end;
 *   - a read-only member has none of the four, in a request's tab of
 *     each kind that carries OAuth 2.0 of its own (an MQTT request has
 *     none), a collection's or folder's own entry and an inherited view;
 *     the Status row, the fields and Discover stay;
 *   - before the page knows what the person holds, none is drawn;
 *   - answer by answer: each press draws its own button, the removal's
 *     answer both of its buttons;
 *   - the bar at the form's end is drawn only where it holds a button:
 *     never for a read-only member, nor with no token kept for a person
 *     who may only remove one;
 *   - a device grant that waits keeps its Open and Cancel for a
 *     read-only member.
 */

import type { OAuth2TokenBundle } from '@openheaders/core/oauth';
import type { OAuth2Auth } from '@openheaders/core/types';
import { getTranslator } from '@openheaders/i18n';
import { OAuthBundlesContext, type OAuthBundlesContextValue } from '@openheaders/ui/context';
import { heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import GrpcAuthTab from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcAuthTab';
import AuthEntryPane from '@openheaders/ui/workbench/components/request-container/AuthEntryPane';
import AuthorizationTab from '@openheaders/ui/workbench/components/request-editor/AuthorizationTab';
import InheritedAuthForm from '@openheaders/ui/workbench/components/request-editor/InheritedAuthForm';
import WebSocketAuthTab from '@openheaders/ui/workbench/components/websocket-request-editor/WebSocketAuthTab';
import { TokenOffersProvider } from '@openheaders/ui/workbench/offers/TokenOffersContext';
import { type TokenOffers, tokenOffersOf } from '@openheaders/ui/workbench/offers/token-offers';
import { cleanup, render, screen } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';
import '../../helpers/resize-observer';

afterEach(cleanup);

const t = getTranslator('en');
const REFRESH = t('workbench.editors.request.oauth.refreshNow');
const DISCONNECT = t('workbench.editors.request.oauth.disconnect');
const GET_NEW = t('workbench.editors.request.oauth.getNewToken');
const REMOVE = t('workbench.editors.request.oauth.clearCookies');
const STATUS = t('workbench.editors.request.oauth.status');
const TOKEN_WORDS: readonly string[] = [REFRESH, DISCONNECT, GET_NEW, REMOVE];

const OAUTH: OAuth2Auth = {
  type: 'oauth2',
  credentialRef: 'oauth2-cred-johndoe',
  flow: 'client-credentials',
  tokenEndpoint: 'https://auth.openheaders.io/oauth/token',
  clientId: 'john-doe',
  scopes: [],
};

const TOKEN: OAuth2TokenBundle = {
  accessToken: 'access-token-of-john-doe',
  refreshToken: 'refresh-token',
  tokenType: 'Bearer',
  expiresAt: null,
  issuedAt: 1,
  scope: '',
};

const NO_OFFER: TokenOffers = { getNew: false, refresh: false, disconnect: false };
const A_READ_ONLY_MEMBERS = tokenOffersOf(A_PERSON_WHO_ONLY_READS);

function bundles(overrides: Partial<OAuthBundlesContextValue> = {}): OAuthBundlesContextValue {
  return {
    tokens: { [OAUTH.credentialRef]: TOKEN },
    isReady: true,
    redirectUri: null,
    discover: vi.fn(),
    authorize: vi.fn(),
    clientCredentials: vi.fn(),
    passwordCredentials: vi.fn(),
    jwtBearer: vi.fn(),
    deviceStart: vi.fn(),
    deviceCancel: vi.fn(),
    deviceStates: {},
    refresh: vi.fn(),
    revoke: vi.fn(),
    ...overrides,
  };
}

const noChange = (): void => undefined;

const MOUNTS: ReadonlyArray<readonly [string, () => React.ReactElement]> = [
  ['a request’s Authorization tab, HTTP and GraphQL', () => <AuthorizationTab auth={OAUTH} onChange={noChange} />],
  ['a gRPC request’s', () => <GrpcAuthTab auth={OAUTH} onChange={noChange} />],
  ['a WebSocket request’s', () => <WebSocketAuthTab auth={OAUTH} socketioFlavor={false} onChange={noChange} />],
  [
    'a collection’s or a folder’s own entry',
    () => <AuthEntryPane entry={{ uid: 'entry001', name: 'Sign-in', config: OAUTH }} onChange={noChange} />,
  ],
  ['an inherited view', () => <InheritedAuthForm auth={OAUTH} />],
];

function mount(
  editor: React.ReactElement,
  offers: TokenOffers | null,
  value: OAuthBundlesContextValue = bundles(),
): void {
  render(
    <App>
      <OAuthBundlesContext.Provider value={value}>
        {offers === null ? editor : <TokenOffersProvider offers={offers}>{editor}</TokenOffersProvider>}
      </OAuthBundlesContext.Provider>
    </App>,
  );
}

/** The token buttons drawn, by the catalog's words, in the page's order. */
const tokenButtons = (): string[] =>
  Array.from(document.querySelectorAll('button'))
    .map((button) => button.textContent ?? '')
    .filter((text) => TOKEN_WORDS.includes(text));

describe('the OAuth editor’s token buttons', () => {
  it.each(MOUNTS)('%s: all four where the editor is handed no answers', (_place, editor) => {
    mount(editor(), null);

    expect(tokenButtons()).toEqual([REFRESH, DISCONNECT, GET_NEW, REMOVE]);
  });

  it.each(MOUNTS)('%s: none for a read-only member, the status and Discover still there', (_place, editor) => {
    mount(editor(), A_READ_ONLY_MEMBERS);

    expect(tokenButtons()).toEqual([]);
    expect(screen.queryByTestId('oh-oauth2-token-actions')).toBeNull();
    expect(screen.getByText(STATUS)).toBeTruthy();
    expect(screen.getByTestId('oh-oauth2-discover')).toBeTruthy();
    expect(screen.getByTestId('oh-oauth2-token-binding')).toBeTruthy();
  });

  it.each(MOUNTS)('%s: none before the page knows what the person holds', (_place, editor) => {
    mount(editor(), tokenOffersOf(heldActsOfKey('')));

    expect(tokenButtons()).toEqual([]);
  });

  it.each([
    ['a token got', { ...NO_OFFER, getNew: true }, [GET_NEW]],
    ['a token refreshed', { ...NO_OFFER, refresh: true }, [REFRESH]],
    ['a token removed', { ...NO_OFFER, disconnect: true }, [DISCONNECT, REMOVE]],
  ] as const)('%s draws its own button and no other', (_press, offers, drawn) => {
    mount(<AuthorizationTab auth={OAUTH} onChange={noChange} />, offers);

    expect(tokenButtons()).toEqual(drawn);
  });

  it('with no token kept: Get new access token alone for who holds every press, no bar for who has no button in it', () => {
    const none = bundles({ tokens: {} });
    mount(<AuthorizationTab auth={OAUTH} onChange={noChange} />, null, none);
    expect(tokenButtons()).toEqual([GET_NEW]);
    cleanup();

    mount(<AuthorizationTab auth={OAUTH} onChange={noChange} />, A_READ_ONLY_MEMBERS, none);
    expect(tokenButtons()).toEqual([]);
    expect(screen.queryByTestId('oh-oauth2-token-actions')).toBeNull();
    cleanup();

    mount(<AuthorizationTab auth={OAUTH} onChange={noChange} />, { ...NO_OFFER, disconnect: true }, none);
    expect(tokenButtons()).toEqual([]);
    expect(screen.queryByTestId('oh-oauth2-token-actions')).toBeNull();
  });

  it('a device grant that waits keeps its Open and Cancel for a read-only member', () => {
    const device: OAuth2Auth = { ...OAUTH, flow: 'device-code', grantType: 'device-code' };
    const waiting = bundles({
      tokens: {},
      deviceStates: {
        [device.credentialRef]: {
          state: 'pending',
          approval: {
            userCode: 'WDJB-MJHT',
            verificationUri: 'https://auth.openheaders.io/activate',
            verificationUriComplete: 'https://auth.openheaders.io/activate?user_code=WDJB-MJHT',
            expiresAt: Date.now() + 90_000,
            intervalSeconds: 5,
          },
          startedAt: Date.now(),
        },
      },
    });
    mount(<AuthorizationTab auth={device} onChange={noChange} />, A_READ_ONLY_MEMBERS, waiting);

    expect(tokenButtons()).toEqual([]);
    expect(screen.getByTestId('oh-oauth2-device-open')).toBeTruthy();
    expect(screen.getByTestId('oh-oauth2-device-cancel')).toBeTruthy();
  });
});
